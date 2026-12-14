# -*- coding: utf-8 -*-
"""
Constantes compartilhadas pelo gerador da Neon Factory Zone.

Tudo aqui foi conferido no código-fonte oficial do S3AIR
(github.com/Eukaryot/sonic3air, pasta Oxygen/sonic3air/scripts):

- Layout: 0x1000 bytes em RAM 0xffff8000 (maingame.lemon, fn01c362)
- Chunks 128x128: RAM 0xffff0000, 0x80 bytes cada, máximo 256 (0x8000 bytes)
- Blocos 16x16: RAM 0xffff9000, 8 bytes cada (4 palavras de padrão do VDP)
- Colisão: índice por bloco, lido como u8[base + bloco*2] (collision.lemon,
  getTileAndAngle); caminho 2 = base + 1 (formato "intercalado" do S&K)
- Mapas de altura globais na ROM: 0x096000 ângulos, 0x096100 alturas,
  0x097100 larguras (são os mesmos para todas as zonas)
"""

import os

# ---------------------------------------------------------------------------
# Pastas
# ---------------------------------------------------------------------------
PASTA_FERRAMENTAS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA_PROJETO = os.path.dirname(PASTA_FERRAMENTAS)
PASTA_EDITOR = os.path.join(PASTA_PROJETO, "editor")
PASTA_MOD = os.path.join(PASTA_PROJETO, "NeonFactoryZone")
PASTA_CACHE = os.path.join(PASTA_FERRAMENTAS, "cache")
PASTA_PREVIEW = os.path.join(PASTA_PROJETO, "preview")

# ---------------------------------------------------------------------------
# Limites do motor
# ---------------------------------------------------------------------------
TAM_CHUNK = 128             # pixels
TAM_BLOCO = 16              # pixels
TAM_TILE = 8                # pixels
MAX_CHUNKS = 256            # 0x8000 / 0x80
MAX_BLOCOS = 0x300          # 0xffff9000 .. 0xffffa800
MAX_TILES = 0x380           # acima de ~0x391 ficam molas/espinhos/monitores na VRAM
MAX_LAYOUT_BYTES = 0x1000
MAX_LINHAS_LAYOUT = 32      # a tabela de ponteiros do layout tem 0x40 entradas (FG+BG)

# Bits de cada entrada de chunk (palavra de 16 bits)
CHUNK_FLIP_X = 0x0400
CHUNK_FLIP_Y = 0x0800
CHUNK_P1_TOPO = 0x1000      # caminho 1, sólido por cima
CHUNK_P1_LADOS = 0x2000     # caminho 1, sólido pelos lados e por baixo
CHUNK_P2_TOPO = 0x4000
CHUNK_P2_LADOS = 0x8000

# Bits da palavra de padrão do VDP (blocos 16x16)
PADRAO_PRIORIDADE = 0x8000
PADRAO_FLIP_Y = 0x1000
PADRAO_FLIP_X = 0x0800

# Linha de paleta usada pela arte do cenário (a linha 0 é dos objetos comuns)
LINHA_PALETA_TERRENO = 2

# ---------------------------------------------------------------------------
# Posições na memória usadas pelos scripts do mod (tem que bater com
# NeonFactoryZone/scripts/nfz_carregamento.lemon)
# ---------------------------------------------------------------------------
ENDERECO_TILES_TEMP = 0x880000      # memória extra do S3AIR (0x800000..0x8fffff)
ENDERECO_COLISAO = 0x890000

# Arquivos gerados de cada ato (chave do rawdata -> nome do arquivo).
# Os scripts montam a chave com stringformat("nfz%d_tiles", NFZ.ato()) etc.
NOMES_RAWDATA = ("tiles", "blocos", "chunks", "colisao", "layout", "paleta")


def arquivos_rawdata(ato):
    return {"nfz%d_%s" % (ato, n): "nfz%d_%s.bin" % (ato, n) for n in NOMES_RAWDATA}


# Pasta dos scripts gerados pelo build (incluída por main.lemon com "include gerado/?")
PASTA_SCRIPTS_GERADOS = os.path.join(PASTA_MOD, "scripts", "gerado")
