# -*- coding: utf-8 -*-
"""
Imagens de conferência (pasta neon-factory/preview/):
  - fase.png:     a fase remontada a partir dos arquivos .bin gerados
                  (é o que o jogo vai desenhar), com objetos e anéis marcados
  - colisao.png:  a colisão que o jogo vai usar (verde = caminho 1,
                  laranja = caminho 2, branco = os dois) por cima da arte
  - grade.png:    a fase com a grade de chunks 128x128 e as coordenadas,
                  para ajudar a editar o layout_nfzN.txt e o objetos_nfzN.txt
  - objetos.png:  cada objeto com a caixa do desenho real (tamanhos dos mapas
                  oficiais) sobre a colisão: verde = apoiado no chão,
                  vermelho = flutuando (vão de 2 a 48 px até o chão)
"""

import os

import numpy as np
from PIL import Image, ImageDraw

from . import config as C
from .arte import paleta_rgb
from .objetos import CAIXAS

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

    # --- objetos.png ---------------------------------------------------------
    _objetos_png(rgb, col, objetos, os.path.join(pasta, "objetos.png"))


def tipo_caixa(const, sub):
    """Qual caixa de CAIXAS usar para um objeto da lista gerada."""
    return {
        "OBJECTTABLE2_01": "monitor",
        "OBJECTTABLE2_07": "mola_h" if (sub & 0x10) else "mola",
        "OBJECTTABLE2_08": "espinhos",
        "OBJECTTABLE2_34": "starpost",
        "NFZ.OBJ_BOTAO": "botao",
        "NFZ.OBJ_FAISCA": "faisca",
        "NFZ.OBJ_PAREDE": "parede",
        "NFZ.OBJ_PRENSINHA": "prensinha",
        "NFZ.OBJ_PRENSA_MESTRA": "prensa_mestra",
        "NFZ.OBJ_EGGMAN": "eggman",
    }.get(const)


def vao_ate_o_chao(ter, x, y_baixo):
    """Pixels entre a parte de baixo do desenho e o primeiro chão logo abaixo (None = nenhum)."""
    col = ter.p1[:, x] | ter.p2[:, x]
    y0 = max(0, y_baixo - 2)
    idx = np.nonzero(col[y0:])[0]
    if len(idx) == 0:
        return None
    return int(y0 + idx[0]) - y_baixo


def objetos_flutuando(objetos):
    """Lista de (comentário, x, y, vão) dos objetos que parecem estar no ar."""
    ruins = []
    for (x, y, const, sub, flags, com) in objetos.objs:
        tipo = tipo_caixa(const, sub)
        if tipo is None:
            continue
        vao = vao_ate_o_chao(objetos.ter, x, y + CAIXAS[tipo][3])
        if vao is not None and 2 <= vao <= 48:
            ruins.append((com, x, y, vao))
    return ruins


def _objetos_png(rgb, col, objetos, caminho):
    c = (rgb.astype(np.float32) * 0.45).astype(np.uint8)
    c[col != 0] = (110, 110, 130)
    im = Image.fromarray(c, "RGB")
    d = ImageDraw.Draw(im)
    for (x, y) in objetos.aneis:
        l, t, r, b = CAIXAS["anel"]
        d.ellipse([x + l, y + t, x + r - 1, y + b - 1], outline=(255, 220, 0))
    ruins = {(x, y) for (_, x, y, _) in objetos_flutuando(objetos)}
    for (x, y, const, sub, flags, com) in objetos.objs:
        if const == "NFZ.OBJ_ESTEIRA":
            # esteira: faixa da largura toda logo abaixo do topo do chão + seta do sentido
            meia = (sub & 0x0f) * 16
            d.rectangle([x - meia, y, x + meia - 1, y + 15], outline=(0, 230, 255))
            seta = -1 if flags & 1 else 1
            d.line([x - 20 * seta, y + 8, x + 20 * seta, y + 8], fill=(0, 230, 255), width=3)
            d.line([x + 20 * seta, y + 8, x + 12 * seta, y + 2], fill=(0, 230, 255), width=3)
            d.text((x - meia, y + 18), com, fill=(0, 230, 255))
            continue
        tipo = tipo_caixa(const, sub)
        if tipo is None:
            continue
        l, t, r, b = CAIXAS[tipo]
        cor = (255, 40, 40) if (x, y) in ruins else (40, 255, 80)
        if tipo == "prensinha":
            # alcance da descida (subtipo * 4 px)
            d.line([x, y, x, y + sub * 4 + b], fill=(255, 0, 200))
        d.rectangle([x + l, y + t, x + r - 1, y + b - 1], outline=cor)
        d.text((x + l, y + t - 11), com, fill=cor)
    im.save(caminho)


# ---------------------------------------------------------------------------
# Imagens do Act Select (480x80, 8 bits com paleta, como as originais em
# data/sprites/zone_preview/ do jogo)
# ---------------------------------------------------------------------------

def _quadro(rgb_fase, camadas, camx, camy, ref_y, larg=480, alt=224):
    """Monta um quadro como o jogo desenharia: fundo com parallax + cenário."""
    q = np.zeros((alt, larg, 3), np.uint8)
    params = [  # (chave, fator x, y base, divisor y) -- igual a NFZ.desenharFundo (nfz_tela.lemon)
        ("nfz_bg_ceu", 32, 0, 0),
        ("nfz_bg_cidade", 8, -62, 16),
        ("nfz_bg_fabrica", 4, -38, 8),
        ("nfz_bg_perto", 2, -54, 4),
    ]
    ddy = max(-0x300, min(0x300, camy - ref_y))
    for chave, fx, yb, dy in params:
        cam = camadas[chave]
        h, w = cam.shape[:2]
        py = yb - (int(ddy / dy) if dy else 0)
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


def gerar_act_select(fat, pasta_sprites, posicoes, ref_y, ato=1):
    """posicoes: lista de (camx, camy, y_recorte) para cada imagem.
    Gera nfz_preview_<ato>_a.bmp, nfz_preview_<ato>_b.bmp ..."""
    img, _ = fat.reconstruir()
    rgb = _rgb(img)
    camadas = {}
    for chave in ("nfz_bg_ceu", "nfz_bg_cidade", "nfz_bg_fabrica", "nfz_bg_perto"):
        camadas[chave] = np.array(Image.open(os.path.join(pasta_sprites, chave + ".png")).convert("RGBA"))
    entradas = {}
    for i, (camx, camy, yr) in enumerate(posicoes):
        camx = max(0, min(camx, rgb.shape[1] - 480))
        camy = max(0, min(camy, rgb.shape[0] - 224))
        q = _quadro(rgb, camadas, camx, camy, ref_y)[yr:yr + 80]
        nome = "nfz_preview_%d_%s" % (ato, "ab"[i])
        im = Image.fromarray(q, "RGB").quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE)
        im.save(os.path.join(pasta_sprites, nome + ".bmp"))
        entradas[nome] = {"File": nome + ".bmp"}
    return entradas


def gerar_quadros(fat, pasta_sprites, ref_y, objetos, pasta=C.PASTA_PREVIEW):
    """
    preview/quadros.png: 4 telas simuladas (480x224) seguindo o chão da fase,
    para conferir fundo + cenário como o jogo mostra.
    """
    img, _ = fat.reconstruir()
    rgb = _rgb(img)
    camadas = {}
    for chave in ("nfz_bg_ceu", "nfz_bg_cidade", "nfz_bg_fabrica", "nfz_bg_perto"):
        camadas[chave] = np.array(Image.open(os.path.join(pasta_sprites, chave + ".png")).convert("RGBA"))
    ter = objetos.ter
    xs = [objetos.inicio[0], ter.largura // 4, ter.largura // 2, ter.largura * 3 // 4]
    quadros = []
    for x in xs:
        chao = ter.superficie(min(x, ter.largura - 1)) or ter.altura
        camx = max(0, min(x - 160, rgb.shape[1] - 480))
        camy = max(0, min(chao - 0x13 - 0x60, rgb.shape[0] - 224))
        quadros.append(_quadro(rgb, camadas, camx, camy, ref_y))
    Image.fromarray(np.concatenate(quadros, axis=0), "RGB").save(os.path.join(pasta, "quadros.png"))
