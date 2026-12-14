# -*- coding: utf-8 -*-
"""
Imagens de conferência (pasta neon-factory/preview/):
  - fase.png:     a fase remontada a partir dos arquivos .bin gerados
                  (é o que o jogo vai desenhar), com objetos e anéis marcados
  - colisao.png:  a colisão que o jogo vai usar (verde = caminho 1,
                  laranja = caminho 2, branco = os dois) por cima da arte
  - grade.png:    a fase com a grade de chunks 128x128 e as coordenadas,
                  para ajudar a editar o layout_nfz.txt e o objetos_nfz.txt
"""

import os

import numpy as np
from PIL import Image, ImageDraw

from . import config as C
from .arte import paleta_rgb

COR_FUNDO = (24, 12, 40)

CORES_OBJ = {
    "OBJECTTABLE2_01": (255, 255, 255),     # monitor
    "OBJECTTABLE2_02": (120, 120, 120),     # path swapper
    "OBJECTTABLE2_07": (255, 230, 0),       # mola
    "OBJECTTABLE2_08": (200, 200, 220),     # espinhos
    "OBJECTTABLE2_34": (0, 120, 255),       # starpost
}


def _rgb(indices):
    pal = np.array(paleta_rgb(), np.uint8)
    rgb = pal[indices]
    rgb[indices == 0] = COR_FUNDO
    return rgb


def _marcar(d, objs, aneis, inicio, inicio_k):
    for (x, y) in aneis:
        d.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(255, 220, 0), width=2)
    for (x, y, const, sub, flags, com) in objs:
        cor = CORES_OBJ.get(const, (255, 0, 255))
        if const == "OBJECTTABLE2_02":
            meia = (0x20, 0x40, 0x80, 0x100)[sub & 3]
            d.line([x, y - meia, x, y + meia], fill=cor, width=1)
            continue
        d.rectangle([x - 12, y - 12, x + 12, y + 12], outline=cor, width=2)
        d.text((x - 12, y - 26), com, fill=cor)
    for (pos, nome, cor) in ((inicio, "INICIO", (0, 255, 0)), (inicio_k, "KNUCKLES", (255, 60, 60))):
        x, y = pos
        d.rectangle([x - 9, y - 19, x + 9, y + 19], outline=cor, width=2)
        d.text((x - 20, y - 34), nome, fill=cor)


def gerar(fat, objetos, pasta=C.PASTA_PREVIEW):
    os.makedirs(pasta, exist_ok=True)
    img, col = fat.reconstruir()
    rgb = _rgb(img)

    # --- fase.png ----------------------------------------------------------
    fase = Image.fromarray(rgb, "RGB")
    d = ImageDraw.Draw(fase)
    _marcar(d, objetos.objs, objetos.aneis, objetos.inicio, objetos.inicio_knuckles)
    fase.save(os.path.join(pasta, "fase.png"))

    # --- colisao.png -------------------------------------------------------
    c = (rgb.astype(np.float32) * 0.35).astype(np.uint8)
    c[col == 1] = (60, 220, 60)
    c[col == 2] = (255, 140, 0)
    c[col == 3] = (240, 240, 240)
    Image.fromarray(c, "RGB").save(os.path.join(pasta, "colisao.png"))

    # --- grade.png -----------------------------------------------------------
    g = Image.fromarray(rgb, "RGB")
    d = ImageDraw.Draw(g)
    T = C.TAM_CHUNK
    h, w = fat.layout.shape
    for cx in range(w + 1):
        d.line([cx * T, 0, cx * T, h * T], fill=(90, 90, 90))
    for cy in range(h + 1):
        d.line([0, cy * T, w * T, cy * T], fill=(90, 90, 90))
    for cy in range(h):
        for cx in range(w):
            d.text((cx * T + 3, cy * T + 2), "%d,%d" % (cx, cy), fill=(200, 200, 200))
            d.text((cx * T + 3, cy * T + 12), "x=%d" % (cx * T), fill=(130, 130, 130))
    g.save(os.path.join(pasta, "grade.png"))


# ---------------------------------------------------------------------------
# Imagens do Act Select (480x80, 8 bits com paleta, como as originais em
# data/sprites/zone_preview/ do jogo)
# ---------------------------------------------------------------------------

def _quadro(rgb_fase, camadas, camx, camy, larg=480, alt=224):
    """Monta um quadro como o jogo desenharia: fundo com parallax + cenário."""
    q = np.zeros((alt, larg, 3), np.uint8)
    params = [  # (chave, fator x, y base, divisor y) -- igual a nfz_tela.lemon
        ("nfz_bg_ceu", 32, 0, 0),
        ("nfz_bg_cidade", 8, 70, 32),
        ("nfz_bg_fabrica", 4, 100, 16),
        ("nfz_bg_perto", 2, 150, 8),
    ]
    for chave, fx, yb, dy in params:
        cam = camadas[chave]
        h, w = cam.shape[:2]
        py = yb - (camy // dy if dy else 0)
        desl = (camx // fx) % w
        for y in range(alt):
            sy = y - py
            if not (0 <= sy < h):
                continue
            linha = np.roll(cam[sy], -desl, axis=0)
            linha = np.concatenate([linha] * (larg // w + 2))[:larg]
            m = linha[:, 3] > 0
            q[y][m] = linha[m, :3]
    reg = rgb_fase[camy:camy + alt, camx:camx + larg]
    m = reg.any(axis=2) & ~np.all(reg == COR_FUNDO, axis=2)
    q[:reg.shape[0], :reg.shape[1]][m] = reg[m]
    return q


def gerar_act_select(fat, pasta_sprites, posicoes):
    """posicoes: lista de (camx, camy, y_recorte) para cada imagem."""
    img, _ = fat.reconstruir()
    rgb = _rgb(img)
    camadas = {}
    for chave in ("nfz_bg_ceu", "nfz_bg_cidade", "nfz_bg_fabrica", "nfz_bg_perto"):
        camadas[chave] = np.array(Image.open(os.path.join(pasta_sprites, chave + ".png")).convert("RGBA"))
    entradas = {}
    for i, (camx, camy, yr) in enumerate(posicoes):
        camx = max(0, min(camx, rgb.shape[1] - 480))
        camy = max(0, min(camy, rgb.shape[0] - 224))
        q = _quadro(rgb, camadas, camx, camy)[yr:yr + 80]
        nome = "nfz_preview_%s" % "ab"[i]
        im = Image.fromarray(q, "RGB").quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE)
        im.save(os.path.join(pasta_sprites, nome + ".bmp"))
        entradas[nome] = {"File": nome + ".bmp"}
    return entradas
