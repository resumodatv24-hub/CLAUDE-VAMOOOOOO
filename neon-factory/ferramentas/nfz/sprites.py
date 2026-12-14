# -*- coding: utf-8 -*-
"""
Sprites dos objetos novos da Neon Factory (PNG com transparência), desenhados
por código no estilo Mega Drive: poucas cores por sprite, cada canal com os 8
níveis do VDP (0..7), contorno escuro e sombreado em faixas.

Os objetos usam estes sprites através do hook oficial
Standalone.onWriteToSpriteTable (veja NeonFactoryZone/scripts/nfz_obj_comum.lemon).

Cada sprite tem um "Center" (ponto de referência): é o ponto que fica na
posição do objeto na tela.

Para mudar o visual, edite as funções abaixo e rode o build de novo.
"""

import os

import numpy as np
from PIL import Image

from .arte import NIVEIS_MD


def md(r, g, b):
    return (NIVEIS_MD[r], NIVEIS_MD[g], NIVEIS_MD[b], 255)


TRANSP = (0, 0, 0, 0)
# Cores usadas pelos sprites (mesmos tons do cenário)
CONTORNO = md(0, 0, 1)
ACO_ESC = md(1, 1, 2)
ACO = md(2, 2, 3)
ACO_CLARO = md(4, 4, 5)
BRILHO = md(6, 6, 7)
BRANCO = md(7, 7, 7)
CIANO = md(0, 6, 7)
CIANO_ESC = md(0, 3, 5)
ROSA = md(7, 1, 6)
ROSA_ESC = md(4, 0, 3)
AMARELO = md(7, 6, 0)
LARANJA = md(5, 3, 0)
VERMELHO = md(7, 1, 1)
VERMELHO_ESC = md(4, 0, 0)
ROXO = md(2, 1, 3)
ROXO_CLARO = md(3, 2, 4)
BORRACHA = md(1, 0, 1)


class Tela:
    """Imagem RGBA pequena com funções de desenho simples."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[y, x] = c

    def ret(self, x0, y0, x1, y1, c):
        """Retângulo cheio, de (x0,y0) até (x1,y1) inclusive."""
        x0, x1 = max(0, x0), min(self.w - 1, x1)
        y0, y1 = max(0, y0), min(self.h - 1, y1)
        if x0 <= x1 and y0 <= y1:
            self.a[y0:y1 + 1, x0:x1 + 1] = c

    def circulo(self, cx, cy, r, c):
        y, x = np.mgrid[0:self.h, 0:self.w]
        m = (x - cx) ** 2 + (y - cy) ** 2 <= r * r
        self.a[m] = c

    def linha(self, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            self.px(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)

    def contornar(self, c=CONTORNO):
        """Põe contorno de 1 px em volta de tudo que não é transparente."""
        alfa = self.a[:, :, 3] > 0
        p = np.pad(alfa, 1)
        viz = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        borda = viz & ~alfa
        self.a[borda] = c

    def espelhar(self):
        t = Tela(self.w, self.h)
        t.a = self.a[:, ::-1].copy()
        return t

    def salvar(self, pasta, chave, centro, lista):
        Image.fromarray(self.a, "RGBA").save(os.path.join(pasta, chave + ".png"))
        lista[chave] = {"File": chave + ".png", "Rect": "0,0,%d,%d" % (self.w, self.h),
                        "Center": "%d,%d" % centro}


# ---------------------------------------------------------------------------
# Esteira (desenhada por cima do chão; o topo da esteira = topo do chão)
# ---------------------------------------------------------------------------

def esteira(quadro):
    """Pedaço de 32x16 da esteira; 4 quadros de animação (andam 2 px cada)."""
    t = Tela(32, 16)
    t.ret(0, 0, 31, 15, ACO_ESC)
    t.ret(0, 0, 31, 3, BORRACHA)                   # lona de borracha
    for x in range(32):                            # marcas da lona que andam
        if (x + quadro * 2) % 8 < 2:
            t.ret(x, 1, x, 2, ROXO_CLARO)
    t.ret(0, 4, 31, 4, CONTORNO)
    for i in range(2):                             # 2 roletes por pedaço
        cx = 8 + i * 16
        t.circulo(cx, 9, 4, ACO)
        t.circulo(cx, 9, 2, ACO_CLARO)
        # raio do rolete girando
        dx, dy = [(3, 0), (2, 2), (0, 3), (-2, 2)][quadro]
        t.linha(cx - dx, 9 - dy, cx + dx, 9 + dy, CONTORNO)
    t.ret(0, 14, 31, 15, CONTORNO)
    t.ret(0, 13, 31, 13, CIANO_ESC)                # filete neon embaixo
    return t


def esteira_ponta(quadro):
    """Ponta arredondada (16x16), lado esquerdo; o direito é espelhado."""
    t = Tela(16, 16)
    t.circulo(9, 8, 7, ACO_ESC)
    t.ret(9, 1, 15, 14, ACO_ESC)
    t.circulo(9, 8, 5, ACO)
    t.circulo(9, 8, 2, ACO_CLARO)
    dx, dy = [(4, 0), (3, 3), (0, 4), (-3, 3)][quadro]
    t.linha(9 - dx, 8 - dy, 9 + dx, 8 + dy, CONTORNO)
    t.ret(9, 0, 15, 3, BORRACHA)
    t.contornar()
    t.ret(0, 0, 15, 0, TRANSP)
    return t


def seta(cor, cor_esc):
    """Seta neon de 12x8 apontando para a direita (mostra o sentido da esteira)."""
    t = Tela(12, 8)
    for i in range(4):
        t.ret(i * 2, 3 - i, i * 2 + 1, 4 + i, cor)
    t.ret(0, 3, 9, 4, cor)
    t.contornar(cor_esc)
    return t


# ---------------------------------------------------------------------------
# Botão que inverte as esteiras
# ---------------------------------------------------------------------------

def botao(apertado):
    t = Tela(32, 16)
    t.ret(2, 11, 29, 15, ACO)                      # base
    t.ret(2, 11, 29, 11, ACO_CLARO)
    t.ret(0, 14, 31, 15, ACO_ESC)
    alt = 2 if apertado else 6
    topo = 11 - alt
    t.ret(7, topo, 24, 10, ROSA if not apertado else ROSA_ESC)
    t.ret(7, topo, 24, topo, BRILHO if not apertado else ROSA)
    # setinhas de "inverter" no botão
    t.px(12, topo + 2, BRANCO)
    t.px(11, topo + 3, BRANCO)
    t.px(19, topo + 2, BRANCO)
    t.px(20, topo + 3, BRANCO)
    t.contornar()
    return t


# ---------------------------------------------------------------------------
# Badnik "Faísca": tomada-robô que anda e solta um arco elétrico
# ---------------------------------------------------------------------------

def faisca(quadro):
    """32x32; quadro 0/1 = andando, 2 = carregando o choque."""
    t = Tela(32, 32)
    carregando = quadro == 2
    # pinos da tomada (antenas)
    for x in (11, 19):
        t.ret(x, 2, x + 1, 7, AMARELO if not carregando else BRANCO)
        t.ret(x, 2, x + 1, 2, BRILHO)
    # corpo (caixa arredondada)
    t.ret(5, 7, 26, 24, ROXO)
    t.ret(6, 6, 25, 6, ROXO)
    t.ret(5, 7, 26, 9, ROXO_CLARO)
    t.ret(5, 22, 26, 24, ACO_ESC)
    # rosto de tomada: dois "furos" que brilham
    olho = CIANO if not carregando else BRANCO
    t.ret(10, 12, 12, 17, olho)
    t.ret(19, 12, 21, 17, olho)
    t.ret(14, 19, 17, 20, CONTORNO)                # "furo" de terra (boca)
    # pernas / rodinhas
    passo = 1 if quadro == 1 else 0
    for i, x in enumerate((8, 21)):
        dy = passo if i == 0 else 1 - passo
        t.ret(x, 25, x + 3, 28 - dy, ACO)
        t.ret(x - 1, 29 - dy, x + 4, 30 - dy, ACO_ESC)
    t.contornar()
    return t


def faisca_raio(quadro):
    """48x48: arco elétrico em volta do Faísca."""
    t = Tela(48, 48)
    rnd = np.random.RandomState(5 + quadro)
    pontos = []
    for i in range(14):
        ang = 2 * np.pi * i / 14 + quadro * 0.2
        r = 18 + rnd.randint(-3, 4)
        pontos.append((int(24 + r * np.cos(ang)), int(24 + r * np.sin(ang))))
    for i in range(len(pontos)):
        x0, y0 = pontos[i]
        x1, y1 = pontos[(i + 1) % len(pontos)]
        t.linha(x0, y0, x1, y1, CIANO)
        t.linha(x0 + 1, y0, x1 + 1, y1, BRANCO if i % 2 else CIANO_ESC)
    # faíscas soltas
    for _ in range(6):
        x, y = rnd.randint(4, 44), rnd.randint(4, 44)
        if (x - 24) ** 2 + (y - 24) ** 2 > 18 ** 2:
            t.px(x, y, BRANCO)
    return t


# ---------------------------------------------------------------------------
# Badnik "Prensinha": pistão no teto que desce quando alguém passa embaixo
# ---------------------------------------------------------------------------

def prensinha_cabeca(bravo):
    t = Tela(32, 20)
    t.ret(1, 0, 30, 13, ACO)
    t.ret(1, 0, 30, 2, ACO_CLARO)
    t.ret(1, 11, 30, 13, ACO_ESC)
    # olhos
    olho = VERMELHO if bravo else ROSA
    t.ret(8, 5, 12, 8, olho)
    t.ret(19, 5, 23, 8, olho)
    t.px(8, 5, BRANCO)
    t.px(19, 5, BRANCO)
    # faixa de perigo embaixo
    for x in range(0, 32):
        c = AMARELO if ((x // 3) % 2 == 0) else CONTORNO
        t.ret(x, 14, x, 18, c)
    t.ret(0, 19, 31, 19, ACO_ESC)
    t.contornar()
    return t


def prensinha_haste():
    t = Tela(8, 8)
    t.ret(1, 0, 6, 7, ACO_CLARO)
    t.ret(1, 0, 2, 7, BRILHO)
    t.ret(5, 0, 6, 7, ACO)
    t.ret(0, 0, 0, 7, CONTORNO)
    t.ret(7, 0, 7, 7, CONTORNO)
    return t


def prensinha_base():
    t = Tela(24, 8)
    t.ret(0, 0, 23, 6, ACO_ESC)
    t.ret(0, 5, 23, 6, ACO)
    t.px(3, 2, ACO_CLARO)
    t.px(20, 2, ACO_CLARO)
    t.ret(0, 7, 23, 7, CONTORNO)
    return t


# ---------------------------------------------------------------------------
# Parede quebrável (só Knuckles ou forma Super quebram)
# ---------------------------------------------------------------------------

def parede():
    """32x128: ocupa a altura inteira de um corredor de 1 chunk."""
    t = Tela(32, 128)
    t.ret(0, 0, 31, 127, ACO)
    for y in range(0, 128, 16):
        t.ret(0, y, 31, y, ACO_CLARO)
        t.ret(0, y + 15, 31, y + 15, ACO_ESC)
        for x in (3, 28):
            t.px(x, y + 3, BRILHO)
            t.px(x, y + 12, BRILHO)
    # rachaduras
    for (x0, y0, x1, y1) in ((6, 30, 14, 42), (14, 42, 10, 54), (14, 42, 24, 50),
                             (24, 50, 20, 64), (20, 64, 27, 74), (8, 80, 16, 96), (16, 96, 12, 110)):
        t.linha(x0, y0, x1, y1, CONTORNO)
    # aviso neon "X" de punho (só o Knuckles quebra)
    t.linha(10, 58, 21, 69, ROSA)
    t.linha(21, 58, 10, 69, ROSA)
    t.ret(0, 0, 0, 127, CONTORNO)
    t.ret(31, 0, 31, 127, CONTORNO)
    return t


PAPELAO = md(5, 3, 1)
PAPELAO_CLARO = md(6, 4, 2)
PAPELAO_ESC = md(3, 2, 0)


def destroco(quadro):
    """0 e 1: pedaços de metal (parede). 2 e 3: pedaços de papelão (caixa)."""
    t = Tela(16, 16)
    papelao = quadro >= 2
    quadro &= 1
    if quadro == 0:
        pts = [(2, 4), (12, 1), (14, 10), (5, 14)]
    else:
        pts = [(1, 2), (10, 3), (13, 13), (3, 11)]
    y, x = np.mgrid[0:16, 0:16]
    m = np.ones((16, 16), bool)
    for i in range(4):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % 4]
        m &= (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) >= 0
    t.a[m] = PAPELAO if papelao else ACO
    t.a[m & (y < 6)] = PAPELAO_CLARO if papelao else ACO_CLARO
    t.contornar()
    return t


# ---------------------------------------------------------------------------
# Cena "Empacotado!" (fim do Ato 1)
# ---------------------------------------------------------------------------

def alcapao(aberto):
    """Fechado: 128x16 (topo = chão). Aberto: as duas folhas penduradas, 128x64."""
    if not aberto:
        t = Tela(128, 16)
        t.ret(0, 0, 127, 15, ACO)
        t.ret(0, 0, 127, 2, ACO_CLARO)
        for x in range(0, 128):
            if ((x + 2) // 6) % 2 == 0:
                t.ret(x, 5, x, 10, AMARELO)
        t.ret(0, 4, 127, 4, CONTORNO)
        t.ret(0, 11, 127, 11, CONTORNO)
        t.ret(63, 0, 64, 15, CONTORNO)             # emenda das duas folhas
        t.ret(0, 14, 127, 15, ACO_ESC)
        return t
    t = Tela(128, 64)
    for x0 in (0, 120):
        t.ret(x0, 0, x0 + 7, 61, ACO)
        t.ret(x0, 0, x0 + 1, 61, ACO_CLARO)
        for y in range(4, 58):
            if ((y + 2) // 6) % 2 == 0:
                t.ret(x0 + 3, y, x0 + 5, y, AMARELO)
    t.contornar()
    return t


def caixa(fechada):
    """40x40, referência no centro (o personagem fica no meio da caixa)."""
    t = Tela(40, 48)
    t.ret(2, 14, 37, 45, PAPELAO)
    t.ret(2, 14, 37, 16, PAPELAO_CLARO)
    t.ret(30, 14, 37, 45, PAPELAO_ESC)
    if fechada:
        t.ret(2, 8, 37, 14, PAPELAO_CLARO)          # tampa
        t.ret(17, 8, 22, 45, ROXO_CLARO)            # fita
        # carimbo neon "frágil": seta para cima e um raio
        t.ret(6, 24, 13, 25, ROSA)
        t.linha(9, 20, 9, 33, ROSA)
        t.linha(9, 20, 6, 23, ROSA)
        t.linha(9, 20, 12, 23, ROSA)
        t.linha(28, 22, 25, 30, CIANO)
        t.linha(25, 30, 30, 30, CIANO)
        t.linha(30, 30, 27, 38, CIANO)
    else:
        # abas abertas para os lados
        t.linha(2, 14, -4, 4, PAPELAO_CLARO)
        for d in range(4):
            t.linha(2 + d, 14, -4 + d, 4, PAPELAO_CLARO)
            t.linha(37 - d, 14, 43 - d, 4, PAPELAO)
        t.ret(5, 15, 34, 18, PAPELAO_ESC)           # fundo escuro aparecendo
    t.contornar()
    return t


def canhao(quadro):
    """64x96, referência no meio de baixo (fica no chão). Cano para cima.
    quadro 1 = brilhando (carregando / atirando)."""
    t = Tela(64, 96)
    luz = (ROSA, BRANCO) if quadro == 1 else (ROSA_ESC, ROSA)
    # base
    t.ret(4, 78, 59, 95, ACO_ESC)
    t.ret(4, 78, 59, 80, ACO)
    for x in range(8, 56, 8):
        t.ret(x, 84, x + 3, 88, AMARELO)
    # cano
    t.ret(14, 6, 49, 77, ACO)
    t.ret(14, 6, 21, 77, ACO_CLARO)
    t.ret(42, 6, 49, 77, ACO_ESC)
    t.ret(10, 0, 53, 9, ACO_CLARO)                 # boca
    t.ret(18, 2, 45, 7, CONTORNO)
    # anéis neon no cano
    for y in (20, 40, 60):
        t.ret(12, y, 51, y + 3, luz[0])
        t.ret(12, y + 1, 51, y + 1, luz[1])
    t.contornar()
    return t


def fogo_canhao():
    """Clarão da boca do canhão: 48x40, referência no meio de baixo."""
    t = Tela(48, 40)
    y, x = np.mgrid[0:40, 0:48]
    d = ((x - 23.5) / 22) ** 2 + ((y - 39) / 38) ** 2
    t.a[d < 1.0] = ROSA
    t.a[d < 0.55] = AMARELO
    t.a[d < 0.2] = BRANCO
    return t


# ---------------------------------------------------------------------------
# Mini Boss "Prensa-Mestra"
# ---------------------------------------------------------------------------

def prensa(estado):
    """96x56. estado: 0 normal, 1 alerta (vai bater), 2 piscando (levou dano)."""
    t = Tela(96, 56)
    if estado == 2:
        cor_corpo, cor_claro, cor_esc = BRANCO, BRANCO, BRILHO
    else:
        cor_corpo, cor_claro, cor_esc = ACO, ACO_CLARO, ACO_ESC
    # topo com encaixe do pistão
    t.ret(30, 0, 65, 7, cor_esc)
    t.ret(30, 0, 65, 1, cor_claro)
    # corpo
    t.ret(4, 8, 91, 41, cor_corpo)
    t.ret(4, 8, 91, 11, cor_claro)
    t.ret(4, 38, 91, 41, cor_esc)
    if estado != 2:
        # painel do rosto
        t.ret(22, 15, 73, 34, ROXO)
        t.ret(22, 15, 73, 16, ROXO_CLARO)
        olho = VERMELHO if estado == 1 else CIANO
        brilho = BRANCO
        for x in (30, 56):
            t.ret(x, 20, x + 9, 27, olho)
            t.ret(x, 20, x + 2, 21, brilho)
        if estado == 1:
            # sobrancelhas bravas
            t.linha(28, 17, 39, 20, CONTORNO)
            t.linha(67, 17, 56, 20, CONTORNO)
        t.ret(40, 30, 55, 31, CONTORNO)            # boca
        # rebites
        for x in (8, 87):
            for y in (14, 34):
                t.px(x, y, BRILHO)
        # luzes neon laterais
        t.ret(8, 20, 11, 30, ROSA if estado == 0 else VERMELHO)
        t.ret(84, 20, 87, 30, ROSA if estado == 0 else VERMELHO)
    # base da prensa com faixa de perigo
    for x in range(0, 96):
        if estado == 2:
            c = BRANCO
        else:
            c = AMARELO if ((x + 2) // 4) % 2 == 0 else CONTORNO
        t.ret(x, 43, x, 52, c)
    t.ret(0, 42, 95, 42, CONTORNO)
    t.ret(0, 53, 95, 54, ACO_ESC if estado != 2 else BRILHO)
    t.contornar()
    return t


def prensa_haste():
    t = Tela(24, 16)
    t.ret(2, 0, 21, 15, ACO_CLARO)
    t.ret(2, 0, 6, 15, BRILHO)
    t.ret(16, 0, 21, 15, ACO)
    t.ret(2, 14, 21, 15, ACO_ESC)
    t.ret(0, 0, 1, 15, CONTORNO)
    t.ret(22, 0, 23, 15, CONTORNO)
    return t


# ---------------------------------------------------------------------------
# Boss "Eggman Neon Crusher": garra magnética (a nave e o Eggman são os oficiais)
# ---------------------------------------------------------------------------

def garra(estado):
    """48x40; o ponto de referência é o topo do meio (onde o cabo prende).
    estado: 0 aberta, 1 ímã ligado (brilha), 2 fechada (descendo para pegar)."""
    t = Tela(48, 40)
    # cabeçote do ímã
    t.ret(14, 0, 33, 5, ACO_ESC)
    t.ret(10, 6, 37, 17, ACO)
    t.ret(10, 6, 37, 8, ACO_CLARO)
    t.ret(10, 16, 37, 17, ACO_ESC)
    # bobina neon do ímã (acende quando ligado)
    bob = (ROSA, BRANCO) if estado == 1 else (CIANO_ESC, CIANO)
    for i, x in enumerate(range(13, 35, 4)):
        t.ret(x, 10, x + 1, 14, bob[i % 2])
    # dedos da garra
    if estado == 2:
        dedos = [((14, 18), (16, 30), (21, 37)), ((33, 18), (31, 30), (26, 37))]
    else:
        dedos = [((14, 18), (6, 28), (9, 37)), ((33, 18), (41, 28), (38, 37))]
    for a, b, c in dedos:
        for d in range(-1, 2):
            t.linha(a[0] + d, a[1], b[0] + d, b[1], ACO_CLARO)
            t.linha(b[0] + d, b[1], c[0] + d, c[1], ACO)
        t.ret(c[0] - 1, c[1] - 1, c[0] + 1, c[1] + 1, AMARELO)
    # dedo do meio fixo
    t.ret(22, 18, 25, 30, ACO)
    t.ret(22, 18, 23, 30, ACO_CLARO)
    t.ret(22, 31, 25, 33, AMARELO)
    t.contornar()
    return t


def cabo():
    t = Tela(6, 8)
    t.ret(1, 0, 4, 7, ACO_ESC)
    t.ret(2, 0, 3, 7, ACO_CLARO)
    t.ret(1, 3, 4, 4, CONTORNO)
    return t


def onda_ima(quadro):
    """Ondas do ímã (arcos rosa) embaixo da garra: 64x24, referência no topo do meio."""
    t = Tela(64, 24)
    y, x = np.mgrid[0:24, 0:64]
    d = np.sqrt((x - 31.5) ** 2 + (y * 1.6) ** 2)
    for r in (10, 22, 34):
        rr = r + quadro * 6
        anel = (np.abs(d - rr) < 1.5) & (y > 1)
        t.a[anel] = ROSA if r != 22 else CIANO
    return t


def raio_neon(quadro):
    """Bola de energia neon que a garra atira: 16x16, referência no centro."""
    t = Tela(16, 16)
    t.circulo(7.5, 7.5, 6.5, ROSA)
    t.circulo(7.5, 7.5, 4.5, BRANCO if quadro == 0 else CIANO)
    t.circulo(7.5, 7.5, 2, BRANCO)
    if quadro == 1:
        for (x0, y0, x1, y1) in ((0, 7, 3, 7), (12, 8, 15, 8), (7, 0, 7, 3), (8, 12, 8, 15)):
            t.linha(x0, y0, x1, y1, BRANCO)
    return t


# ---------------------------------------------------------------------------
# Nome da fase no title card (no lugar de "HIDDEN PALACE")
# ---------------------------------------------------------------------------

# Letras 5x7 (só as que o nome usa); '#' = pixel aceso
FONTE = {
    "N": ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"],
    "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "F": ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
    "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    "R": ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
}


def titulo(texto="NEON FACTORY"):
    """Letras grossas como as do title card do S3K: 16 px por letra, 8 px no
    espaço, 24 px de altura. Branco em cima, ciano embaixo, contorno preto."""
    largura = sum(8 if c == " " else 16 for c in texto)
    t = Tela(largura, 24)
    x = 0
    for c in texto:
        if c == " ":
            x += 8
            continue
        for ly, linha in enumerate(FONTE[c]):
            for lx, ch in enumerate(linha):
                if ch == "#":
                    cor = BRANCO if ly < 3 else (BRILHO if ly < 4 else CIANO)
                    t.ret(x + 1 + lx * 3, 1 + ly * 3, x + 3 + lx * 3, 3 + ly * 3, cor)
        x += 16
    t.contornar()
    # sombra de 1 px para baixo/direita, como no jogo
    sombra = (t.a[:, :, 3] > 0)
    s2 = np.zeros_like(sombra)
    s2[1:, 1:] = sombra[:-1, :-1]
    t.a[s2 & ~sombra] = CONTORNO
    return t


# ---------------------------------------------------------------------------

def gerar(pasta):
    """Salva todos os PNGs em 'pasta' e devolve as entradas do nfz_sprites.json."""
    os.makedirs(pasta, exist_ok=True)
    s = {}
    for q in range(4):
        esteira(q).salvar(pasta, "nfz_esteira_%d" % q, (0, 0), s)
        esteira_ponta(q).salvar(pasta, "nfz_esteira_ponta_%d" % q, (16, 0), s)
    seta(CIANO, CIANO_ESC).salvar(pasta, "nfz_seta_ciano", (6, 4), s)
    seta(ROSA, ROSA_ESC).salvar(pasta, "nfz_seta_rosa", (6, 4), s)
    botao(False).salvar(pasta, "nfz_botao_0", (16, 8), s)
    botao(True).salvar(pasta, "nfz_botao_1", (16, 8), s)
    for q in range(3):
        faisca(q).salvar(pasta, "nfz_faisca_%d" % q, (16, 16), s)
    for q in range(2):
        faisca_raio(q).salvar(pasta, "nfz_faisca_raio_%d" % q, (24, 24), s)
    prensinha_cabeca(False).salvar(pasta, "nfz_prensinha_0", (16, 10), s)
    prensinha_cabeca(True).salvar(pasta, "nfz_prensinha_1", (16, 10), s)
    prensinha_haste().salvar(pasta, "nfz_prensinha_haste", (4, 0), s)
    prensinha_base().salvar(pasta, "nfz_prensinha_base", (12, 0), s)
    parede().salvar(pasta, "nfz_parede", (16, 64), s)
    for q in range(4):
        destroco(q).salvar(pasta, "nfz_destroco_%d" % q, (8, 8), s)
    alcapao(False).salvar(pasta, "nfz_alcapao_0", (64, 0), s)
    alcapao(True).salvar(pasta, "nfz_alcapao_1", (64, 0), s)
    caixa(False).salvar(pasta, "nfz_caixa_0", (20, 28), s)
    caixa(True).salvar(pasta, "nfz_caixa_1", (20, 28), s)
    canhao(0).salvar(pasta, "nfz_canhao_0", (32, 96), s)
    canhao(1).salvar(pasta, "nfz_canhao_1", (32, 96), s)
    fogo_canhao().salvar(pasta, "nfz_canhao_fogo", (24, 40), s)
    for e in range(3):
        prensa(e).salvar(pasta, "nfz_prensa_%d" % e, (48, 28), s)
    prensa_haste().salvar(pasta, "nfz_prensa_haste", (12, 0), s)
    for e in range(3):
        garra(e).salvar(pasta, "nfz_garra_%d" % e, (24, 20), s)
    cabo().salvar(pasta, "nfz_cabo", (3, 0), s)
    for q in range(2):
        onda_ima(q).salvar(pasta, "nfz_ima_%d" % q, (32, 0), s)
        raio_neon(q).salvar(pasta, "nfz_raio_neon_%d" % q, (8, 8), s)
    # Referência 56 px para a direita da borda esquerda: o "HIDDEN PALACE"
    # original começa 0x38 px à esquerda da posição do objeto
    # (skdisasm, General/Sprites/Title Card/Map - Title Card.asm, Map_TitleCard_HPZ)
    titulo().salvar(pasta, "nfz_titulo", (56, 0), s)
    return s
