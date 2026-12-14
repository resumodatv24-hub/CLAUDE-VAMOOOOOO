# -*- coding: utf-8 -*-
"""
Fatiador: corta a arte + máscaras da fase nos formatos do Sonic 3 & Knuckles.

  pixels  -> tiles 8x8 (4 bits por pixel, sem repetição, reaproveitando espelhamentos)
          -> blocos 16x16 (4 tiles + 1 formato de colisão por caminho)
          -> chunks 128x128 (8x8 blocos, com bits de solidez por caminho)
          -> layout (grade de chunks, 1 byte por chunk)
"""

import numpy as np

from . import config as C


class ErroLimite(Exception):
    pass


def _flip(a, fx, fy):
    if fx:
        a = a[:, ::-1]
    if fy:
        a = a[::-1, :]
    return a


class Fatiador:
    def __init__(self, ter, img, tabela):
        self.ter = ter
        self.img = img
        self.tab = tabela
        self.tiles = [np.zeros((8, 8), np.uint8)]           # tile 0 = vazio
        self._tile_idx = {self.tiles[0].tobytes(): (0, 0, 0)}
        self.blocos = [(0, 0, 0, 0)]                         # 4 palavras de padrão
        self.colisao = [(0, 0)]                              # forma caminho 1, caminho 2
        self._bloco_idx = {(bytes(256), 0, 0): 0}
        self.chunks = [tuple([0] * 64)]
        self._chunk_idx = {self.chunks[0]: 0}
        self.layout = None
        self.erros_colisao = 0

    # -- tiles ---------------------------------------------------------------
    def _tile(self, t):
        for fx in (0, 1):
            for fy in (0, 1):
                k = _flip(t, fx, fy).tobytes()
                if k in self._tile_idx:
                    i, _, _ = self._tile_idx[k]
                    return i, fx, fy
        i = len(self.tiles)
        if i >= C.MAX_TILES:
            raise ErroLimite("tiles demais (máximo %d). Simplifique a arte ou o mapa." % C.MAX_TILES)
        self.tiles.append(t.copy())
        self._tile_idx[t.tobytes()] = (i, 0, 0)
        return i, 0, 0

    def _palavra_tile(self, t):
        i, fx, fy = self._tile(t)
        w = (C.LINHA_PALETA_TERRENO << 13) | i
        if fx:
            w |= C.PADRAO_FLIP_X
        if fy:
            w |= C.PADRAO_FLIP_Y
        return w

    # -- blocos --------------------------------------------------------------
    def _bloco(self, g, m1, m2):
        """g: arte 16x16 como aparece na fase; m1/m2: máscaras de colisão."""
        f1, fx1, fy1, e1 = self.tab.melhor_forma(m1)
        f2, fx2, fy2, e2 = self.tab.melhor_forma(m2)
        if f1 and f2 and (fx1, fy1) != (fx2, fy2):
            # Um bloco só tem um espelhamento: refaz o caminho 2 com o mesmo do caminho 1
            if np.array_equal(m1, m2):
                f2, fx2, fy2 = f1, fx1, fy1
            else:
                f2, e2 = self.tab.melhor_forma_com_flip(m2, fx1, fy1)
                fx2, fy2 = fx1, fy1
        if f1:
            fx, fy = fx1, fy1
        elif f2:
            fx, fy = fx2, fy2
        else:
            fx, fy = 0, 0
        if e1 > 24 or e2 > 24:
            self.erros_colisao += 1

        # Guarda a arte já espelhada: o jogo espelha de volta ao desenhar
        s = _flip(g, fx, fy)
        chave = (s.tobytes(), f1, f2)
        if chave not in self._bloco_idx:
            i = len(self.blocos)
            if i >= C.MAX_BLOCOS:
                raise ErroLimite("blocos 16x16 demais (máximo %d)." % C.MAX_BLOCOS)
            palavras = (self._palavra_tile(s[0:8, 0:8]), self._palavra_tile(s[0:8, 8:16]),
                        self._palavra_tile(s[8:16, 0:8]), self._palavra_tile(s[8:16, 8:16]))
            self.blocos.append(palavras)
            self.colisao.append((f1, f2))
            self._bloco_idx[chave] = i
        return self._bloco_idx[chave], fx, fy, f1, f2

    # -- tudo ------------------------------------------------------------------
    def processar(self):
        ter = self.ter
        T, B = C.TAM_CHUNK, C.TAM_BLOCO
        layout = np.zeros((ter.alt_chunks, ter.larg_chunks), np.uint8)
        for cy in range(ter.alt_chunks):
            for cx in range(ter.larg_chunks):
                entradas = []
                for by in range(8):
                    for bx in range(8):
                        y0, x0 = cy * T + by * B, cx * T + bx * B
                        g = self.img[y0:y0 + B, x0:x0 + B]
                        m1 = ter.p1[y0:y0 + B, x0:x0 + B]
                        m2 = ter.p2[y0:y0 + B, x0:x0 + B]
                        topo = bool(ter.so_topo[y0:y0 + B, x0:x0 + B].any())
                        idx, fx, fy, f1, f2 = self._bloco(g, m1, m2)
                        e = idx
                        if fx:
                            e |= C.CHUNK_FLIP_X
                        if fy:
                            e |= C.CHUNK_FLIP_Y
                        if f1:
                            e |= C.CHUNK_P1_TOPO | (0 if topo else C.CHUNK_P1_LADOS)
                        if f2:
                            e |= C.CHUNK_P2_TOPO | (0 if topo else C.CHUNK_P2_LADOS)
                        entradas.append(e)
                chave = tuple(entradas)
                if chave not in self._chunk_idx:
                    if len(self.chunks) >= C.MAX_CHUNKS:
                        raise ErroLimite("chunks 128x128 diferentes demais (máximo %d)." % C.MAX_CHUNKS)
                    self._chunk_idx[chave] = len(self.chunks)
                    self.chunks.append(chave)
                layout[cy, cx] = self._chunk_idx[chave]
        self.layout = layout

    # -- binários ----------------------------------------------------------------
    def bin_tiles(self):
        out = bytearray()
        for t in self.tiles:
            for linha in t:
                for i in range(0, 8, 2):
                    out.append(((int(linha[i]) & 0xf) << 4) | (int(linha[i + 1]) & 0xf))
        return bytes(out)

    def bin_blocos(self):
        out = bytearray()
        for b in self.blocos:
            for w in b:
                out += w.to_bytes(2, "big")
        return bytes(out)

    def bin_colisao(self):
        out = bytearray(C.MAX_BLOCOS * 2)
        for i, (f1, f2) in enumerate(self.colisao):
            out[i * 2] = f1
            out[i * 2 + 1] = f2
        return bytes(out)

    def bin_chunks(self):
        out = bytearray()
        for ch in self.chunks:
            for e in ch:
                out += e.to_bytes(2, "big")
        return bytes(out)

    def bin_layout(self):
        """
        Formato do layout do S3K (conferido no act2_layout.bin do mod de exemplo):
          u16 largura FG, u16 largura BG, u16 altura FG, u16 altura BG
          0x40 ponteiros u16 (FG linha 0, BG linha 0, FG linha 1, ...) = 0x8000 + offset
          depois as linhas FG e as linhas BG (1 byte por chunk)

        O fundo da Neon Factory é desenhado com sprites, então o BG é uma linha vazia.
        TODOS os 32 ponteiros de FG e de BG apontam para dados válidos: as linhas
        que sobram apontam para uma linha vazia. Assim, se o jogo ler uma linha
        abaixo da fase (ao preencher a tela perto do chão), ele lê chunks vazios
        em vez de lixo da memória.
        """
        h, w = self.layout.shape
        bg_w, bg_h = 8, 1
        cab = bytearray()
        for v in (w, bg_w, h, bg_h):
            cab += v.to_bytes(2, "big")
        base = 8 + 0x40 * 2
        dados = bytearray()
        pos_fg = []
        for r in range(h):
            pos_fg.append(0x8000 + base + len(dados))
            dados += bytes(self.layout[r].tolist())
        vazia_fg = 0x8000 + base + len(dados)
        dados += bytes(w)
        vazia_bg = 0x8000 + base + len(dados)
        dados += bytes(bg_w)
        ptrs = []
        for r in range(0x20):
            ptrs.append(pos_fg[r] if r < h else vazia_fg)
            ptrs.append(vazia_bg)
        out = cab + b"".join(p.to_bytes(2, "big") for p in ptrs) + dados
        if len(out) > C.MAX_LAYOUT_BYTES:
            raise ErroLimite("layout com %d bytes (máximo 0x1000 = 4096). Mapa grande demais: "
                             "largura x altura tem que ficar abaixo de ~3800 chunks." % len(out))
        return bytes(out)

    # -- reconstrução (para conferir) ------------------------------------------------
    def reconstruir(self):
        """Remonta a fase a partir dos dados exportados, como o jogo faria."""
        T = C.TAM_CHUNK
        h, w = self.layout.shape
        img = np.zeros((h * T, w * T), np.uint8)
        col = np.zeros((h * T, w * T), np.uint8)    # 1 = caminho 1, 2 = caminho 2, 3 = ambos
        for cy in range(h):
            for cx in range(w):
                ch = self.chunks[self.layout[cy, cx]]
                for k, e in enumerate(ch):
                    by, bx = divmod(k, 8)
                    idx = e & 0x3ff
                    fx, fy = bool(e & C.CHUNK_FLIP_X), bool(e & C.CHUNK_FLIP_Y)
                    pal = self.blocos[idx]
                    bloco = np.zeros((16, 16), np.uint8)
                    for q, wd in enumerate(pal):
                        t = self.tiles[wd & 0x7ff]
                        t = _flip(t, wd & C.PADRAO_FLIP_X, wd & C.PADRAO_FLIP_Y)
                        qy, qx = divmod(q, 2)
                        bloco[qy * 8:qy * 8 + 8, qx * 8:qx * 8 + 8] = t
                    bloco = _flip(bloco, fx, fy)
                    y0, x0 = cy * T + by * 16, cx * T + bx * 16
                    img[y0:y0 + 16, x0:x0 + 16] = bloco
                    f1, f2 = self.colisao[idx]
                    c = np.zeros((16, 16), np.uint8)
                    if f1 and (e & (C.CHUNK_P1_TOPO | C.CHUNK_P1_LADOS)):
                        c |= self.tab.mascara_da_forma(f1, fx, fy).astype(np.uint8)
                    if f2 and (e & (C.CHUNK_P2_TOPO | C.CHUNK_P2_LADOS)):
                        c |= self.tab.mascara_da_forma(f2, fx, fy).astype(np.uint8) * 2
                    col[y0:y0 + 16, x0:x0 + 16] = c
        return img, col
