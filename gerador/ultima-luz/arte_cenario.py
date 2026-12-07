"""Cenário, título, menus e imagens avulsas do mod "Última Luz".

A fase é a Cidade Desbotada: uma cidadezinha de desenho animado em tons pastel, com o estúdio
do "Show do Pompom", sendo comida pela Escuridão (rasgo no céu, pedaços faltando, gosma).
Cores chapadas e contorno preto, sem ruído, para os PNGs ficarem leves.

Uso: python arte_cenario.py [stage|title|menus|misc|all]
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import arte_bf as B
import arte_lumi as L
import arte_pompom as P
from arte_base import CYAN, GOO, GOO_HI, IMG, MAGENTA, MOD, OUT, sparrow

FONT_LOGO = '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'
FONT_BOLD = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
FONT_PIXEL = '/usr/share/fonts/opentype/unifont/unifont.otf'
if not os.path.exists(FONT_PIXEL):
    FONT_PIXEL = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
STAGE = os.path.join(IMG, 'cidade')
OWS = 5          # contorno do cenário


def font(size, path=FONT_BOLD):
    return ImageFont.truetype(path, int(size))


def vgrad(w, h, stops):
    """Degradê vertical com várias paradas [(0..1, (r,g,b)), ...]."""
    y = np.linspace(0, 1, h)[:, None]
    out = np.zeros((h, 1, 3))
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (y >= p0) & (y <= p1)
        t = np.clip((y - p0) / max(1e-6, p1 - p0), 0, 1)
        col = np.array(c0)[None, None, :] * (1 - t[..., None]) + np.array(c1)[None, None, :] * t[..., None]
        out = np.where(m[..., None], col, out)
    a = np.repeat(out, w, axis=1).astype(np.uint8)
    return Image.fromarray(np.dstack([a, np.full((h, w), 255, np.uint8)]))


def outlined_text(d, xy, text, f, fill, stroke=6, anchor='mm', stroke_fill=OUT):
    d.text(xy, text, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill + (255,)
           if len(stroke_fill) == 3 else stroke_fill)


def fit_text(text, max_w, size, path=FONT_LOGO):
    while size > 10:
        f = font(size, path)
        if f.getbbox(text)[2] - f.getbbox(text)[0] <= max_w:
            return f
        size -= 2
    return font(size, path)


def blob_pts(cx, cy, r, rng, k=16, squash=0.9):
    pts = []
    for i in range(k):
        a = 2 * math.pi * i / k
        rr = r * rng.uniform(0.75, 1.15)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * squash))
    return pts


def goo(d, cx, cy, r, rng, drips=3, rim=True):
    pts = blob_pts(cx, cy, r, rng)
    d.polygon(pts, fill=GOO + (255,))
    for _ in range(drips):
        x = cx + rng.uniform(-r * 0.7, r * 0.7)
        ln = rng.uniform(r * 0.6, r * 2.2)
        w = rng.uniform(r * 0.12, r * 0.25)
        d.rounded_rectangle([x - w / 2, cy, x + w / 2, cy + ln], radius=w / 2, fill=GOO + (255,))
        d.ellipse([x - w * 0.7, cy + ln - w * 0.7, x + w * 0.7, cy + ln + w * 0.7], fill=GOO + (255,))
    if rim:
        d.arc([cx - r * 0.7, cy - r * 0.7, cx + r * 0.5, cy + r * 0.3], 200, 290, fill=GOO_HI + (255,), width=4)


def glitch_bits(d, box, rng, n=12):
    x0, y0, x1, y1 = box
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        w, h = rng.uniform(10, 70), rng.uniform(4, 14)
        col = [CYAN, MAGENTA, (255, 255, 255), GOO][int(rng.integers(0, 4))]
        d.rectangle([x, y, x + w, y + h], fill=col + (255,))


def eaten(img, box, rng, n=3):
    """Pedaços 'comidos' pela Escuridão: buracos de gosma com borda de glitch."""
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box
    for _ in range(n):
        cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
        r = rng.uniform(40, 90)
        goo(d, cx, cy, r, rng, drips=int(rng.integers(1, 4)))
        glitch_bits(d, (cx - r * 1.3, cy - r, cx + r * 1.3, cy + r), rng, 6)

# ---------------------------------------------------------------- camadas da fase


def sky(w=2600, h=1200, seed=1):
    rng = np.random.default_rng(seed)
    img = vgrad(w, h, [(0, (70, 52, 120)), (0.45, (150, 110, 170)), (0.8, (255, 170, 140)), (1, (255, 214, 160))])
    d = ImageDraw.Draw(img)
    # nuvens fofas de desenho (algumas mordidas pela Escuridão)
    for i in range(9):
        cx, cy = rng.uniform(100, w - 100), rng.uniform(140, h * 0.55)
        s = rng.uniform(0.7, 1.4)
        parts = [(cx + dx * s, cy + dy * s, r * s) for dx, dy, r in
                 ((-70, 10, 50), (-20, -20, 70), (50, 0, 60), (100, 20, 40), (0, 30, 60))]
        for x, y, r in parts:
            d.ellipse([x - r - OWS, y - r - OWS, x + r + OWS, y + r + OWS], fill=OUT + (255,))
        for x, y, r in parts:
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 236, 240, 255))
        d.ellipse([cx - 60 * s, cy + 10 * s, cx + 90 * s, cy + 50 * s], fill=(236, 206, 226, 255))
        if i % 3 == 0:
            goo(d, cx + rng.uniform(-60, 60) * s, cy, 40 * s, rng, drips=2)
    # rasgo no céu: rachadura preta com franja colorida
    pts_top, pts_bot = [], []
    x, y = w * 0.52, -10
    while y < h * 0.62:
        x += rng.uniform(-60, 60)
        y += rng.uniform(40, 80)
        wdt = 40 + 60 * math.sin(math.pi * y / (h * 0.62))
        pts_top.append((x - wdt, y))
        pts_bot.append((x + wdt, y))
    crack = pts_top + pts_bot[::-1]
    for off, col in ((14, MAGENTA), (8, CYAN)):
        d.polygon([(px - off, py) for px, py in crack], fill=col + (255,))
    d.polygon(crack, fill=GOO + (255,))
    for px, py in pts_top[::2]:
        d.rectangle([px - 50, py, px - 10, py + 6], fill=CYAN + (255,))
    for px, py in pts_bot[1::2]:
        d.rectangle([px + 6, py, px + 60, py + 5], fill=MAGENTA + (255,))
    # pixels soltos flutuando
    glitch_bits(d, (w * 0.3, 0, w * 0.75, h * 0.7), rng, 40)
    return img, crack


def house(d, x, base, wdt, hgt, col, roof, rng, kind=0):
    """Casinha de desenho: paredes levemente tortas, telhado arredondado, janelas redondas."""
    lean = rng.uniform(-8, 8)
    wall = [(x, base), (x + lean, base - hgt), (x + wdt + lean, base - hgt), (x + wdt, base)]
    d.polygon(wall, fill=col + (255,), outline=OUT + (255,), width=OWS)
    if kind == 0:
        d.pieslice([x - 20 + lean, base - hgt - wdt * 0.55, x + wdt + 20 + lean, base - hgt + wdt * 0.55], 180, 360,
                   fill=roof + (255,), outline=OUT + (255,), width=OWS)
    else:
        d.polygon([(x - 18 + lean, base - hgt), (x + wdt / 2 + lean, base - hgt - wdt * 0.6), (x + wdt + 18 + lean, base - hgt)],
                  fill=roof + (255,), outline=OUT + (255,), width=OWS)
    # chaminé
    if rng.random() < 0.5:
        cx = x + wdt * 0.7 + lean
        d.rectangle([cx, base - hgt - wdt * 0.5, cx + 26, base - hgt - wdt * 0.2], fill=roof + (255,), outline=OUT + (255,),
                    width=OWS)
    # janelas
    rows = max(1, int(hgt // 130))
    for r in range(rows):
        for c in range(2):
            wx = x + wdt * (0.28 + 0.44 * c) + lean * (1 - r / rows)
            wy = base - hgt + 70 + r * 120
            lit = rng.random() < 0.4
            d.ellipse([wx - 24, wy - 24, wx + 24, wy + 24], fill=((255, 230, 140) if lit else (90, 80, 130)) + (255,),
                      outline=OUT + (255,), width=OWS)
            d.line([(wx - 24, wy), (wx + 24, wy)], fill=OUT + (255,), width=3)
            d.line([(wx, wy - 24), (wx, wy + 24)], fill=OUT + (255,), width=3)
    # porta
    dx = x + wdt * 0.5 - 30
    d.rounded_rectangle([dx, base - 110, dx + 60, base], radius=26, fill=tuple(int(v * 0.7) for v in col) + (255,),
                        outline=OUT + (255,), width=OWS)
    d.ellipse([dx + 42, base - 60, dx + 50, base - 52], fill=OUT + (255,))


def houses(w=3000, h=820, seed=4):
    rng = np.random.default_rng(seed)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cols = [((255, 178, 196), (176, 92, 140)), ((170, 230, 200), (70, 150, 130)), ((200, 186, 250), (110, 90, 180)),
            ((255, 214, 150), (200, 120, 70)), ((160, 210, 250), (70, 120, 200))]
    x = 20
    i = 0
    while x < w - 200:
        wdt = rng.uniform(220, 320)
        hgt = rng.uniform(300, 560)
        col, roof = cols[i % len(cols)]
        house(d, x, h - 10, wdt, hgt, col, roof, rng, kind=i % 2)
        x += wdt + rng.uniform(40, 110)
        i += 1
    eaten(img, (0, 120, w, h - 200), rng, 7)
    # tons de distância (um pouco desbotado)
    a = np.array(img).astype(np.float32)
    a[..., :3] = a[..., :3] * 0.78 + np.array([60, 40, 80]) * 0.22
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def street_props(w=3400, h=900, seed=7):
    """Estúdio do Show do Pompom (letreiro rachado), postes curvos, árvore e caixa de correio."""
    rng = np.random.default_rng(seed)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    base = h - 10
    # estúdio
    sx, sw, sh = 1150, 1100, 560
    d.rounded_rectangle([sx, base - sh, sx + sw, base], radius=30, fill=(255, 240, 200, 255), outline=OUT + (255,), width=OWS)
    for k in range(9):
        d.rectangle([sx + 20 + k * 120, base - sh + 20, sx + 80 + k * 120, base - sh + 60],
                    fill=((236, 60, 70) if k % 2 else (255, 210, 70)) + (255,))
    # letreiro (orelhas de coelho em cima)
    lx, ly, lw, lh = sx + 150, base - sh - 230, 800, 200
    for ex in (lx + 300, lx + 470):
        d.ellipse([ex - 40, ly - 170, ex + 40, ly + 30], fill=(124, 192, 238, 255), outline=OUT + (255,), width=OWS)
        d.ellipse([ex - 20, ly - 140, ex + 20, ly + 10], fill=(255, 154, 186, 255))
    d.rounded_rectangle([lx, ly, lx + lw, ly + lh], radius=40, fill=(124, 192, 238, 255), outline=OUT + (255,), width=OWS)
    f = fit_text('SHOW DO POMPOM', lw - 80, 110)
    outlined_text(d, (lx + lw / 2, ly + lh / 2), 'SHOW DO POMPOM', f, (255, 230, 90, 255), 8)
    for k in range(14):   # lâmpadas
        bx = lx + 30 + k * (lw - 60) / 13
        on = rng.random() < 0.6
        for by in (ly + 18, ly + lh - 18):
            d.ellipse([bx - 9, by - 9, bx + 9, by + 9], fill=((255, 250, 200) if on else (90, 80, 100)) + (255,),
                      outline=OUT + (255,), width=3)
    # rachadura no letreiro + gosma
    d.line([(lx + 520, ly), (lx + 560, ly + 70), (lx + 520, ly + 120), (lx + 580, ly + lh)], fill=OUT + (255,), width=8)
    goo(d, lx + lw - 90, ly + 20, 70, rng, drips=4)
    glitch_bits(d, (lx + 420, ly - 20, lx + lw, ly + lh), rng, 14)
    # porta e janelas do estúdio
    d.rounded_rectangle([sx + sw / 2 - 90, base - 260, sx + sw / 2 + 90, base], radius=60, fill=(120, 70, 50, 255),
                        outline=OUT + (255,), width=OWS)
    for wx in (sx + 120, sx + 330, sx + sw - 330, sx + sw - 120):
        d.rounded_rectangle([wx - 70, base - 380, wx + 70, base - 240], radius=20, fill=(60, 50, 100, 255),
                            outline=OUT + (255,), width=OWS)
        d.line([(wx - 50, base - 350), (wx - 10, base - 380)], fill=(140, 130, 200, 255), width=6)
    eaten(img, (sx + 60, base - sh + 100, sx + 400, base - 120), rng, 2)
    # postes curvos de desenho
    for px in (300, 900, 2560, 3150):
        pts = [(px, base), (px - 10, base - 300), (px + 20, base - 520), (px + 90, base - 560)]
        d.line(pts, fill=OUT + (255,), width=26, joint='curve')
        d.line(pts, fill=(110, 100, 150, 255), width=14, joint='curve')
        d.ellipse([px + 60, base - 590, px + 140, base - 530], fill=(255, 240, 170, 255), outline=OUT + (255,), width=OWS)
    # árvore redonda (meio comida)
    tx = 640
    d.rectangle([tx - 24, base - 300, tx + 24, base], fill=(150, 96, 70, 255), outline=OUT + (255,), width=OWS)
    for dx, dy, r in ((-90, -360, 110), (60, -400, 120), (0, -470, 110), (-20, -320, 100)):
        d.ellipse([tx + dx - r - OWS, base + dy - r - OWS, tx + dx + r + OWS, base + dy + r + OWS], fill=OUT + (255,))
    for dx, dy, r in ((-90, -360, 110), (60, -400, 120), (0, -470, 110), (-20, -320, 100)):
        d.ellipse([tx + dx - r, base + dy - r, tx + dx + r, base + dy + r], fill=(120, 200, 120, 255))
    goo(d, tx + 60, base - 440, 80, rng, drips=3)
    # caixa de correio
    mx = 2850
    d.rectangle([mx - 8, base - 160, mx + 8, base], fill=(90, 80, 100, 255), outline=OUT + (255,), width=4)
    d.rounded_rectangle([mx - 50, base - 230, mx + 50, base - 150], radius=30, fill=(80, 140, 230, 255),
                        outline=OUT + (255,), width=OWS)
    return img


def ground(w=3600, h=640, seed=9):
    rng = np.random.default_rng(seed)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # calçada de ladrilhos (perspectiva simples) + meio-fio + rua
    d.rectangle([0, 0, w, 260], fill=(236, 214, 200, 255))
    for k in range(0, w, 120):
        d.line([(k, 0), (k - 60, 260)], fill=(200, 176, 166, 255), width=5)
    for y in (90, 180):
        d.line([(0, y), (w, y)], fill=(200, 176, 166, 255), width=5)
    d.rectangle([0, 0, w, 10], fill=OUT + (255,))
    d.rectangle([0, 258, w, 300], fill=(180, 170, 190, 255), outline=OUT + (255,), width=OWS)
    d.rectangle([0, 300, w, h], fill=(96, 88, 120, 255))
    for k in range(0, w, 300):
        d.rounded_rectangle([k + 40, 450, k + 220, 476], radius=12, fill=(255, 230, 120, 255))
    # poças de gosma e rachaduras
    for _ in range(9):
        cx, cy = rng.uniform(100, w - 100), rng.uniform(60, 600)
        r = rng.uniform(40, 110)
        d.ellipse([cx - r, cy - r * 0.3, cx + r, cy + r * 0.3], fill=GOO + (255,))
        d.arc([cx - r * 0.7, cy - r * 0.2, cx + r * 0.3, cy + r * 0.1], 190, 300, fill=GOO_HI + (255,), width=4)
    glitch_bits(d, (0, 280, w, h), rng, 30)
    return img


def foreground(w=2600, h=900, seed=12):
    """Gosma escorrendo do alto (frente da câmera, scroll maior que 1)."""
    rng = np.random.default_rng(seed)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for x in list(np.linspace(0, 520, 6)) + list(np.linspace(w - 520, w, 6)):
        r = rng.uniform(60, 110)
        goo(d, x, rng.uniform(-40, 30), r, rng, drips=3, rim=False)
    return img


def darkness_border(w=1280, h=720, seed=3):
    """Moldura de Escuridão para o HUD (evento Escuridao): gosma pelas bordas, centro livre."""
    rng = np.random.default_rng(seed)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for _ in range(46):
        side = rng.integers(0, 4)
        t = rng.uniform(0, 1)
        x, y = [(t * w, -20), (t * w, h + 20), (-20, t * h), (w + 20, t * h)][side]
        goo(d, x, y, rng.uniform(70, 140), rng, drips=2 if side == 0 else 0, rim=False)
    img = img.filter(ImageFilter.GaussianBlur(2))
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2))
    a = (np.clip((dist - 0.55) / 0.6, 0, 1) * 200).astype(np.uint8)
    glow = Image.fromarray(np.dstack([np.full((h, w), 30), np.full((h, w), 10), np.full((h, w), 50), a]).astype(np.uint8))
    return Image.alpha_composite(glow, img)


def light_cone(w=900, h=520):
    """Facho de luz da lanterna (para o evento Lanterna; usado com blend add)."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(0, h / 2 - 30), (w, 0), (w, h), (0, h / 2 + 30)], fill=(255, 240, 170, 150))
    d.ellipse([-60, h / 2 - 80, 100, h / 2 + 80], fill=(255, 250, 220, 230))
    img = img.filter(ImageFilter.GaussianBlur(24))
    a = np.array(img).astype(np.float32)
    fade = np.linspace(1, 0.1, w)[None, :]
    a[..., 3] *= fade
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def static_frames(n=4, w=400, h=900, seed=2):
    """Estática animada para o rasgo do céu."""
    rng = np.random.default_rng(seed)
    out = []
    for i in range(n):
        v = rng.integers(0, 255, (h // 4, w // 4))
        im = Image.fromarray(np.stack([v, v, v, (v > 120) * 200], -1).astype(np.uint8)).resize((w, h), Image.NEAREST)
        d = ImageDraw.Draw(im)
        glitch_bits(d, (0, 0, w, h), rng, 10)
        out.append(im)
    return out


def build_stage():
    os.makedirs(STAGE, exist_ok=True)
    sk, crack = sky()
    sk.save(os.path.join(STAGE, 'ceu.png'))
    # máscara do rasgo para a estática (só dentro da rachadura)
    xs = [p[0] for p in crack]
    ys = [p[1] for p in crack]
    box = (int(min(xs)), 0, int(max(xs)), int(max(ys)))
    mask = Image.new('L', sk.size, 0)
    ImageDraw.Draw(mask).polygon(crack, fill=255)
    mask = mask.crop(box)
    frames = []
    for st in static_frames(4, box[2] - box[0], box[3] - box[1]):
        im = Image.new('RGBA', st.size, (0, 0, 0, 0))
        im.paste(st, (0, 0), Image.fromarray((np.array(mask) * (np.array(st)[..., 3] / 255)).astype(np.uint8)))
        frames.append(im)
    sparrow.save_atlas(sparrow.seq('estatica', frames), os.path.join(STAGE, 'rasgo'), warn_edges=False)
    print('rasgo box', box)
    houses().save(os.path.join(STAGE, 'casas.png'))
    street_props().save(os.path.join(STAGE, 'estudio.png'))
    ground().save(os.path.join(STAGE, 'chao.png'))
    foreground().save(os.path.join(STAGE, 'gosma_frente.png'))
    darkness_border().save(os.path.join(STAGE, 'escuridao.png'))
    light_cone().save(os.path.join(STAGE, 'facho.png'))

# ---------------------------------------------------------------- título e menus


def title_bg(w=1280, h=720):
    sk, _ = sky(w + 400, h + 200, seed=5)
    bg = sk.crop((200, 60, 200 + w, 60 + h))
    hs = houses(1800, 820, seed=8).resize((1260, 574))
    bg.alpha_composite(hs, (-80, h - 520))
    bg.alpha_composite(hs, (1000, h - 520))
    return bg


def logo_frames():
    S = 2
    lw, lh = 820, 520
    base = Image.new('RGBA', (lw * S, lh * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    cx, cy = lw * S // 2, lh * S // 2
    # facho de luz atrás do título: sai da lanterna da Lumi (à direita, no gfDanceTitle) e abre para a esquerda
    beam = Image.new('RGBA', base.size, (0, 0, 0, 0))
    bd = ImageDraw.Draw(beam)
    bd.polygon([(cx + 370 * S, cy + 80 * S), (cx - 410 * S, cy - 250 * S), (cx - 410 * S, cy + 200 * S)],
               fill=(255, 240, 160, 130))
    beam = beam.filter(ImageFilter.GaussianBlur(20 * S))
    base.alpha_composite(beam)
    d = ImageDraw.Draw(base)
    f1 = fit_text('ÚLTIMA', 700 * S, 170 * S)
    f2 = fit_text('LUZ', 700 * S, 230 * S)
    for text, y, f, fill in (('ÚLTIMA', cy - 100 * S, f1, (255, 214, 60, 255)), ('LUZ', cy + 80 * S, f2, (255, 248, 210, 255))):
        for k in range(12, 0, -1):    # extrusão roxa (Escuridão por trás)
            d.text((cx + k * S, y + k * S), text, font=f, fill=(46, 20, 90, 255), anchor='mm', stroke_width=9 * S,
                   stroke_fill=(46, 20, 90, 255))
        outlined_text(d, (cx, y), text, f, fill, 9 * S)
    # gosma pingando do "A" (longe do acento do Ú) e risquinhos de glitch
    rng = np.random.default_rng(3)
    goo(d, cx + 262 * S, cy - 178 * S, 40 * S, rng, drips=3)
    glitch_bits(d, (cx + 190 * S, cy + 10 * S, cx + 390 * S, cy + 170 * S), rng, 14)
    # subtítulo
    outlined_text(d, (cx, cy + 215 * S), 'um mod com Lumi, BF e o Pompom', font(30 * S, FONT_BOLD),
                  (255, 255, 255, 255), 5 * S)
    logo = base.resize((lw, lh), Image.LANCZOS)
    frames = []
    for i in range(8):
        s = 1.07 - 0.07 * i / 7
        fr = Image.new('RGBA', (int(lw * 1.08), int(lh * 1.08)), (0, 0, 0, 0))
        sc = logo.resize((int(lw * s), int(lh * s)), Image.LANCZOS)
        fr.alpha_composite(sc, ((fr.width - sc.width) // 2, (fr.height - sc.height) // 2))
        frames.append(fr)
    return logo, frames


def build_title():
    title_bg().save(os.path.join(IMG, 'titleBG.png'))
    logo, frames = logo_frames()
    sparrow.save_atlas(sparrow.seq('logo bumpin', frames), os.path.join(IMG, 'logoBumpin'), warn_edges=False)
    txt = 'APERTE ENTER PARA ACENDER A LUZ'
    ent = []
    for prefix, n in (('ENTER IDLE', 3), ('ENTER PRESSED', 2), ('ENTER FREEZE', 1)):
        for i in range(n):
            im = Image.new('RGBA', (1180, 110), (0, 0, 0, 0))
            dd = ImageDraw.Draw(im)
            f = fit_text(txt, 1100, 64, FONT_BOLD)
            col = (255, 255, 255, 255) if prefix != 'ENTER PRESSED' or i == 0 else (255, 230, 120, 255)
            if prefix == 'ENTER IDLE' and i == 2:
                col = (220, 220, 235, 255)
            outlined_text(dd, (590, 55), txt, f, col, 5, stroke_fill=(30, 16, 60))
            ent.append((f'{prefix}{i:04d}', im))
    sparrow.save_atlas(ent, os.path.join(IMG, 'titleEnter'), warn_edges=False)
    return logo


def build_menus(logo=None):
    # fundo do menu principal (1286x730) e versão sem cor
    bg = title_bg(1286, 730)
    a = np.array(bg).astype(np.float32)
    a[..., :3] = a[..., :3] * 0.85
    bg = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    bg.save(os.path.join(IMG, 'menuBG.png'))
    g = np.array(bg).astype(np.float32)
    gray = g[..., :3].mean(axis=2, keepdims=True)
    g[..., :3] = gray * 0.9 + 25
    Image.fromarray(g.clip(0, 255).astype(np.uint8)).save(os.path.join(IMG, 'menuDesat.png'))
    # faixa do Story Mode (1280x400)
    d = os.path.join(IMG, 'menubackgrounds')
    os.makedirs(d, exist_ok=True)
    sk, _ = sky(1600, 600, seed=6)
    band = sk.crop((160, 60, 1440, 460))
    st = street_props(3400, 900).resize((1360, 360))
    band.alpha_composite(st, (-300, 60))
    band.save(os.path.join(d, 'menu_cidade.png'))
    # título da semana no Story Mode
    d = os.path.join(IMG, 'storymenu')
    os.makedirs(d, exist_ok=True)
    im = Image.new('RGBA', (560, 90), (0, 0, 0, 0))
    dd = ImageDraw.Draw(im)
    outlined_text(dd, (280, 45), 'ÚLTIMA LUZ', fit_text('ÚLTIMA LUZ', 520, 72), (255, 214, 60, 255), 6,
                  stroke_fill=(46, 20, 90))
    im.save(os.path.join(d, 'ultima-luz.png'))

# ---------------------------------------------------------------- avulsos


def head_crop(im, box, size=150):
    h = im.crop(box)
    h = h.crop(h.getbbox())
    s = (size - 8) / max(h.size)
    h = h.resize((int(h.width * s), int(h.height * s)), Image.LANCZOS)
    t = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    t.alpha_composite(h, ((size - h.width) // 2, (size - h.height) // 2))
    return t


def badge(head, ring=(255, 214, 60)):
    im = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([2, 2, 147, 147], 22, fill=(46, 24, 86, 255), outline=ring + (255,), width=5)
    im.alpha_composite(head.resize((126, 126), Image.LANCZOS), (12, 12))
    return im


def build_misc():
    bf = head_crop(B.draw_bf('idle0', mouth='grin'), (B.AX - 200, B.AY - 520, B.AX + 170, B.AY - 300))
    lumi = head_crop(L.draw_lumi('cheer'), (L.AX - 140, L.AY - 400, L.AX + 200, L.AY - 196))
    pom = head_crop(P.draw_pompom('idle0', seed=3, slices=0), (P.AX - 160, P.AY - 760, P.AX + 220, P.AY - 350))
    pomc = head_crop(P.draw_pompom('idle0', eyes='corrupt', mouth='grin', goo=1.0, seed=11),
                     (P.AX - 160, P.AY - 760, P.AX + 220, P.AY - 350))
    d = os.path.join(IMG, 'achievements')
    os.makedirs(d, exist_ok=True)
    badge(bf).save(os.path.join(d, 'luz_primeiro_sinal.png'))
    badge(lumi).save(os.path.join(d, 'luz_lanterna_acesa.png'))
    badge(pomc, (150, 110, 255)).save(os.path.join(d, 'luz_fim_da_transmissao.png'))
    d = os.path.join(IMG, 'credits')
    os.makedirs(d, exist_ok=True)
    for n, im in (('lumi', lumi), ('pompom', pom), ('bf-sobrevivente', bf)):
        im.save(os.path.join(d, n + '.png'))
    cl = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    dd = ImageDraw.Draw(cl)
    dd.ellipse([6, 6, 144, 144], fill=(217, 119, 87, 255), outline=OUT + (255,), width=5)
    for i in range(8):
        a = math.radians(i * 45)
        dd.line([(75, 75), (75 + 50 * math.cos(a), 75 + 50 * math.sin(a))], fill=(255, 245, 235, 255), width=10)
    cl.save(os.path.join(d, 'claude.png'))
    pk = badge(lumi)
    pk.save(os.path.join(MOD, 'pack.png'))


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('all', 'stage'):
        build_stage()
    if what in ('all', 'title'):
        build_title()
    if what in ('all', 'menus'):
        build_menus()
    if what in ('all', 'misc'):
        build_misc()
