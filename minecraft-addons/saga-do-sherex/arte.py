"""Desenha as texturas (pixel art por código, sem IA generativa) e os modelos dos mobs.
Uso: python3 arte.py   (precisa do Pillow; sobrescreve models/ e textures/ do pacote de recursos)"""
import json, random
from pathlib import Path
from PIL import Image

LOGOS = Path(__file__).parent / "logos"
E = 8  # cada pixel do desenho vira 8x8, para os logos ficarem nítidos
RP = Path(__file__).parent / "resource_packs/saga_sherex"
TEX = RP / "textures/saga_sherex"
LUZ = {"cima": 1.12, "baixo": 0.65, "frente": 1.0, "tras": 0.9, "dir": 0.85, "esq": 0.85}


def tom(cor, f):
    return tuple(max(0, min(255, round(c * f))) for c in cor[:3]) + (255,)


def logo(app, lado):
    """Ícone oficial do app. Claude e Grok vêm só com o símbolo, então ganham o fundo do ícone do app."""
    img = Image.open(LOGOS / f"{app}.png").convert("RGBA")
    fundo, simbolo = {"claude": ((217, 119, 87), (250, 246, 238)), "grok": ((0, 0, 0), (255, 255, 255))}.get(app, (None, None))
    if not fundo:
        return img.resize((lado, lado), Image.LANCZOS)
    margem = round(lado * 0.17)
    dentro = img.getchannel("A").resize((lado - 2 * margem,) * 2, Image.LANCZOS)
    saida = Image.new("RGBA", (lado, lado), fundo + (255,))
    saida.paste(simbolo + (255,), (margem, margem), dentro)
    return saida


def modelo(nome, lado, ossos, altura=2):
    """ossos: {osso: (pai, pivô, [(origem, tamanho, cor, {face: [(x, y, w, h, cor)]})])}"""
    random.seed(nome)
    img = Image.new("RGBA", (lado, lado))
    x = y = linha = 0
    logos = []
    saida = []
    for osso, (pai, pivo, cubos) in ossos.items():
        b = {"name": osso, "pivot": pivo}
        if pai:
            b["parent"] = pai
        b["cubes"] = []
        for origem, (w, h, d), cor, enfeites in cubos:
            larg, alt = 2 * (w + d), d + h
            if x + larg > lado:
                x, y, linha = 0, y + linha, 0
            assert y + alt <= lado, f"{nome}: textura {lado}px não cabe"
            faces = {
                "cima": (x + d, y, w, d), "baixo": (x + d + w, y, w, d),
                "dir": (x, y + d, d, h), "frente": (x + d, y + d, w, h),
                "esq": (x + d + w, y + d, d, h), "tras": (x + 2 * d + w, y + d, w, h),
            }
            for face, (fx, fy, fw, fh) in faces.items():
                for i in range(fw):
                    for j in range(fh):
                        borda = min(fw, fh) > 3 and (i in (0, fw - 1) or j in (0, fh - 1))
                        f = LUZ[face] * (0.86 if borda else 1) * random.uniform(0.96, 1.04)
                        img.putpixel((fx + i, fy + j), tom(cor, f))
                for ex, ey, ew, eh, ecor in enfeites.get(face, []):
                    if isinstance(ecor, str):
                        logos.append((ecor, ew * E, ((fx + ex) * E, (fy + ey) * E)))
                        continue
                    assert ex + ew <= fw and ey + eh <= fh, f"{nome}/{osso}: enfeite fora da face"
                    img.paste(tom(ecor, 1), (fx + ex, fy + ey, fx + ex + ew, fy + ey + eh))
            b["cubes"].append({"origin": origem, "size": [w, h, d], "uv": [x, y]})
            x, linha = x + larg, max(linha, alt)
        saida.append(b)
    geo = {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {
            "identifier": f"geometry.saga_sherex.{nome}", "texture_width": lado, "texture_height": lado,
            "visible_bounds_width": 4, "visible_bounds_height": altura + 1, "visible_bounds_offset": [0, altura / 2, 0]},
        "bones": saida}]}
    (RP / "models/entity").mkdir(parents=True, exist_ok=True)
    (RP / f"models/entity/{nome}.geo.json").write_text(json.dumps(geo, indent=2) + "\n")
    img = img.resize((lado * E, lado * E), Image.NEAREST)
    for app, tam, onde in logos:
        img.alpha_composite(logo(app, tam), onde)
    img.save(TEX / f"{nome}.png")


PRETO, BRANCO = (24, 24, 30), (245, 243, 235)


def robo(nome, corpo, junta, luz, camera):
    e = {"frente": [(0, 0, 10, 10, nome)]}  # a cabeça é o ícone do app
    peito = [(1, 1, 4, 3, BRANCO), (2, 2, 2, 1, PRETO)] if camera else [(3, 0, 2, 6, (200, 40, 50)), (2, 0, 4, 1, BRANCO)]  # crachá ou gravata
    # O Claude já nasce com os braços esticados, segurando a câmera.
    braco = lambda x: ([x, 12, -7], [3, 3, 8], junta, {}) if camera else ([x, 8, -1], [3, 8, 3], junta, {})
    o = {
        "raiz": (None, [0, 0, 0], []),
        "body": ("raiz", [0, 8, 0], [([-4, 8, -2], [8, 8, 5], corpo, {"frente": peito})]),
        "head": ("raiz", [0, 16, 0], [
            ([-5, 16, -4], [10, 10, 8], corpo, e),
            ([-0.5, 26, -0.5], [1, 3, 1], junta, {}),
            ([-1, 29, -1], [2, 2, 2], luz, {})]),
        "braco_d": ("raiz", [-5.5, 15, 0], [braco(-7)]),
        "braco_e": ("raiz", [5.5, 15, 0], [braco(4)]),
        "perna_d": ("raiz", [-2, 8, 0], [([-4, 0, -1], [3, 8, 3], junta, {})]),
        "perna_e": ("raiz", [2, 8, 0], [([1, 0, -1], [3, 8, 3], junta, {})]),
    }
    if camera:
        o["camera"] = ("raiz", [0, 13, -8], [
            ([-4, 11, -10], [8, 5, 3], PRETO, {"frente": [(0, 0, 2, 1, (255, 240, 170)), (6, 0, 1, 1, (220, 40, 40))]}),
            ([-2, 12, -12], [4, 3, 2], (70, 70, 80), {"frente": [(1, 1, 2, 1, (110, 190, 240))]})])
    modelo(nome, 64, o)


TEX.mkdir(parents=True, exist_ok=True)
robo("claude", (222, 125, 88), (176, 88, 60), (255, 210, 80), True)
robo("grok", (52, 54, 64), (30, 31, 38), (235, 240, 250), False)

CINZA, ROSA = (150, 146, 150), (240, 160, 170)
ROXO, VERDE, OURO = (122, 74, 176), (38, 130, 72), (232, 190, 70)
BOCA = [(1, 6, 12, 5, (60, 14, 30))] + [(i, 6, 1, 2, BRANCO) for i in (2, 4, 9, 11)] + [(i, 10, 1, 1, BRANCO) for i in (3, 10)]
RAM = {f: [(1, y, 3, 2, PRETO) for y in (1, 4)] + [(0, 8, 5, 1, OURO)] for f in ("dir", "esq")}
modelo("sherex", 128, {
    "raiz": (None, [0, 0, 0], []),
    "body": ("raiz", [0, 4, 0], [
        ([-7, 4, -6], [14, 13, 12], ROXO, {"frente": BOCA}),
        ([-3, 3, -9], [6, 5, 1], BRANCO, {"frente": [(1, 1, 4, 3, CINZA), (2, 2, 1, 1, PRETO), (4, 2, 1, 1, PRETO)]}),  # print do rato na boca
        ([-3, 7, -8], [6, 1, 2], (214, 70, 100), {}),
        ([-6, 17, -2], [2, 9, 5], VERDE, RAM), ([4, 17, -2], [2, 9, 5], VERDE, RAM)]),  # chifres de pente de memória
    "head": ("body", [0, 15, -6], [
        ([-5, 11, -9], [10, 10, 3], (60, 60, 72), {"frente": [(1, 1, 8, 8, "sharex")]})]),  # o olho é o logo do ShareX
    "braco_d": ("raiz", [-8, 13, 0], [([-10, 5, -2], [3, 9, 4], ROXO, {})]),
    "braco_e": ("raiz", [8, 13, 0], [([7, 5, -2], [3, 9, 4], ROXO, {})]),
    "perna_d": ("raiz", [-3.5, 4, 0], [([-6, 0, -3], [5, 4, 6], (88, 50, 134), {})]),
    "perna_e": ("raiz", [3.5, 4, 0], [([1, 0, -3], [5, 4, 6], (88, 50, 134), {})]),
})


def icone(nome, linhas, cores):
    img = Image.new("RGBA", (16, 16))
    for y, l in enumerate(linhas):
        assert len(l) == 16, (nome, y)
        for x, c in enumerate(l):
            if c != ".":
                img.putpixel((x, y), cores[c] + (255,))
    img.save(TEX / f"{nome}.png")


CORES = {"k": PRETO, "w": BRANCO, "g": CINZA, "r": ROSA, "s": (30, 44, 66)}
for app in ("claude", "grok"):
    logo(app, 64).save(TEX / f"chip_{app}.png")
icone("print", [
    "................", ".kkkkkkkkkkkkkk.", ".kwwwwwwwwwwwwk.", ".kwsssssssssswk.", ".kwsggssssggswk.", ".kwsgrgssgrgswk.",
    ".kwssggggggsswk.", ".kwssgkggkgsswk.", ".kwssggggggsswk.", ".kwsssgrrgssswk.", ".kwssssggsssswk.", ".kwsssssssssswk.",
    ".kwwwwwwwwwwwwk.", ".kwwwwwwwwwwwwk.", ".kkkkkkkkkkkkkk.", "................"], CORES)

# Ícone dos pacotes: a cara do Sherex, tirada da própria textura.
ossos = {b["name"]: b for b in json.loads((RP / "models/entity/sherex.geo.json").read_text())["minecraft:geometry"][0]["bones"]}
textura = Image.open(TEX / "sherex.png")


def frente(osso):
    c = ossos[osso]["cubes"][0]
    (w, h, d), (u, v) = c["size"], c["uv"]
    return textura.crop(((u + d) * E, (v + d) * E, (u + d + w) * E, (v + d + h) * E))


capa = Image.new("RGBA", (18 * E, 18 * E), (30, 34, 48, 255))
capa.paste(frente("body"), (2 * E, 4 * E))
capa.paste(frente("head"), (4 * E, 1 * E))
capa = capa.resize((256, 256), Image.LANCZOS)
for p in (RP, RP.parent.parent / "behavior_packs/saga_sherex"):
    p.mkdir(parents=True, exist_ok=True)
    capa.save(p / "pack_icon.png")
