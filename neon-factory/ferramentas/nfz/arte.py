# -*- coding: utf-8 -*-
"""
Arte do cenário, desenhada por código no estilo Mega Drive:
- 1 linha de paleta de 16 cores (índice 0 = transparente)
- cada canal de cor com 8 níveis (0..7), como o VDP do Mega Drive
- pixels indexados, depois cortados em tiles 8x8 (ver fatiador.py)

Para mudar as cores, edite PALETA_TERRENO abaixo e rode o build de novo.
"""

import numpy as np

from .terreno import MAT_METAL, MAT_VIGA

# Valores RGB que o Mega Drive realmente mostra para cada nível 0..7
NIVEIS_MD = [0, 52, 87, 116, 144, 172, 206, 255]

# (R, G, B) com cada canal de 0 a 7
PALETA_TERRENO = [
    (0, 0, 0),   # 0  transparente (nunca desenhado)
    (0, 0, 1),   # 1  contorno / sombra (azul quase preto)
    (1, 1, 2),   # 2  aço escuro
    (2, 2, 3),   # 3  aço
    (3, 3, 4),   # 4  aço claro
    (5, 5, 6),   # 5  brilho
    (7, 7, 7),   # 6  branco
    (0, 6, 7),   # 7  neon ciano
    (0, 3, 5),   # 8  ciano escuro
    (7, 1, 6),   # 9  neon rosa
    (4, 0, 3),   # 10 rosa escuro
    (7, 6, 0),   # 11 amarelo de perigo
    (5, 3, 0),   # 12 laranja escuro
    (1, 0, 1),   # 13 roxo quase preto
    (2, 1, 3),   # 14 roxo aço
    (3, 2, 4),   # 15 roxo claro
]

# Linha de paleta 3: reservada para partes do cenário com outras cores
# (por enquanto igual à linha 2).
PALETA_TERRENO_3 = list(PALETA_TERRENO)


def cor_rgb(c):
    return tuple(NIVEIS_MD[v] for v in c)


def paleta_rgb():
    return [cor_rgb(c) for c in PALETA_TERRENO]


def palavra_md(c):
    """Cor no formato do Mega Drive: 0000 BBB0 GGG0 RRR0."""
    r, g, b = c
    return (b << 9) | (g << 5) | (r << 1)


def paleta_bin(linhas):
    """
    Gera os bytes das linhas de paleta 2 e 3 (32 cores, big-endian), que o script
    carrega em 0xfffffcc0 (paleta sem fade, linha 2 em diante).
    'linhas' é uma lista de listas de 16 cores (R,G,B 0..7).
    """
    out = bytearray()
    for linha in linhas:
        assert len(linha) == 16
        for c in linha:
            w = palavra_md(c)
            out += bytes([w >> 8, w & 0xff])
    return bytes(out)


def _distancia_ate_ar(solido, maximo=14):
    """Distância (Chebyshev) de cada pixel sólido até o ar mais próximo."""
    H, W = solido.shape
    dist = np.where(solido, maximo, 0).astype(np.int16)
    atual = ~solido
    for d in range(1, maximo):
        # dilata o ar em 1 pixel (8 vizinhos)
        p = np.pad(atual, 1, constant_values=False)
        viz = np.zeros_like(atual)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                viz |= p[1 + dy:1 + dy + H, 1 + dx:1 + dx + W]
        novos = viz & ~atual
        dist[novos & solido] = d
        atual = viz
    return dist


def desenhar_terreno(ter):
    """Retorna uma imagem indexada (array uint8 HxW) com a arte do terreno."""
    H, W = ter.altura, ter.largura
    solido = ter.p1 | ter.p2
    img = np.zeros((H, W), np.uint8)
    y, x = np.mgrid[0:H, 0:W]

    # --- Metal ---------------------------------------------------------------
    # O que está fora da fase conta como sólido (para não criar borda neon lá).
    pad = np.pad(solido, 16, constant_values=True)
    dist = _distancia_ate_ar(pad)[16:-16, 16:-16]
    metal = solido & (ter.material == MAT_METAL)

    # Miolo: painéis de 32x32 com rebites
    px, py = x % 32, y % 32
    miolo = np.where((py < 16) ^ (px < 16), 2, 3).astype(np.uint8)
    miolo[(py == 1) | (px == 1)] = 4
    miolo[(py == 0) | (px == 0)] = 1
    rebite = ((px == 4) | (px == 27)) & ((py == 4) | (py == 27))
    miolo[rebite] = 5
    # Faixa de luz neon rosa a cada 128 px de altura
    miolo[(y % 128 >= 60) & (y % 128 < 62)] = 10
    miolo[(y % 128 == 61)] = 9

    cor = miolo.copy()
    # Faixa de perigo (listras diagonais) perto da superfície
    listra = ((x + y) // 4) % 2 == 0
    faixa = (dist >= 5) & (dist <= 8)
    cor[faixa] = np.where(listra[faixa], 11, 13)
    cor[(dist == 4)] = 12
    cor[(dist == 3)] = 4
    cor[(dist == 2)] = 8
    cor[(dist == 1)] = 7
    img[metal] = cor[metal]

    # --- Vigas (plataformas) -------------------------------------------------
    viga = solido & (ter.material == MAT_VIGA)
    ly = y % 128
    cv = np.full((H, W), 13, np.uint8)
    cv[(ly == 0)] = 6
    cv[(ly == 1)] = 11
    cv[(ly >= 2) & (ly <= 3)] = 12
    diag = ((x - ly) % 16 == 0) | ((x + ly) % 16 == 0)
    cv[(ly >= 4) & (ly <= 11) & diag] = 11
    cv[(ly >= 4) & (ly <= 11) & ~diag & (x % 16 == 8)] = 14
    cv[(ly >= 12) & (ly <= 13)] = 12
    cv[(ly >= 14)] = 1
    img[viga] = cv[viga]
    return img
