#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Build da Neon Factory Zone.

Lê os arquivos editáveis da pasta editor/ e gera tudo que o mod precisa:

  editor/layout_nfz.txt   ->  NeonFactoryZone/rawdata/nfz_*.bin   (tiles, blocos,
                              chunks, colisão, layout, paleta) + rawdata/nfz.json
  editor/objetos_nfz.txt  ->  NeonFactoryZone/scripts/nfz_objetos_gerado.lemon
  (código)                ->  NeonFactoryZone/sprites/nfz_bg_*.png + nfz_sprites.json
                              (fundo com parallax)
                          ->  neon-factory/preview/*.png  (imagens para conferir)

Uso (na pasta neon-factory):
    python3 ferramentas/build.py

Precisa de Python 3.8+, numpy e Pillow (pip install numpy pillow).
Na primeira vez, baixa 3 arquivos pequenos de colisão do disassembly público
do S3K (github.com/sonicretro/skdisasm) para ferramentas/cache/. Eles só servem
para escolher as formas de colisão; não vão dentro do mod.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from nfz import config as C                       # noqa: E402
from nfz import arte, fundo, icone, preview        # noqa: E402
from nfz.colisao import TabelaColisao              # noqa: E402
from nfz.fatiador import Fatiador, ErroLimite      # noqa: E402
from nfz.objetos import Objetos, ErroObjetos       # noqa: E402
from nfz.terreno import Terreno, ler_mapa          # noqa: E402


def _escrever(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    modo = "wb" if isinstance(dados, (bytes, bytearray)) else "w"
    with open(caminho, modo, **({} if modo == "wb" else {"encoding": "utf-8", "newline": "\n"})) as f:
        f.write(dados)


def _json(caminho, obj):
    _escrever(caminho, json.dumps(obj, indent=4, ensure_ascii=False) + "\n")


def main():
    print("== Neon Factory Zone: build ==")
    layout_txt = os.path.join(C.PASTA_EDITOR, "layout_nfz.txt")
    objetos_txt = os.path.join(C.PASTA_EDITOR, "objetos_nfz.txt")

    # 1) Terreno ---------------------------------------------------------------
    ter = Terreno(ler_mapa(layout_txt))
    print("Mapa: %d x %d chunks (%d x %d pixels), %d loop(s)"
          % (ter.larg_chunks, ter.alt_chunks, ter.largura, ter.altura, len(ter.loops)))

    # 2) Arte + fatiamento -------------------------------------------------------
    img = arte.desenhar_terreno(ter)
    tabela = TabelaColisao()
    fat = Fatiador(ter, img, tabela)
    fat.processar()

    pasta_raw = os.path.join(C.PASTA_MOD, "rawdata")
    bins = {
        "nfz_tiles": fat.bin_tiles(),
        "nfz_blocos": fat.bin_blocos(),
        "nfz_chunks": fat.bin_chunks(),
        "nfz_colisao": fat.bin_colisao(),
        "nfz_layout": fat.bin_layout(),
        # Só as linhas de paleta 2 e 3 (cenário). A linha 0 é do personagem e a
        # linha 1 é dos objetos comuns (anéis, molas, explosões): essas duas vêm
        # do próprio jogo e não podem ser trocadas.
        "nfz_paleta": arte.paleta_bin([arte.PALETA_TERRENO, arte.PALETA_TERRENO_3]),
    }
    for chave, dados in bins.items():
        _escrever(os.path.join(pasta_raw, C.ARQUIVOS_RAWDATA[chave]), dados)
    _json(os.path.join(pasta_raw, "nfz.json"),
          {k: {"File": v} for k, v in C.ARQUIVOS_RAWDATA.items()})

    # 3) Objetos ----------------------------------------------------------------
    obj = Objetos(objetos_txt, ter)
    _escrever(os.path.join(C.PASTA_MOD, "scripts", "nfz_objetos_gerado.lemon"), obj.script_lemon())

    # 4) Fundo (sprites) ----------------------------------------------------------
    pasta_spr = os.path.join(C.PASTA_MOD, "sprites")
    os.makedirs(pasta_spr, exist_ok=True)
    sprites = {}
    for chave, func in fundo.CAMADAS:
        nome = chave + ".png"
        rgba = func(os.path.join(pasta_spr, nome))
        h, w = rgba.shape[:2]
        sprites[chave] = {"File": nome, "Rect": "0,0,%d,%d" % (w, h), "Center": "0,0"}

    # Imagens do menu Act Select (480x80): o loop e as plataformas
    ref_y = max(0, obj.inicio[1] - 0x60)       # igual a NFZ.FUNDO_REF_Y
    sprites.update(preview.gerar_act_select(fat, pasta_spr, [(1300, 500, 60), (2560, 250, 90)], ref_y))
    preview.gerar_quadros(fat, pasta_spr, ref_y, obj)
    _json(os.path.join(pasta_spr, "nfz_sprites.json"), sprites)

    icone.gerar(C.PASTA_MOD)

    # 5) Preview ---------------------------------------------------------------
    preview.gerar(fat, obj)

    # 6) Resumo -----------------------------------------------------------------
    n_tiles = len(fat.tiles)
    print("Tiles 8x8:      %4d / %d  (0x%03x)" % (n_tiles, C.MAX_TILES, n_tiles))
    print("Blocos 16x16:   %4d / %d" % (len(fat.blocos), C.MAX_BLOCOS))
    print("Chunks 128x128: %4d / %d" % (len(fat.chunks), C.MAX_CHUNKS))
    print("Layout:         %4d / %d bytes" % (len(bins["nfz_layout"]), C.MAX_LAYOUT_BYTES))
    print("Objetos: %d   Anéis: %d" % (len(obj.objs), len(obj.aneis)))
    print("Blocos com colisão aproximada (erro alto): %d" % fat.erros_colisao)
    flut = preview.objetos_flutuando(obj)
    for (com, x, y, vao) in flut:
        print("AVISO: '%s' em x=%d parece estar %d px acima do chão" % (com, x, vao))
    print("Objetos flutuando: %d" % len(flut))
    print("Imagens de conferência em: %s" % C.PASTA_PREVIEW)
    print("OK")


if __name__ == "__main__":
    try:
        main()
    except (ErroLimite, ErroObjetos, ValueError) as e:
        print("\nERRO: %s" % e)
        sys.exit(1)
