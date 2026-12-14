#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Build da Neon Factory Zone.

Lê os arquivos editáveis da pasta editor/ e gera tudo que o mod precisa:

Para cada ato N (1, 2, ...):
  editor/layout_nfzN.txt   ->  NeonFactoryZone/rawdata/nfzN_*.bin  (tiles, blocos,
                               chunks, colisão, layout, paleta) + rawdata/nfz.json
  editor/objetos_nfzN.txt  ->  NeonFactoryZone/scripts/gerado/nfz_objetos_atoN.lemon
                           ->  neon-factory/preview/atoN/*.png  (imagens para conferir)
E uma vez só:
  (código)                 ->  NeonFactoryZone/sprites/*.png + nfz_sprites.json
                               (fundo com parallax, esteiras, badniks, chefes)
                           ->  NeonFactoryZone/scripts/gerado/nfz_atos_gerado.lemon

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
from nfz import sprites as objsprites              # noqa: E402
from nfz.colisao import TabelaColisao              # noqa: E402
from nfz.fatiador import Fatiador, ErroLimite      # noqa: E402
from nfz.objetos import Objetos, ErroObjetos, script_atos   # noqa: E402
from nfz.terreno import Terreno, ler_mapa          # noqa: E402


def _escrever(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    modo = "wb" if isinstance(dados, (bytes, bytearray)) else "w"
    with open(caminho, modo, **({} if modo == "wb" else {"encoding": "utf-8", "newline": "\n"})) as f:
        f.write(dados)


def _json(caminho, obj):
    _escrever(caminho, json.dumps(obj, indent=4, ensure_ascii=False) + "\n")


def atos_existentes():
    """Números dos atos que têm editor/layout_nfzN.txt (ex.: [1, 2])."""
    atos = []
    for n in range(1, 10):
        if os.path.exists(os.path.join(C.PASTA_EDITOR, "layout_nfz%d.txt" % n)):
            atos.append(n)
    if not atos:
        raise ValueError("nenhum editor/layout_nfz1.txt encontrado")
    return atos


def construir_ato(ato, pasta_raw, rawdata_json):
    """Gera os .bin e o script de objetos de um ato. Devolve (fat, obj, bins)."""
    print("-- Ato %d --" % ato)
    layout_txt = os.path.join(C.PASTA_EDITOR, "layout_nfz%d.txt" % ato)
    objetos_nome = "objetos_nfz%d.txt" % ato
    objetos_txt = os.path.join(C.PASTA_EDITOR, objetos_nome)

    # 1) Terreno
    ter = Terreno(ler_mapa(layout_txt))
    print("Mapa: %d x %d chunks (%d x %d pixels), %d loop(s)"
          % (ter.larg_chunks, ter.alt_chunks, ter.largura, ter.altura, len(ter.loops)))

    # 2) Arte + fatiamento
    img = arte.desenhar_terreno(ter)
    fat = Fatiador(ter, img, TabelaColisao())
    fat.processar()
    arquivos = C.arquivos_rawdata(ato)
    k = lambda nome: "nfz%d_%s" % (ato, nome)
    bins = {
        k("tiles"): fat.bin_tiles(),
        k("blocos"): fat.bin_blocos(),
        k("chunks"): fat.bin_chunks(),
        k("colisao"): fat.bin_colisao(),
        k("layout"): fat.bin_layout(),
        # Só as linhas de paleta 2 e 3 (cenário). A linha 0 é do personagem e a
        # linha 1 é dos objetos comuns (anéis, molas, explosões): essas duas vêm
        # do próprio jogo e não podem ser trocadas.
        k("paleta"): arte.paleta_bin([arte.PALETA_TERRENO, arte.PALETA_TERRENO_3]),
    }
    for chave, dados in bins.items():
        _escrever(os.path.join(pasta_raw, arquivos[chave]), dados)
        rawdata_json[chave] = {"File": arquivos[chave]}

    # 3) Objetos
    obj = Objetos(objetos_txt, ter)
    _escrever(os.path.join(C.PASTA_SCRIPTS_GERADOS, "nfz_objetos_ato%d.lemon" % ato),
              obj.script_lemon(ato, objetos_nome))

    # 4) Prévias do ato
    preview.gerar(fat, obj, os.path.join(C.PASTA_PREVIEW, "ato%d" % ato))

    # 5) Resumo
    n_tiles = len(fat.tiles)
    print("Tiles 8x8:      %4d / %d  (0x%03x)" % (n_tiles, C.MAX_TILES, n_tiles))
    print("Blocos 16x16:   %4d / %d" % (len(fat.blocos), C.MAX_BLOCOS))
    print("Chunks 128x128: %4d / %d" % (len(fat.chunks), C.MAX_CHUNKS))
    print("Layout:         %4d / %d bytes" % (len(bins[k("layout")]), C.MAX_LAYOUT_BYTES))
    print("Objetos: %d   Anéis: %d" % (len(obj.objs), len(obj.aneis)))
    print("Blocos com colisão aproximada (erro alto): %d" % fat.erros_colisao)
    flut = preview.objetos_flutuando(obj)
    for (com, x, y, vao) in flut:
        print("AVISO: '%s' em x=%d parece estar %d px acima do chão" % (com, x, vao))
    print("Objetos flutuando: %d" % len(flut))
    return fat, obj, bins


def main():
    print("== Neon Factory Zone: build ==")
    atos = atos_existentes()
    pasta_raw = os.path.join(C.PASTA_MOD, "rawdata")
    pasta_spr = os.path.join(C.PASTA_MOD, "sprites")
    os.makedirs(pasta_spr, exist_ok=True)
    os.makedirs(C.PASTA_SCRIPTS_GERADOS, exist_ok=True)

    # Apaga os .bin e scripts gerados antigos (de atos que não existem mais)
    for pasta, ext in ((pasta_raw, ".bin"), (C.PASTA_SCRIPTS_GERADOS, ".lemon")):
        for nome in os.listdir(pasta):
            if nome.endswith(ext):
                os.remove(os.path.join(pasta, nome))

    rawdata_json = {}
    resultados = {}
    for ato in atos:
        resultados[ato] = construir_ato(ato, pasta_raw, rawdata_json)
    _json(os.path.join(pasta_raw, "nfz.json"), rawdata_json)
    _escrever(os.path.join(C.PASTA_SCRIPTS_GERADOS, "nfz_atos_gerado.lemon"), script_atos(atos))

    # Sprites: fundo com parallax + objetos novos ---------------------------------
    sprites = {}
    for chave, func in fundo.CAMADAS:
        nome = chave + ".png"
        rgba = func(os.path.join(pasta_spr, nome))
        h, w = rgba.shape[:2]
        sprites[chave] = {"File": nome, "Rect": "0,0,%d,%d" % (w, h), "Center": "0,0"}
    sprites.update(objsprites.gerar(pasta_spr))

    # Imagens do menu Act Select (480x80) de cada ato: (câmera x, câmera y, recorte y)
    POSICOES_ACT_SELECT = {
        1: [(1400, 690, 60), (3000, 560, 80)],      # loop 1 e a área das esteiras
        2: [(1100, 1080, 60), (5500, 700, 70)],     # loop e as esteiras do andar de cima
    }
    for ato in atos:
        fat, obj, _ = resultados[ato]
        ref_y = max(0, obj.inicio[1] - 0x60)        # igual a NFZ.fundoRefY()
        sprites.update(preview.gerar_act_select(fat, pasta_spr, POSICOES_ACT_SELECT[ato], ref_y, ato))
    for ato in atos:
        fat, obj, _ = resultados[ato]
        preview.gerar_quadros(fat, pasta_spr, max(0, obj.inicio[1] - 0x60), obj,
                              os.path.join(C.PASTA_PREVIEW, "ato%d" % ato))
    _json(os.path.join(pasta_spr, "nfz_sprites.json"), sprites)

    icone.gerar(C.PASTA_MOD)
    print("Imagens de conferência em: %s" % C.PASTA_PREVIEW)
    print("OK")


if __name__ == "__main__":
    try:
        main()
    except (ErroLimite, ErroObjetos, ValueError) as e:
        print("\nERRO: %s" % e)
        sys.exit(1)
