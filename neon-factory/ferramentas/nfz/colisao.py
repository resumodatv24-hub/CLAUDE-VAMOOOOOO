# -*- coding: utf-8 -*-
"""
Colisão: escolhe, para cada bloco 16x16, qual dos 256 formatos de colisão
GLOBAIS do Sonic 3 & Knuckles melhor representa o desenho do bloco.

O jogo não deixa criar formatos novos (os mapas de altura ficam em endereço fixo
da ROM e são compartilhados por todas as zonas). Então fazemos o caminho inverso:
o terreno é desenhado como uma máscara de pixels sólidos, e para cada bloco
procuramos o formato (com espelhamento horizontal/vertical) mais parecido.

Os mapas de altura são baixados uma vez do disassembly público
github.com/sonicretro/skdisasm (Levels/Misc/*.bin) e ficam em cache.
Eles NÃO vão dentro do mod: o jogo já os tem na ROM do jogador.
"""

import os
import urllib.request

import numpy as np

from . import config

URL_BASE = "https://raw.githubusercontent.com/sonicretro/skdisasm/master/Levels/Misc/"
ARQUIVOS = {
    "angulos": "angles.bin",                       # ROM 0x096000
    "alturas": "Height Maps.bin",                  # ROM 0x096100
    "larguras": "Height Maps Rotated.bin",         # ROM 0x097100
}


def _baixar(nome_arquivo):
    os.makedirs(config.PASTA_CACHE, exist_ok=True)
    destino = os.path.join(config.PASTA_CACHE, nome_arquivo)
    if not os.path.exists(destino):
        url = URL_BASE + urllib.request.quote(nome_arquivo)
        print("  baixando", url)
        with urllib.request.urlopen(url, timeout=60) as resp:
            dados = resp.read()
        with open(destino, "wb") as f:
            f.write(dados)
    with open(destino, "rb") as f:
        return f.read()


def _com_sinal(b):
    return b - 256 if b > 127 else b


class TabelaColisao:
    """Os 256 formatos de colisão do S3K, já convertidos em máscaras 16x16."""

    def __init__(self):
        self.angulos = _baixar(ARQUIVOS["angulos"])
        alturas = _baixar(ARQUIVOS["alturas"])
        larguras = _baixar(ARQUIVOS["larguras"])
        assert len(self.angulos) == 256 and len(alturas) == 4096 and len(larguras) == 4096

        # mascara_v: sólido segundo as alturas (usado ao andar no chão/teto)
        # mascara_h: sólido segundo as larguras (usado ao bater em paredes)
        self.mascara_v = np.zeros((256, 16, 16), dtype=bool)
        self.mascara_h = np.zeros((256, 16, 16), dtype=bool)
        for forma in range(256):
            for i in range(16):
                h = _com_sinal(alturas[forma * 16 + i])       # coluna x = i
                if h > 0:
                    self.mascara_v[forma, 16 - min(h, 16):, i] = True
                elif h < 0:
                    self.mascara_v[forma, :min(-h, 16), i] = True
                w = _com_sinal(larguras[forma * 16 + i])      # linha y = i
                if w > 0:
                    self.mascara_h[forma, i, 16 - min(w, 16):] = True
                elif w < 0:
                    self.mascara_h[forma, i, :min(-w, 16)] = True

        # Candidatos: (forma, flipX, flipY) -> máscaras já espelhadas.
        # Ignoramos formas "esquisitas" cujas duas máscaras discordam muito.
        cands = []
        for forma in range(1, 256):
            mv, mh = self.mascara_v[forma], self.mascara_h[forma]
            if mv.sum() == 0:
                continue
            if np.logical_xor(mv, mh).sum() > 40:
                continue
            for fx in (0, 1):
                for fy in (0, 1):
                    a, b = mv, mh
                    if fx:
                        a, b = a[:, ::-1], b[:, ::-1]
                    if fy:
                        a, b = a[::-1, :], b[::-1, :]
                    cands.append((forma, fx, fy, a.copy(), b.copy()))
        self.cand_forma = np.array([c[0] for c in cands])
        self.cand_fx = np.array([c[1] for c in cands])
        self.cand_fy = np.array([c[2] for c in cands])
        self.cand_v = np.stack([c[3] for c in cands]).reshape(len(cands), 256)
        self.cand_h = np.stack([c[4] for c in cands]).reshape(len(cands), 256)
        self._cache = {}

        # Forma "bloco cheio": todas as alturas = 16
        cheias = [f for f in range(256) if self.mascara_v[f].all() and self.mascara_h[f].all()]
        self.forma_cheia = 0xff if 0xff in cheias else cheias[0]

    def melhor_forma(self, mascara):
        """
        mascara: array bool 16x16 (y, x) do bloco como aparece na fase.
        Retorna (forma, flipX, flipY, erro). forma 0 = sem colisão.
        """
        n = int(mascara.sum())
        if n == 0:
            return (0, 0, 0, 0)
        if n == 256:
            return (self.forma_cheia, 0, 0, 0)
        chave = mascara.tobytes()
        if chave in self._cache:
            return self._cache[chave]
        alvo = mascara.reshape(256)
        erro = (np.logical_xor(self.cand_v, alvo).sum(axis=1) +
                np.logical_xor(self.cand_h, alvo).sum(axis=1))
        # Desempate: prefere sem espelhamento
        erro2 = erro * 4 + self.cand_fx + self.cand_fy
        i = int(np.argmin(erro2))
        res = (int(self.cand_forma[i]), int(self.cand_fx[i]), int(self.cand_fy[i]), int(erro[i]))
        self._cache[chave] = res
        return res

    def melhor_forma_com_flip(self, mascara, fx, fy):
        """Igual a melhor_forma, mas só aceita um espelhamento específico."""
        if not mascara.any():
            return (0, 0)
        if mascara.all():
            return (self.forma_cheia, 0)
        alvo = mascara.reshape(256)
        ok = (self.cand_fx == fx) & (self.cand_fy == fy)
        erro = (np.logical_xor(self.cand_v, alvo).sum(axis=1) +
                np.logical_xor(self.cand_h, alvo).sum(axis=1))
        erro = np.where(ok, erro, 10 ** 6)
        i = int(np.argmin(erro))
        return (int(self.cand_forma[i]), int(erro[i]))

    def mascara_da_forma(self, forma, fx, fy):
        """Máscara (vertical) como o jogo vai enxergar, para a prévia de colisão."""
        m = self.mascara_v[forma]
        if fx:
            m = m[:, ::-1]
        if fy:
            m = m[::-1, :]
        return m
