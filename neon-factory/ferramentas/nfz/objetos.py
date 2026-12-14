# -*- coding: utf-8 -*-
"""
Objetos e anéis: lê editor/objetos_nfz.txt e gera o script
NeonFactoryZone/scripts/nfz_objetos_gerado.lemon.

Os IDs são os da "tabela 2" de objetos do S&K (a que a Hidden Palace usa),
com os nomes das constantes OBJECTTABLE2_xx dos scripts oficiais
(standalone/resources/level_objects/level_objects.lemon).
"""

import re

from . import config as C

# tipo -> (constante, deslocamento do chão até o centro do objeto)
# Cada deslocamento é a distância do centro até a parte de baixo do desenho,
# tirada dos mapas de sprite oficiais (skdisasm, General/Sprites/...):
#   monitor   Map - Monitor.asm      peça 32x32 de -0x10 a +0x10  -> 0x10
#   mola      Map - Spring.asm       mola p/ cima de -8 a +8      -> 0x08
#   espinhos  Map - Spikes.asm       peças de -0x10 a +0x10       -> 0x10
#   starpost  Map - Starpost.asm     base de -8 a +0x18           -> 0x18
OBJ_RING = 0x00
TIPOS = {
    "monitor":  ("OBJECTTABLE2_01", 0x10),
    "pathswap": ("OBJECTTABLE2_02", 0),
    "mola":     ("OBJECTTABLE2_07", 0x08),
    "espinhos": ("OBJECTTABLE2_08", 0x10),
    "starpost": ("OBJECTTABLE2_34", 0x18),
}

# Caixa do desenho de cada tipo (esquerda, cima, direita, baixo) em relação ao
# centro, dos mesmos mapas oficiais. Usada só pela prévia (preview/objetos.png).
CAIXAS = {
    "monitor":  (-0x10, -0x10, 0x10, 0x10),
    "mola":     (-0x10, -0x08, 0x10, 0x08),
    "mola_h":   (-0x08, -0x10, 0x08, 0x10),
    "espinhos": (-0x10, -0x10, 0x10, 0x10),
    "starpost": (-0x08, -0x28, 0x08, 0x18),
    "anel":     (-0x08, -0x08, 0x08, 0x08),
}

MONITORES = {
    "vida": 0x01, "eggman": 0x02, "aneis": 0x03, "tenis": 0x04,
    "escudo_fogo": 0x05, "escudo_raio": 0x06, "escudo_bolha": 0x07,
    "invencivel": 0x08,
}

ALTURA_PERSONAGEM = 0x13    # do centro do Sonic até o pé, em pé
DESLOC_ANEL = 0x10


class ErroObjetos(Exception):
    pass


def _numero(txt):
    """'300', '0x12c' ou 'chunk:desloc' (ex: '12:64' = 12*128 + 64)."""
    txt = txt.strip()
    if ":" in txt:
        a, b = txt.split(":", 1)
        return int(a, 0) * C.TAM_CHUNK + int(b, 0)
    return int(txt, 0)


class Objetos:
    def __init__(self, caminho, ter):
        self.ter = ter
        self.objs = []          # (x, y, constante, subtipo, flags, comentário)
        self.aneis = []         # (x, y)
        self.inicio = None
        self.inicio_knuckles = None
        self._starpost = 0
        with open(caminho, encoding="utf-8") as f:
            for n, linha in enumerate(f, 1):
                linha = linha.split("#", 1)[0].strip()
                if not linha:
                    continue
                try:
                    self._linha(linha.split())
                except ErroObjetos as e:
                    raise ErroObjetos("%s, linha %d: %s" % (caminho, n, e))
                except (ValueError, IndexError) as e:
                    raise ErroObjetos("%s, linha %d: não entendi '%s' (%s)" % (caminho, n, linha, e))
        for (tipo, x, y, sub) in ter.objetos_automaticos():
            self.objs.append((x, y, TIPOS[tipo][0], sub, 0, "automático (loop)"))
        if self.inicio is None:
            raise ErroObjetos("falta a linha 'inicio x y' em " + caminho)
        if self.inicio_knuckles is None:
            self.inicio_knuckles = self.inicio

    def _y(self, x, txt, desloc):
        """Y numérico (centro do objeto) ou 'chao' / 'chao@Y' (procura o chão)."""
        if txt.startswith("chao"):
            ref = _numero(txt[5:]) if txt.startswith("chao@") else None
            s = self.ter.superficie(x, ref)
            if s is None:
                raise ErroObjetos("não há chão na coluna x=%d" % x)
            return s - desloc
        return _numero(txt)

    def _linha(self, p):
        tipo = p[0].lower()
        x = _numero(p[1])
        extra = [e.lower() for e in p[3:]]
        if tipo in ("inicio", "inicio_knuckles"):
            pos = (x, self._y(x, p[2], ALTURA_PERSONAGEM))
            if tipo == "inicio":
                self.inicio = pos
            else:
                self.inicio_knuckles = pos
        elif tipo == "anel":
            self.aneis.append((x, self._y(x, p[2], DESLOC_ANEL)))
        elif tipo == "aneis":
            qtd = int(extra[0]) if extra else 3
            esp = 24
            vertical = "vertical" in extra
            for e in extra:
                if e.startswith("espaco="):
                    esp = int(e[7:], 0)
            for i in range(qtd):
                xi = x if vertical else x + i * esp
                if vertical:
                    yi = self._y(x, p[2], DESLOC_ANEL) - i * esp
                else:
                    yi = self._y(xi, p[2], DESLOC_ANEL)
                self.aneis.append((xi, yi))
        elif tipo == "circulo":
            # circulo X Y raio [qtd]: anéis em volta de um centro (ex.: dentro de um loop)
            import math
            cy = _numero(p[2])
            raio = _numero(p[3])
            qtd = int(p[4], 0) if len(p) > 4 else 8
            for i in range(qtd):
                a = 2 * math.pi * i / qtd
                self.aneis.append((int(round(x + raio * math.cos(a))), int(round(cy - raio * math.sin(a)))))
        elif tipo == "mola":
            sub, flags = 0x00, 0
            if "amarela" in extra:
                sub |= 0x02
            if "direita" in extra or "esquerda" in extra:
                sub |= 0x10
                if "esquerda" in extra:
                    flags |= 0x01           # LVLOBJ_FLIP_X
            elif "baixo" in extra:
                sub |= 0x20
            y = self._y(x, p[2], 0x10 if (sub & 0x10) else TIPOS["mola"][1])
            self.objs.append((x, y, TIPOS["mola"][0], sub, flags, "mola " + " ".join(extra)))
        elif tipo == "monitor":
            nome = extra[0] if extra else "aneis"
            if nome not in MONITORES:
                raise ErroObjetos("monitor '%s' não existe. Use: %s" % (nome, ", ".join(MONITORES)))
            self.objs.append((x, self._y(x, p[2], TIPOS["monitor"][1]), TIPOS["monitor"][0],
                              MONITORES[nome], 0, "monitor " + nome))
        elif tipo == "starpost":
            self._starpost += 1
            self.objs.append((x, self._y(x, p[2], TIPOS["starpost"][1]), TIPOS["starpost"][0],
                              self._starpost, 0, "starpost %d" % self._starpost))
        elif tipo == "espinhos":
            self.objs.append((x, self._y(x, p[2], TIPOS["espinhos"][1]), TIPOS["espinhos"][0],
                              0x00, 0, "espinhos"))
        else:
            raise ErroObjetos("tipo de objeto desconhecido: " + tipo)

    def script_lemon(self):
        """Gera o arquivo .lemon com as listas de objetos e anéis (ordenadas por X)."""
        L = []
        L.append("// ARQUIVO GERADO AUTOMATICAMENTE por ferramentas/build.py")
        L.append("// Não edite aqui: edite editor/objetos_nfz.txt e rode o build de novo.")
        L.append("")
        L.append("constant u16 NFZ.INICIO_X = 0x%04x" % self.inicio[0])
        L.append("constant u16 NFZ.INICIO_Y = 0x%04x" % self.inicio[1])
        L.append("constant u16 NFZ.INICIO_KNUCKLES_X = 0x%04x" % self.inicio_knuckles[0])
        L.append("constant u16 NFZ.INICIO_KNUCKLES_Y = 0x%04x" % self.inicio_knuckles[1])
        L.append("constant u16 NFZ.LARGURA = 0x%04x" % self.ter.largura)
        L.append("constant u16 NFZ.ALTURA = 0x%04x" % self.ter.altura)
        L.append("// Altura da câmera no começo da fase: o fundo é posicionado em relação a ela")
        L.append("constant s16 NFZ.FUNDO_REF_Y = 0x%04x" % max(0, self.inicio[1] - 0x60))
        L.append("")
        L.append("")
        L.append("// Chamada com A0 apontando para a tabela de objetos (0x810000)")
        L.append("function void NFZ.construirObjetos()")
        L.append("{")
        for (x, y, const, sub, flags, com) in sorted(self.objs, key=lambda o: (o[0], o[1])):
            L.append("\tLevelObjectTableBuilder.addObject(0x%04x, 0x%04x, %s, 0x%02x, %d)\t\t// %s"
                     % (x, y, const, sub, flags, com))
        L.append("\tu16[A0] = 0xffff\t\t// fim da lista")
        L.append("\tA0 += 2")
        L.append("}")
        L.append("")
        L.append("")
        L.append("// Chamada com A1 apontando para a tabela de anéis (0x814000)")
        L.append("function void NFZ.construirAneis()")
        L.append("{")
        L.append("\tLevelRingsTableBuilder.addRing(0x0000, 0x0000)\t\t// entrada inicial obrigatória")
        for (x, y) in sorted(self.aneis):
            L.append("\tLevelRingsTableBuilder.addRing(0x%04x, 0x%04x)" % (x, y))
        L.append("\tu32[A1] = 0xffffffff\t\t// fim da lista")
        L.append("\tA1 += 4")
        L.append("}")
        L.append("")
        return "\n".join(L)
