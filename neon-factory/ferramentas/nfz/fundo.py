# -*- coding: utf-8 -*-
"""
Fundo com parallax: 4 camadas PNG de 512 px de largura (repetem na horizontal).

O S3AIR desenha o fundo da Death Egg Zone exatamente assim: desliga o plano B
do VDP e desenha um sprite PNG atrás do cenário (level/13_dez/level_dez.lemon).
A vantagem é funcionar em qualquer largura de tela (widescreen).

Cada camada usa no máximo 16 cores com níveis do Mega Drive, para manter o
visual 16-bit. Mude as SEMENTES para sortear outra cidade.
"""

import random

import numpy as np
from PIL import Image

from .arte import NIVEIS_MD

LARG = 512
# Altura extra (preenchida) embaixo das camadas: quando a câmera desce, as camadas
# sobem (parallax) e essa base evita aparecer um buraco de céu embaixo delas.
EXTRA = 160

# Onde a linha do "chão" de cada camada fica na tela quando a câmera está na
# altura de referência (o começo da fase). O chão da fase fica em y ~ 118 na tela.
# (usado pelo nfz_tela.lemon através das constantes geradas)


def md(r, g, b):
    return (NIVEIS_MD[r], NIVEIS_MD[g], NIVEIS_MD[b])


def _salvar(arr, pal, caminho, opaco=False):
    """arr: índices (0 = transparente se não for opaco)."""
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), np.uint8)
    for i, c in enumerate(pal):
        m = arr == i
        rgba[m, 0], rgba[m, 1], rgba[m, 2] = c
        rgba[m, 3] = 255 if (opaco or i != 0) else 0
    Image.fromarray(rgba, "RGBA").save(caminho)
    return rgba


def camada_ceu(caminho):
    """Céu noturno roxo em faixas (estilo Mega Drive), estrelas e lua."""
    H = 224
    pal = [md(0, 0, 1), md(1, 0, 2), md(1, 0, 3), md(2, 0, 3), md(3, 0, 4), md(4, 1, 4),
           md(5, 1, 5), md(7, 7, 7), md(5, 5, 6), md(7, 7, 5), md(6, 6, 4), md(2, 1, 4)]
    a = np.zeros((H, LARG), np.uint8)
    faixas = [0, 1, 2, 3, 4, 5, 6]
    for y in range(H):
        f = min(len(faixas) - 1, y * len(faixas) // 200)
        a[y, :] = faixas[f]
        # pontilhado na transição entre faixas
        if f + 1 < len(faixas) and (y * len(faixas)) % 200 > 200 - 12:
            a[y, (np.arange(LARG) + y) % 2 == 0] = faixas[f + 1]
    rnd = random.Random(7)
    for _ in range(140):
        x, y = rnd.randrange(LARG), rnd.randrange(120)
        a[y, x] = rnd.choice([7, 8, 8, 8])
    # lua
    cx, cy, r = 400, 40, 18
    yy, xx = np.mgrid[0:H, 0:LARG]
    d2 = (xx - cx) ** 2 + (yy - cy) ** 2
    a[d2 <= (r + 3) ** 2] = np.where(a[d2 <= (r + 3) ** 2] < 3, 3, a[d2 <= (r + 3) ** 2])
    a[d2 <= r ** 2] = 9
    a[(d2 <= r ** 2) & ((xx - cx - 6) ** 2 + (yy - cy + 4) ** 2 <= 30)] = 10
    a[(d2 <= r ** 2) & ((xx - cx + 7) ** 2 + (yy - cy - 6) ** 2 <= 16)] = 10
    return _salvar(a, pal, caminho, opaco=True)


def camada_cidade(caminho):
    """Prédios distantes com janelas acesas."""
    H = 200 + EXTRA
    pal = [(0, 0, 0), md(1, 0, 2), md(2, 1, 3), md(6, 5, 1), md(0, 4, 5), md(6, 1, 5), md(1, 1, 3)]
    a = np.zeros((H, LARG), np.uint8)
    a[200:, :] = 1          # base sólida (aparece quando a câmera desce)
    H = 200
    rnd = random.Random(11)
    x = 0
    while x < LARG:
        w = rnd.randrange(24, 56)
        h = rnd.randrange(30, 95)
        top = H - h
        a[top:, x:min(LARG, x + w)] = 1
        a[top, x:min(LARG, x + w)] = 2
        # antena
        if rnd.random() < 0.4:
            ax = x + w // 2
            a[top - 12:top, ax % LARG] = 2
            a[top - 13, ax % LARG] = 5
        for wy in range(top + 6, H - 4, 8):
            for wx in range(x + 4, x + w - 4, 6):
                if rnd.random() < 0.35:
                    a[wy:wy + 3, wx % LARG:(wx % LARG) + 2] = rnd.choice([3, 3, 4, 6])
        x += w + rnd.randrange(0, 6)
    return _salvar(a, pal, caminho)


def camada_fabrica(caminho):
    """Silhueta da fábrica: chaminés, tanques e letreiros neon."""
    H = 220 + EXTRA
    pal = [(0, 0, 0), md(0, 0, 1), md(1, 0, 2), md(2, 1, 3), md(7, 1, 6), md(0, 6, 7),
           md(7, 1, 1), md(4, 0, 3), md(0, 3, 4)]
    a = np.zeros((H, LARG), np.uint8)
    rnd = random.Random(23)
    base = 150
    a[base:, :] = 1
    a[base, :] = 3
    x = 8
    while x < LARG - 30:
        tipo = rnd.choice(["chamine", "tanque", "galpao"])
        if tipo == "chamine":
            w, h = rnd.randrange(10, 16), rnd.randrange(70, 120)
            a[base - h:base, x:x + w] = 2
            a[base - h:base - h + 4, x - 2:x + w + 2] = 3
            a[base - h + 10:base - h + 12, x:x + w] = 7
            a[base - h - 2:base - h, x + w // 2] = 6       # luz vermelha
            x += w + rnd.randrange(16, 40)
        elif tipo == "tanque":
            w = rnd.randrange(30, 46)
            yy, xx = np.mgrid[0:H, 0:LARG]
            cx, cy, r = x + w // 2, base - w // 2, w // 2
            m = ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r) | ((yy >= cy) & (yy < base) & (abs(xx - cx) <= r))
            a[m] = 2
            a[cy - 1:cy + 1, x:x + w] = 8
            x += w + rnd.randrange(10, 30)
        else:
            w, h = rnd.randrange(50, 80), rnd.randrange(30, 50)
            a[base - h:base, x:x + w] = 2
            for i in range(0, w, 12):           # telhado serrilhado
                for k in range(8):
                    if x + i + k < LARG:
                        a[base - h - k:base - h, x + i + k] = 2
            # letreiro neon
            lx = x + 8
            a[base - h + 8:base - h + 18, lx:lx + w - 16] = 1
            a[base - h + 8, lx:lx + w - 16] = rnd.choice([4, 5])
            a[base - h + 17, lx:lx + w - 16] = a[base - h + 8, lx]
            for i in range(lx + 3, lx + w - 19, 5):
                a[base - h + 11:base - h + 15, i:i + 3] = a[base - h + 8, lx]
            x += w + rnd.randrange(10, 30)
    return _salvar(a, pal, caminho)


def camada_perto(caminho):
    """Cerca e canos escuros mais perto da câmera."""
    H = 240 + EXTRA
    pal = [(0, 0, 0), md(0, 0, 1), md(1, 0, 2), md(1, 1, 2), md(0, 4, 5)]
    a = np.zeros((H, LARG), np.uint8)
    top = 170
    a[top:, :] = 1
    # cano horizontal
    a[top - 20:top - 12, :] = 2
    a[top - 20, :] = 3
    a[top - 16, ::3] = 3
    for x in range(0, LARG, 64):
        a[top - 23:top - 9, x:x + 5] = 3       # braçadeira
    # cerca baixa
    for x in range(0, LARG, 32):
        a[top - 34:top, x:x + 2] = 2
    for y in range(top - 34, top, 6):
        for x in range(LARG):
            if (x + y) % 12 == 0 or (x - y) % 12 == 0:
                a[y:y + 1, x] = 2
    a[top - 35, :] = 3
    # luzinhas neon nos postes
    for x in range(0, LARG, 64):
        a[top - 37:top - 35, x:x + 2] = 4
    return _salvar(a, pal, caminho)


CAMADAS = [
    # chave do sprite, função, fator X, fator Y, y base, render queue
    ("nfz_bg_ceu", camada_ceu),
    ("nfz_bg_cidade", camada_cidade),
    ("nfz_bg_fabrica", camada_fabrica),
    ("nfz_bg_perto", camada_perto),
]
