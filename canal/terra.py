# Foto de perfil e banner do canal "Mundo Através da Internet": a Terra no espaço, com linhas de luz ligando cidades
# (a internet). Continentes do Natural Earth (domínio público, pacote npm world-atlas); o resto é feito por código.
# land.geojson: npm i world-atlas@2 topojson-client@3 e depois
#   node -e 'const t=require("topojson-client"),w=require("world-atlas/land-50m.json");require("fs").writeFileSync("land.geojson",JSON.stringify(t.feature(w,w.objects.land)))'
# uso: python canal/terra.py <land.geojson> <pasta de saída>
#   saída: perfil.png (800x800), banner.png (2560x1440, com o nome dentro da área segura 1546x423 do meio)
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

LAND, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7)
TW, TH = 4096, 2048
LON0, LAT0 = np.radians(-28.0), np.radians(8.0)   # o centro da vista: Atlântico, Brasil e África


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(h, w, octaves=6, base=4, wrapx=True, seed=0):
    """ruído fractal (soma de ruídos suaves em várias escalas), 0..1"""
    rr = np.random.default_rng(seed)
    out = np.zeros((h, w)); amp, tot = 1.0, 0.0
    for o in range(octaves):
        gh, gw = base * 2 ** o // 2 + 2, base * 2 ** o + 1
        g = rr.random((gh, gw))
        if wrapx: g[:, -1] = g[:, 0]
        z = ndimage.zoom(g, (h / gh, w / gw), order=3)[:h, :w]
        if z.shape != (h, w): z = np.pad(z, ((0, h - z.shape[0]), (0, w - z.shape[1])), mode="edge")
        out += amp * z; tot += amp; amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min())


# ------------------------------------------------------------------ textura da Terra (equirretangular)
def textura():
    img = Image.new("L", (TW, TH), 0); d = ImageDraw.Draw(img)
    def aneis(ring):
        """ilha que cruza a linha de data (Fiji, Chukotka): desenrola a longitude e desenha nas duas pontas do mapa"""
        lo = np.unwrap(np.radians([p[0] for p in ring])); lo = np.degrees(lo); la = [p[1] for p in ring]
        out = []
        for k in (-360, 0, 360):
            if (lo + k).max() > -180 and (lo + k).min() < 180:
                out.append([((x + k + 180) / 360 * TW, (90 - y) / 180 * TH) for x, y in zip(lo, la)])
        return out
    for f in json.load(open(LAND))["features"]:
        g = f["geometry"]; polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            if min(p[1] for p in poly[0]) < -84:   # Antártida: fecha pelo polo
                d.polygon([((x + 180) / 360 * TW, (90 - y) / 180 * TH) for x, y in poly[0]] + [(TW, TH), (0, TH)], fill=255); continue
            for r_ in aneis(poly[0]): d.polygon(r_, fill=255)
            for hole in poly[1:]:
                for r_ in aneis(hole): d.polygon(r_, fill=0)
    land = np.asarray(img, dtype=np.float32) / 255
    land = ndimage.gaussian_filter(land, 0.5)
    lat = np.linspace(90, -90, TH)[:, None] * np.ones((1, TW))
    lon = np.linspace(-180, 180, TW)[None, :] * np.ones((TH, 1))
    dist = ndimage.distance_transform_edt(land > 0.5)          # px até a costa (pro interior seco)
    near = ndimage.gaussian_filter(land, 14)                    # perto da costa (água rasa)
    n1, n2 = fbm(TH, TW, 7, 6, seed=1), fbm(TH, TW, 6, 10, seed=2)

    # terra: verde (floresta e campo), deserto em caixas suaves com borda de ruído, gelo nos polos
    def caixa(lo0, lo1, la0, la1, s=4):
        return sstep(lo0 - s, lo0 + s, lon) * (1 - sstep(lo1 - s, lo1 + s, lon)) * sstep(la0 - s, la0 + s, lat) * (1 - sstep(la1 - s, la1 + s, lat))
    des = np.maximum.reduce([caixa(-17, 58, 14, 34, 5), caixa(44, 70, 24, 38), caixa(74, 112, 36, 46), caixa(116, 142, -31, -19),
                             caixa(12, 25, -28, -18, 3), caixa(-72, -67, -27, -17, 2), caixa(-117, -104, 25, 37, 3), caixa(-70, -64, -45, -35, 3)])
    des = np.clip(des * sstep(0.3, 0.6, n1 * 0.6 + sstep(3, 40, dist) * 0.7), 0, 1)
    floresta = np.array([38, 112, 56]); campo = np.array([112, 160, 72]); areia = np.array([222, 190, 128]); tundra = np.array([128, 140, 108])
    mix = sstep(0.35, 0.75, n2)[..., None]
    terra = floresta * (1 - mix) + campo * mix
    terra = terra * (1 - des[..., None]) + areia * des[..., None]
    fria = sstep(52, 66, np.abs(lat))[..., None]
    terra = terra * (1 - fria) + tundra * fria
    gelo = np.clip(sstep(-62, -66, lat) + caixa(-58, -18, 60, 84, 3) * sstep(0.2, 0.5, n1 + 0.3) + sstep(72, 78, lat), 0, 1)[..., None]
    terra = terra * (1 - gelo) + np.array([236, 243, 250]) * gelo
    terra *= (0.86 + 0.28 * n1[..., None])
    # mar: fundo azul, raso turquesa perto da costa
    rasa = sstep(0.04, 0.5, near)[..., None]
    mar = np.array([10, 52, 128]) * (1 - rasa) + np.array([34, 132, 186]) * rasa
    mar *= (0.93 + 0.14 * n2[..., None])
    polar_mar = sstep(68, 80, np.abs(lat))[..., None]
    mar = mar * (1 - polar_mar) + np.array([200, 220, 235]) * polar_mar
    cor = mar * (1 - land[..., None]) + terra * land[..., None]
    # nuvens: ruído esticado na horizontal, mais nas faixas do equador e das latitudes médias
    c = fbm(TH // 2, TW, 8, 7, seed=3); c = ndimage.zoom(c, (2, 1), order=1)[:TH]
    faixa = 0.55 + 0.25 * np.exp(-((np.abs(lat) - 50) / 14) ** 2) + 0.2 * np.exp(-(lat / 8) ** 2)
    nuv = sstep(0.55, 0.70, c * faixa + 0.2) * 0.95
    nuv *= 1 - 0.6 * sstep(70, 85, np.abs(lat))
    return cor / 255, nuv, land


cache = os.path.join(OUT, ".tex.npz")
if os.path.exists(cache):
    z = np.load(cache); COR, NUV, LANDM = z["cor"], z["nuv"], z["land"]
else:
    COR, NUV, LANDM = textura(); np.savez_compressed(cache, cor=COR.astype(np.float32), nuv=NUV.astype(np.float32), land=LANDM.astype(np.float32))


def amostra(tex, lon, lat):
    """leitura bilinear da textura equirretangular (lon, lat em radianos)"""
    u = ((lon / (2 * np.pi) + 0.5) % 1.0) * TW - 0.5; v = (0.5 - lat / np.pi) * TH - 0.5
    u0 = np.floor(u).astype(int); v0 = np.clip(np.floor(v).astype(int), 0, TH - 2); fu = (u - u0)[..., None] if tex.ndim == 3 else u - u0; fv = (v - v0)[..., None] if tex.ndim == 3 else v - v0
    u0 %= TW; u1 = (u0 + 1) % TW
    a, b, c, d = tex[v0, u0], tex[v0, u1], tex[v0 + 1, u0], tex[v0 + 1, u1]
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv


def vista_p_mundo(x, y, z):
    yw = y * np.cos(LAT0) + z * np.sin(LAT0); zw = -y * np.sin(LAT0) + z * np.cos(LAT0)
    return np.arcsin(np.clip(yw, -1, 1)), np.arctan2(x, zw) + LON0


def mundo_p_vista(lat, lon, h=0.0):
    r = 1 + h; la, lo = np.radians(lat), np.radians(lon) - LON0
    xw, yw, zw = r * np.cos(la) * np.sin(lo), r * np.sin(la), r * np.cos(la) * np.cos(lo)
    return xw, yw * np.cos(LAT0) - zw * np.sin(LAT0), yw * np.sin(LAT0) + zw * np.cos(LAT0)


# ------------------------------------------------------------------ céu
def espaco(W, H, s):
    yy, xx = np.mgrid[0:H, 0:W]
    neb = fbm(max(8, H // 8), max(8, W // 8), 5, 3, wrapx=False, seed=11)
    neb = ndimage.zoom(neb, (H / neb.shape[0], W / neb.shape[1]), order=1)[:H, :W]
    neb2 = ndimage.zoom(fbm(max(8, H // 8), max(8, W // 8), 5, 3, wrapx=False, seed=12), (H / max(8, H // 8), W / max(8, W // 8)), order=1)[:H, :W]
    base = np.array([0.012, 0.016, 0.045])
    img = base + sstep(0.45, 0.95, neb)[..., None] * np.array([0.10, 0.04, 0.20]) * 0.9 + sstep(0.5, 0.95, neb2)[..., None] * np.array([0.02, 0.08, 0.18]) * 0.9
    est = np.zeros((H, W))
    n = int(W * H / (900 * s * s))
    ys, xs = R.integers(0, H, n), R.integers(0, W, n); br = R.random(n) ** 4
    est[ys, xs] = 0.25 + 1.6 * br
    est = ndimage.gaussian_filter(est, 0.55 * s) * (2.2 * s * s)
    img = img + est[..., None] * np.array([0.95, 0.97, 1.0])
    # algumas estrelas grandes com brilho em cruz
    gl = Image.new("L", (W, H), 0); d = ImageDraw.Draw(gl)
    for _ in range(max(3, n // 1500)):
        x, y = R.integers(0, W), R.integers(0, H); L = R.integers(6, 16) * s
        d.line([(x - L, y), (x + L, y)], fill=150, width=max(1, s)); d.line([(x, y - L), (x, y + L)], fill=150, width=max(1, s))
        d.ellipse([x - 2 * s, y - 2 * s, x + 2 * s, y + 2 * s], fill=255)
    gl = np.asarray(gl.filter(ImageFilter.GaussianBlur(1.2 * s)), dtype=np.float32) / 255
    return img + gl[..., None] * np.array([0.8, 0.88, 1.0])


# ------------------------------------------------------------------ a Terra
SOL = np.array([-0.62, 0.42, 0.66]); SOL /= np.linalg.norm(SOL)
CIDADES = {"sp": (-23.5, -46.6), "rio": (-22.9, -43.2), "ba": (-34.6, -58.4), "bog": (4.7, -74.1), "lim": (-12.0, -77.0),
           "mex": (19.4, -99.1), "mia": (25.8, -80.2), "ny": (40.7, -74.0), "lon": (51.5, -0.1), "lis": (38.7, -9.1),
           "par": (48.9, 2.35), "mad": (40.4, -3.7), "lag": (6.5, 3.4), "cai": (30.0, 31.2), "nai": (-1.3, 36.8),
           "cpt": (-33.9, 18.4), "luanda": (-8.8, 13.2), "dakar": (14.7, -17.4), "for": (-3.7, -38.5), "rec": (-8.05, -34.9),
           "tor": (43.7, -79.4), "acc": (5.6, -0.2)}
LIGA = [("sp", "lis"), ("rio", "lag"), ("sp", "mia"), ("ba", "cpt"), ("lag", "nai"), ("ny", "lon"),
        ("for", "dakar"), ("par", "cai"), ("bog", "mex")]


def terra(img, cx, cy, Rp, s, arcos=True):
    H, W, _ = img.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x = (xx - cx) / Rp; y = -(yy - cy) / Rp; r2 = x * x + y * y; r = np.sqrt(r2)
    dentro = r2 < 1
    # brilho da atmosfera do lado de fora (mais forte do lado do sol)
    lado = np.clip(0.35 + 0.65 * (x * SOL[0] + y * SOL[1]) / np.maximum(r, 1e-6), 0.12, 1)
    rr = np.maximum(r, 1.0); halo = (np.exp(-(rr - 1) / 0.035) * 0.9 + np.exp(-(rr - 1) / 0.16) * 0.28) * lado
    img += halo[..., None] * np.array([0.30, 0.58, 1.0])
    ys, xs = np.nonzero(dentro)
    X, Y = x[ys, xs], y[ys, xs]; Z = np.sqrt(np.clip(1 - X * X - Y * Y, 0, 1))
    lat, lon = vista_p_mundo(X, Y, Z)
    cor = amostra(COR, lon, lat); nuv = amostra(NUV, lon, lat); terr = amostra(LANDM, lon, lat)
    sombra = amostra(NUV, lon + 0.012, lat - 0.008)
    ndl = X * SOL[0] + Y * SOL[1] + Z * SOL[2]
    luz = np.clip((ndl + 0.12) / 1.12, 0, 1) ** 0.85
    cor = cor * (1 - 0.35 * sombra[..., None] * (1 - nuv[..., None]))
    Hh = SOL + np.array([0, 0, 1.0]); Hh /= np.linalg.norm(Hh)
    spec = np.clip(X * Hh[0] + Y * Hh[1] + Z * Hh[2], 0, 1) ** 260 * 0.45 * (1 - terr) * (1 - nuv)
    sup = cor * (1 - nuv[..., None]) + np.array([0.97, 0.98, 1.0]) * nuv[..., None]
    lit = sup * (0.05 + 1.08 * luz[..., None]) + spec[..., None] * np.array([1.0, 0.95, 0.85])
    noite = np.array([0.02, 0.035, 0.08]) * (1 - luz[..., None])
    rim = (1 - Z) ** 3.4
    lit = lit + noite + rim[..., None] * np.array([0.25, 0.55, 1.0]) * (0.25 + 0.75 * luz[..., None]) * 0.85
    lit = lit * (1 - 0.18 * rim[..., None] * (1 - luz[..., None]))
    # borda suave (antisserrilhado)
    a = np.clip((1 - r[ys, xs]) * Rp, 0, 1)[..., None]
    img[ys, xs] = img[ys, xs] * (1 - a) + lit * a
    if arcos: rede(img, cx, cy, Rp, s)
    return img


def rede(img, cx, cy, Rp, s):
    H, W, _ = img.shape
    lin = Image.new("L", (W, H), 0); pt = Image.new("L", (W, H), 0); dl, dp = ImageDraw.Draw(lin), ImageDraw.Draw(pt)
    def proj(la, lo, h):
        x, y, z = mundo_p_vista(la, lo, h)
        vis = (z > 0) | (x * x + y * y > 1.0)
        return cx + x * Rp, cy - y * Rp, vis, z
    for a_, b_ in LIGA:
        (la1, lo1), (la2, lo2) = CIDADES[a_], CIDADES[b_]
        v1 = np.array([np.cos(np.radians(la1)) * np.sin(np.radians(lo1)), np.sin(np.radians(la1)), np.cos(np.radians(la1)) * np.cos(np.radians(lo1))])
        v2 = np.array([np.cos(np.radians(la2)) * np.sin(np.radians(lo2)), np.sin(np.radians(la2)), np.cos(np.radians(la2)) * np.cos(np.radians(lo2))])
        om = np.arccos(np.clip(v1 @ v2, -1, 1)); n = 80
        t = np.linspace(0, 1, n)
        v = (np.sin((1 - t) * om)[:, None] * v1 + np.sin(t * om)[:, None] * v2) / np.sin(om)
        la = np.degrees(np.arcsin(v[:, 1])); lo = np.degrees(np.arctan2(v[:, 0], v[:, 2]))
        h = (0.035 * om + 0.008) * np.sin(np.pi * t)
        X, Y, vis, Z = proj(la, lo, h)
        for i in range(n - 1):
            if vis[i] and vis[i + 1]:
                g = int(150 + 105 * np.clip(Z[i], 0, 1))
                dl.line([(X[i], Y[i]), (X[i + 1], Y[i + 1])], fill=g, width=max(1, round(1.2 * s * Rp / 330)))
        k = int(n * (0.35 + 0.3 * R.random()))   # um "pacote" de dados andando no arco
        if vis[k]:
            q = 2.6 * s * Rp / 330; dp.ellipse([X[k] - q, Y[k] - q, X[k] + q, Y[k] + q], fill=255)
    for la, lo in {CIDADES[k] for par in LIGA for k in par}:
        X, Y, vis, Z = proj(np.array([la]), np.array([lo]), 0.0)
        if Z[0] > 0.05:
            q = 2.2 * s * Rp / 330; dp.ellipse([X[0] - q, Y[0] - q, X[0] + q, Y[0] + q], fill=235)
    L = np.asarray(lin, dtype=np.float32) / 255; Pn = np.asarray(pt, dtype=np.float32) / 255
    glow = ndimage.gaussian_filter(L, 3.0 * s * Rp / 330) * 2.2 + ndimage.gaussian_filter(Pn, 5.0 * s * Rp / 330) * 3.0
    ciano = np.array([0.35, 0.95, 1.0])
    img += (L * 0.45 + Pn * 0.8)[..., None] * np.array([0.85, 1.0, 1.0]) + glow[..., None] * ciano * 0.32


def tonemap(img):
    img = 1 - np.exp(-img * 1.15)
    m = img.mean(axis=2, keepdims=True)
    img = m + (img - m) * 1.22
    return np.clip(img, 0, 1)


def salvar(img, s, path, size):
    im = Image.fromarray((tonemap(img) * 255 + 0.5).astype(np.uint8))
    im = im.resize(size, Image.LANCZOS)
    im.save(path)
    return im


# ------------------------------------------------------------------ foto de perfil (800x800; o YouTube corta em círculo)
S = 2
W = H = 800 * S
img = espaco(W, H, S)
img = terra(img, W / 2, H / 2, 0.39 * W, S)
salvar(img, S, os.path.join(OUT, "perfil.png"), (800, 800))

# ------------------------------------------------------------------ banner (2560x1440; área segura 1546x423 no meio)
W, H = 2560 * S, 1440 * S
img = espaco(W, H, S)
Rb = 128
cy_t = (508 + 14 + Rb) * S
img = terra(img, W / 2, cy_t, Rb * S, S)
im = Image.fromarray((tonemap(img) * 255 + 0.5).astype(np.uint8))
# nome do canal embaixo da Terra, com brilho ciano por trás
fonte = ImageFont.truetype("/usr/share/fonts/opentype/inter/InterDisplay-Black.otf", 70 * S)
partes = [("MUNDO ATRAVÉS DA ", (255, 255, 255)), ("INTERNET", (110, 235, 255))]
larg = sum(fonte.getlength(t) for t, _ in partes)
x0, y0 = W / 2 - larg / 2, (508 + 14 + 2 * Rb + 34) * S
brilho = Image.new("L", (W, H), 0); db = ImageDraw.Draw(brilho)
x = x0
for t, _ in partes: db.text((x, y0), t, font=fonte, fill=255); x += fonte.getlength(t)
brilho = brilho.filter(ImageFilter.GaussianBlur(14 * S))
arr = np.asarray(im, dtype=np.float32) / 255 + (np.asarray(brilho, dtype=np.float32) / 255)[..., None] * np.array([0.15, 0.55, 0.85]) * 0.9
im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8)); d = ImageDraw.Draw(im)
x = x0
for t, c in partes:
    d.text((x, y0), t, font=fonte, fill=c, stroke_width=3 * S, stroke_fill=(6, 14, 40)); x += fonte.getlength(t)
im.resize((2560, 1440), Image.LANCZOS).save(os.path.join(OUT, "banner.png"))
bb = d.textbbox((x0, y0), "".join(t for t, _ in partes), font=fonte)
print("texto do banner (px):", [round(v / S) for v in bb], "área segura: x 507-2053, y 508-931")
