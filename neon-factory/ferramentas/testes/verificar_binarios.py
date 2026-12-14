#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Relê os arquivos .bin de NeonFactoryZone/rawdata do jeito que o jogo lê e
confere se batem com o mapa de cada ato (editor/layout_nfzN.txt):

  - layout: cabeçalho + ponteiros "0x8000 + deslocamento" (todas as linhas válidas)
  - chunks: palavras de 16 bits (bloco, espelhamento, bits de solidez)
  - blocos: 4 palavras de padrão do VDP (tile, paleta, espelhamento)
  - tiles:  4 bits por pixel
  - colisão: tabela intercalada (caminho 1 = byte par, caminho 2 = byte ímpar),
             formas tiradas dos mapas de altura globais do S3K

Uso (na pasta neon-factory):  python3 ferramentas/testes/verificar_binarios.py
"""

import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from nfz import config as C, arte                  # noqa: E402
from nfz.colisao import TabelaColisao              # noqa: E402
from nfz.terreno import Terreno, ler_mapa          # noqa: E402


def u16(b, i):
    return (b[i] << 8) | b[i + 1]


def main():
    falhas = 0
    for ato in range(1, 10):
        mapa = os.path.join(C.PASTA_EDITOR, "layout_nfz%d.txt" % ato)
        if os.path.exists(mapa):
            print("-- Ato %d --" % ato)
            falhas += verificar_ato(ato, mapa)
    print("RESULTADO: %s" % ("OK" if not falhas else "FALHOU"))
    sys.exit(1 if falhas else 0)


def verificar_ato(ato, mapa):
    raw = os.path.join(C.PASTA_MOD, "rawdata")
    arquivos = C.arquivos_rawdata(ato)
    ler = lambda n: open(os.path.join(raw, arquivos["nfz%d_%s" % (ato, n)]), "rb").read()
    lay, chk, blo, col, til, pal = (ler(n) for n in ("layout", "chunks", "blocos",
                                                     "colisao", "tiles", "paleta"))
    ter = Terreno(ler_mapa(mapa))
    tab = TabelaColisao()
    falhas = 0

    # Tamanhos
    assert len(lay) <= 0x1000, "layout grande demais"
    assert len(chk) % 0x80 == 0 and len(chk) // 0x80 <= 256
    assert len(blo) % 8 == 0 and len(blo) // 8 <= 0x300
    # Paleta: só as linhas 2 e 3 (0x40 bytes). Se tiver mais, ela apagaria a
    # linha 1 do jogo (cores dos anéis e das molas) ou passaria da paleta.
    assert len(pal) == 0x40, "a paleta deve ter só as linhas 2 e 3 (0x40 bytes), tem 0x%x" % len(pal)
    assert len(col) == 0x600
    assert len(til) % 32 == 0 and len(til) // 32 <= C.MAX_TILES
    w, bgw, h, bgh = (u16(lay, i) for i in (0, 2, 4, 6))
    assert (w, h) == (ter.larg_chunks, ter.alt_chunks), "tamanho do layout não bate com o mapa"

    # Todos os 64 ponteiros apontam para dentro do layout
    for i in range(0x40):
        p = u16(lay, 8 + i * 2)
        larg = w if i % 2 == 0 else bgw
        assert 0x8000 + 8 + 0x80 <= p and p - 0x8000 + larg <= len(lay), "ponteiro %d inválido: %04x" % (i, p)

    tiles = np.zeros((len(til) // 32, 8, 8), np.uint8)
    for t in range(len(tiles)):
        for y in range(8):
            for x in range(4):
                b = til[t * 32 + y * 4 + x]
                tiles[t, y, x * 2] = b >> 4
                tiles[t, y, x * 2 + 1] = b & 15

    img = np.zeros((h * 128, w * 128), np.uint8)
    solido1 = np.zeros_like(img, bool)
    solido2 = np.zeros_like(img, bool)
    for cy in range(h):
        p = u16(lay, 8 + cy * 4) - 0x8000
        for cx in range(w):
            ci = lay[p + cx]
            for k in range(64):
                e = u16(chk, ci * 0x80 + k * 2)
                bi, fx, fy = e & 0x3ff, bool(e & 0x400), bool(e & 0x800)
                bloco = np.zeros((16, 16), np.uint8)
                for q in range(4):
                    pw = u16(blo, bi * 8 + q * 2)
                    assert bi == 0 or (pw >> 13) & 3 == C.LINHA_PALETA_TERRENO
                    t = tiles[pw & 0x7ff]
                    if pw & 0x800:
                        t = t[:, ::-1]
                    if pw & 0x1000:
                        t = t[::-1]
                    qy, qx = divmod(q, 2)
                    bloco[qy * 8:qy * 8 + 8, qx * 8:qx * 8 + 8] = t
                if fx:
                    bloco = bloco[:, ::-1]
                if fy:
                    bloco = bloco[::-1]
                by, bx = divmod(k, 8)
                y0, x0 = cy * 128 + by * 16, cx * 128 + bx * 16
                img[y0:y0 + 16, x0:x0 + 16] = bloco
                # colisão como em maingame/collision.lemon: u8[base + bloco*2] (+1 no caminho 2)
                for caminho, bit, alvo in ((0, 0x1000, solido1), (1, 0x4000, solido2)):
                    forma = col[bi * 2 + caminho] if bi else 0
                    if forma and (e & bit):
                        alvo[y0:y0 + 16, x0:x0 + 16] = tab.mascara_da_forma(forma, fx, fy)

    esperado = arte.desenhar_terreno(ter)
    dif_arte = int((img != esperado).sum())
    dif1 = int((solido1 != ter.p1).sum())
    dif2 = int((solido2 != ter.p2).sum())
    print("Pixels de arte diferentes do esperado: %d" % dif_arte)
    print("Pixels de colisão diferentes (caminho 1): %d de %d sólidos" % (dif1, int(ter.p1.sum())))
    print("Pixels de colisão diferentes (caminho 2): %d de %d sólidos" % (dif2, int(ter.p2.sum())))
    if dif_arte:
        falhas += 1
    # A colisão do S3K é feita de formas prontas; pequenas diferenças em curvas são normais.
    if dif1 > 0.01 * ter.p1.sum() or dif2 > 0.01 * ter.p2.sum():
        falhas += 1
    return falhas


if __name__ == "__main__":
    main()
