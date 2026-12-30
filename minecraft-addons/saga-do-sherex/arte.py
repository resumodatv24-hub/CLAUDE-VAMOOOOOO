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


def robo(nome, corpo, juntas, luz, app, peito, camera=False):
    """juntas: cores da antena, braço direito, braço esquerdo, perna direita e perna esquerda."""
    antena, bd, be, pd, pe = juntas
    # O Claude já nasce com os braços esticados, segurando a câmera.
    braco = lambda x, cor: ([x, 12, -7], [3, 3, 8], cor, {}) if camera else ([x, 8, -1], [3, 8, 3], cor, {})
    o = {
        "raiz": (None, [0, 0, 0], []),
        "body": ("raiz", [0, 8, 0], [([-4, 8, -2], [8, 8, 5], corpo, {"frente": peito})]),
        "head": ("raiz", [0, 16, 0], [
            # A cabeça é o ícone do app.
            ([-5, 16, -4], [10, 10, 8], corpo, {"frente": [(0, 0, 10, 10, app)]}),
            ([-0.5, 26, -0.5], [1, 3, 1], antena, {}),
            ([-1, 29, -1], [2, 2, 2], luz, {})]),
        "braco_d": ("raiz", [-5.5, 15, 0], [braco(-7, bd)]),
        "braco_e": ("raiz", [5.5, 15, 0], [braco(4, be)]),
        "perna_d": ("raiz", [-2, 8, 0], [([-4, 0, -1], [3, 8, 3], pd, {})]),
        "perna_e": ("raiz", [2, 8, 0], [([1, 0, -1], [3, 8, 3], pe, {})]),
    }
    if camera:
        o["camera"] = ("raiz", [0, 13, -8], [
            ([-4, 11, -10], [8, 5, 3], PRETO, {"frente": [(0, 0, 2, 1, (255, 240, 170)), (6, 0, 1, 1, (220, 40, 40))]}),
            ([-2, 12, -12], [4, 3, 2], (70, 70, 80), {"frente": [(1, 1, 2, 1, (110, 190, 240))]})])
    modelo(nome, 64, o)


TEX.mkdir(parents=True, exist_ok=True)
CRACHA = [(1, 1, 4, 3, BRANCO), (2, 2, 2, 1, PRETO)]
GRAVATA = [(3, 0, 2, 6, (200, 40, 50)), (2, 0, 4, 1, BRANCO)]
PENTE_DE_RAM = [(1, 2, 6, 3, (38, 130, 72)), (2, 3, 1, 1, PRETO), (4, 3, 1, 1, PRETO), (1, 5, 6, 1, (232, 190, 70))]
robo("claude", (222, 125, 88), [(176, 88, 60)] * 5, (255, 210, 80), "claude", CRACHA, camera=True)
robo("grok", (52, 54, 64), [(30, 31, 38)] * 5, (235, 240, 250), "grok", GRAVATA)
# Cada braço e perna do Sherex tem uma cor do logo do ShareX.
AZUL, VERDE, VERMELHO, AMARELO = (45, 125, 255), (15, 175, 45), (250, 40, 35), (255, 190, 10)
robo("sherex", (236, 239, 245), [(120, 126, 140), AZUL, VERDE, VERMELHO, AMARELO], VERMELHO, "sharex", PENTE_DE_RAM)

for app in ("claude", "grok"):
    logo(app, 64).save(TEX / f"chip_{app}.png")
# Pente de RAM: placa verde, chips pretos e contatos dourados.
ram = Image.new("RGBA", (16, 16))
for cor, x, y, w, h in [((20, 78, 42), 0, 4, 16, 8), ((38, 130, 72), 1, 5, 14, 5), *((PRETO, x, 6, 3, 3) for x in (2, 6, 11)),
                        *(((232, 190, 70), x, 10, 1, 2) for x in range(1, 15) if x != 8)]:
    ram.paste(tom(cor, 1), (x, y, x + w, y + h))
ram.save(TEX / "pente_ram.png")
# Ícone dos pacotes: o rosto do Sherex.
capa = Image.new("RGBA", (256, 256), (236, 239, 245, 255))
capa.alpha_composite(logo("sharex", 224), (16, 16))
for p in (RP, RP.parent.parent / "behavior_packs/saga_sherex"):
    p.mkdir(parents=True, exist_ok=True)
    capa.save(p / "pack_icon.png")
