# -*- coding: utf-8 -*-
"""
Ícones do mod (aparecem no menu Mods do jogo): icon.png 256x256,
icon-64px.png e icon-16px.png, desenhados em pixel art 64x64 e ampliados.
"""

import os

import numpy as np
from PIL import Image

from .fundo import md


def _desenho64():
    pal = {
        "ceu1": md(1, 0, 2), "ceu2": md(2, 0, 3), "ceu3": md(4, 1, 4),
        "predio": md(1, 0, 1), "janela": md(7, 6, 0),
        "ciano": md(0, 6, 7), "ciano2": md(0, 3, 5), "rosa": md(7, 1, 6),
        "aco": md(2, 2, 3), "aco2": md(3, 3, 4), "amarelo": md(7, 6, 0), "preto": md(0, 0, 1),
    }
    a = np.zeros((64, 64, 3), np.uint8)
    y, x = np.mgrid[0:64, 0:64]
    a[:] = pal["ceu1"]
    a[y >= 14] = pal["ceu2"]
    a[y >= 28] = pal["ceu3"]
    # fábrica: chaminés e galpão com telhado serrilhado
    for cx, topo in ((10, 12), (18, 18)):
        a[(x >= cx) & (x < cx + 4) & (y >= topo) & (y < 50)] = pal["predio"]
        a[(x >= cx) & (x < cx + 4) & (y == topo + 2)] = pal["rosa"]
    galpao = (x >= 4) & (x < 60) & (y >= 50 - ((x - 4) % 10) // 2 - 6) & (y < 52)
    a[galpao] = pal["predio"]
    a[(y >= 36) & (y < 52) & (x >= 26) & (x < 60)] = pal["predio"]
    jan = (y >= 40) & (y < 48) & (x >= 28) & (x < 58) & ((x % 6) < 3) & ((y % 4) < 2)
    a[jan] = pal["janela"]
    # placa neon "NF"
    placa = (x >= 30) & (x < 56) & (y >= 22) & (y < 34)
    a[placa] = pal["preto"]
    borda = placa & ((x == 30) | (x == 55) | (y == 22) | (y == 33))
    a[borda] = pal["rosa"]
    letras = [  # N e F em 5x7
        "10001", "11001", "10101", "10011", "10001", "10001", "10001",
    ], [
        "11111", "10000", "10000", "11110", "10000", "10000", "10000",
    ]
    for i, letra in enumerate(letras):
        for ly, linha in enumerate(letra):
            for lx, c in enumerate(linha):
                if c == "1":
                    a[24 + ly, 34 + i * 9 + lx] = pal["ciano"]
    # chão de metal com faixa de perigo
    a[y >= 52] = pal["aco"]
    a[(y >= 52) & (((x + y) // 3) % 2 == 0)] = pal["aco2"]
    a[y == 52] = pal["ciano"]
    a[(y >= 54) & (y < 57)] = np.where(((x[(y >= 54) & (y < 57)] + y[(y >= 54) & (y < 57)]) // 3) % 2 == 0,
                                       0, 1)[:, None] * np.array(pal["amarelo"], np.uint8)
    return a


def gerar(pasta_mod):
    a = _desenho64()
    im = Image.fromarray(a, "RGB")
    im.resize((256, 256), Image.NEAREST).save(os.path.join(pasta_mod, "icon.png"))
    im.save(os.path.join(pasta_mod, "icon-64px.png"))
    im.resize((16, 16), Image.BOX).save(os.path.join(pasta_mod, "icon-16px.png"))
