# -*- coding: utf-8 -*-
"""
Terreno: transforma o mapa de texto (editor/layout_nfzN.txt) em máscaras de
pixels da fase inteira.

Cada caractere do mapa é um pedaço de 128x128 pixels. A fase vira 4 máscaras:
  - p1:      sólido no caminho de colisão 1
  - p2:      sólido no caminho de colisão 2 (só difere do p1 nos loops)
  - so_topo: plataformas atravessáveis por baixo (sólidas só por cima)
  - material: que arte desenhar em cada pixel (veja MATERIAIS)

Legenda (alturas de borda indicadas para encaixar as peças):
  .  ar
  #  bloco sólido (superfície no topo do pedaço)
  /  rampa 45° subindo para a direita  (borda esq: base, borda dir: topo)
  \\  rampa 45° descendo para a direita (borda esq: topo, borda dir: base)
  (  rampa suave subindo, metade de baixo  (esq: base, dir: meio)
  )  rampa suave subindo, metade de cima   (esq: meio, dir: topo)
  [  rampa suave descendo, metade de cima  (esq: topo, dir: meio)
  ]  rampa suave descendo, metade de baixo (esq: meio, dir: base)
  _  chão baixo: superfície na metade do pedaço (y = 64)
  -  plataforma fina atravessável (16 px, no topo do pedaço)
  =  viga sólida fina (16 px, no topo do pedaço, sólida dos dois lados)
  O  canto superior esquerdo de um LOOP de 2x2 pedaços; as outras três
     casas do loop devem ser 'o'. O chão do loop é o topo da linha de baixo.
"""

import numpy as np

from . import config

T = config.TAM_CHUNK

# Materiais (usados pela arte)
MAT_AR = 0
MAT_METAL = 1       # chão/paredes de metal da fábrica
MAT_VIGA = 2        # vigas e plataformas finas (amarelas)

# Raio interno e espessura do tubo do loop (em pixels).
# O tubo tem que caber no quadrado de 2x2 pedaços (256 px): RAIO + ESPESSURA <= 128.
LOOP_RAIO = 104
LOOP_ESPESSURA = 24
# Quanto cada metade do loop passa do meio, para o personagem não "cair" no
# instante em que troca de caminho lá no alto.
LOOP_SOBREPOSICAO = 16


def _peca(ch):
    """Retorna (solido, so_topo, material) 128x128 para peças simples."""
    y, x = np.mgrid[0:T, 0:T]
    so_topo = False
    mat = MAT_METAL
    if ch == '.':
        s = np.zeros((T, T), bool)
    elif ch == '#':
        s = np.ones((T, T), bool)
    elif ch == '/':
        s = y >= (T - 1 - x)
    elif ch == '\\':
        s = y >= x
    elif ch == '(':
        s = y >= (T - 1 - x // 2)
    elif ch == ')':
        s = y >= (T // 2 - 1 - x // 2)
    elif ch == '[':
        s = y >= (x // 2)
    elif ch == ']':
        s = y >= (T // 2 + x // 2)
    elif ch == '_':
        s = y >= T // 2
    elif ch == '-':
        s = y < 16
        so_topo = True
        mat = MAT_VIGA
    elif ch == '=':
        s = y < 16
        mat = MAT_VIGA
    else:
        raise ValueError("caractere desconhecido no mapa: %r" % ch)
    return s, so_topo, mat


class Terreno:
    def __init__(self, linhas):
        self.linhas = linhas
        self.alt_chunks = len(linhas)
        self.larg_chunks = max(len(l) for l in linhas)
        self.linhas = [l.ljust(self.larg_chunks, '.') for l in linhas]
        H, W = self.alt_chunks * T, self.larg_chunks * T
        self.altura, self.largura = H, W
        self.p1 = np.zeros((H, W), bool)
        self.p2 = np.zeros((H, W), bool)
        self.so_topo = np.zeros((H, W), bool)
        self.material = np.zeros((H, W), np.uint8)
        self.loops = []         # (x, y) canto superior esquerdo em pixels
        self._montar()

    def _montar(self):
        for cy, linha in enumerate(self.linhas):
            for cx, ch in enumerate(linha):
                if ch in 'o':
                    continue
                if ch == 'O':
                    self._loop(cx, cy)
                    continue
                s, topo, mat = _peca(ch)
                ys, xs = slice(cy * T, cy * T + T), slice(cx * T, cx * T + T)
                self.p1[ys, xs] |= s
                self.p2[ys, xs] |= s
                if topo:
                    self.so_topo[ys, xs] |= s
                self.material[ys, xs][s] = mat

    def _loop(self, cx, cy):
        """
        Loop de 2x2 pedaços: só o TUBO (um anel de LOOP_ESPESSURA px), aberto por
        fora, como nos loops do S3K. A parte de baixo do anel encosta no chão,
        que é o topo da linha de baixo do mapa.

        Colisão: metade direita só no caminho 1 e metade esquerda só no caminho 2.
        Assim, vindo pela esquerda no caminho 1, o personagem atravessa a metade
        esquerda, sobe pela direita, troca para o caminho 2 lá em cima (path
        swapper) e desce pela esquerda. Na saída, outro swapper volta ao caminho 1.
        """
        for dx, dy in ((1, 0), (0, 1), (1, 1)):
            if cy + dy >= self.alt_chunks or self.linhas[cy + dy][cx + dx] != 'o':
                raise ValueError("loop em (%d,%d): as casas à direita/abaixo devem ser 'o'" % (cx, cy))
        if cy + 2 >= self.alt_chunks or self.linhas[cy + 2][cx] != '#' or self.linhas[cy + 2][cx + 1] != '#':
            raise ValueError("loop em (%d,%d): as duas casas embaixo do loop devem ser '#' (o chão)" % (cx, cy))
        L = 2 * T
        y, x = np.mgrid[0:L, 0:L]
        cxp, cyp = self.centro_loop_local()
        d2 = (x - cxp) ** 2 + (y - cyp) ** 2
        tubo = (d2 > LOOP_RAIO ** 2) & (d2 <= (LOOP_RAIO + LOOP_ESPESSURA) ** 2)
        direita = x >= L // 2 - LOOP_SOBREPOSICAO
        esquerda = x < L // 2 + LOOP_SOBREPOSICAO
        ys, xs = slice(cy * T, cy * T + L), slice(cx * T, cx * T + L)
        self.p1[ys, xs] |= tubo & direita
        self.p2[ys, xs] |= tubo & esquerda
        self.material[ys, xs][tubo] = MAT_METAL
        self.loops.append((cx * T, cy * T))

    @staticmethod
    def centro_loop_local():
        """Centro do círculo do loop, relativo ao canto superior esquerdo do 'O'."""
        L = 2 * T
        return L / 2 - 0.5, L - LOOP_RAIO - 0.5

    def objetos_automaticos(self):
        """
        Path swappers (objeto 0x02 da tabela 2) necessários para cada loop.
        Subtipo (ver objects/misc/pathswapper.lemon do S3AIR):
          bits 0-1 = meia-altura 0x20/0x40/0x80/0x100
          0x08 = ao cruzar da esquerda p/ direita -> caminho 2
          0x10 = ao cruzar da direita p/ esquerda -> caminho 2
        """
        objs = []
        for (lx, ly) in self.loops:
            L = 2 * T
            # Topo do loop: indo para a esquerda (por cima) -> caminho 2
            objs.append(("pathswap", lx + L // 2, ly + 0x40, 0x10 | 0x01))
            # Saída à direita: entrando de volta pela direita -> caminho 2
            objs.append(("pathswap", lx + L + 0x10, ly + L - 0x80, 0x10 | 0x02))
            # Entrada à esquerda: sempre caminho 1
            objs.append(("pathswap", lx - 0x10, ly + L - 0x80, 0x00 | 0x02))
        return objs

    def superficie(self, x, y_ref=None):
        """Altura do chão (primeiro pixel sólido) na coluna x, a partir de y_ref para baixo."""
        col = self.p1[:, x] | self.p2[:, x]
        y0 = 0 if y_ref is None else max(0, y_ref)
        # pula o sólido em que y_ref já está
        while y0 < self.altura and col[y0]:
            y0 += 1
        idx = np.nonzero(col[y0:])[0]
        return None if len(idx) == 0 else int(y0 + idx[0])


    def teto(self, x, y_ref):
        """Primeira linha de ar logo abaixo do teto, procurando para cima a partir de y_ref."""
        col = self.p1[:, x] | self.p2[:, x]
        y = min(self.altura - 1, y_ref)
        while y >= 0 and not col[y]:
            y -= 1
        return None if y < 0 else y + 1


def ler_mapa(caminho):
    """Lê o arquivo de layout. Linhas com '#' no começo + espaço são comentários."""
    linhas = []
    dentro = False
    with open(caminho, encoding="utf-8") as f:
        for bruta in f:
            l = bruta.rstrip("\n").rstrip("\r")
            if l.strip().lower() == "@mapa":
                dentro = True
                continue
            if l.strip().lower() == "@fim":
                dentro = False
                continue
            if not dentro:
                continue
            if l.startswith(";"):
                continue
            linhas.append(l.rstrip())
    while linhas and linhas[-1] == "":
        linhas.pop()
    if not linhas:
        raise ValueError("nenhuma linha entre @mapa e @fim em " + caminho)
    if len(linhas) > config.MAX_LINHAS_LAYOUT:
        raise ValueError("mapa com %d linhas; o máximo do motor é %d" % (len(linhas), config.MAX_LINHAS_LAYOUT))
    return linhas
