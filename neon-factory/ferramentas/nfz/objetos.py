# -*- coding: utf-8 -*-
"""
Objetos e anéis: lê editor/objetos_nfzN.txt (um por ato) e gera o script
NeonFactoryZone/scripts/gerado/nfz_objetos_atoN.lemon.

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
    # Objetos novos da Neon Factory (código em NeonFactoryZone/scripts/nfz_obj_*.lemon;
    # as constantes NFZ.OBJ_* ficam em nfz_estado.lemon)
    "esteira":       ("NFZ.OBJ_ESTEIRA", 0),         # posição = topo da esteira
    "botao":         ("NFZ.OBJ_BOTAO", 0x08),        # botão de 32x16
    "faisca":        ("NFZ.OBJ_FAISCA", 0x10),       # badnik de 32x32
    "prensinha":     ("NFZ.OBJ_PRENSINHA", 0),       # posição = embaixo do teto
    "parede":        ("NFZ.OBJ_PAREDE", 0x40),       # parede de 32x128
    "prensa_mestra": ("NFZ.OBJ_PRENSA_MESTRA", 0),   # posição = chão no meio da arena
    "eggman":        ("NFZ.OBJ_EGGMAN", 0),          # Boss do Ato 2; posição = chão no meio da arena
    "empacotadora":  ("NFZ.OBJ_EMPACOTADORA", 0),    # cena do fim do Ato 1; posição = topo do alçapão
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
    # objetos novos: caixas iguais às dos PNGs gerados por sprites.py
    "botao":    (-0x10, -0x08, 0x10, 0x08),
    "faisca":   (-0x10, -0x10, 0x10, 0x10),
    "parede":   (-0x10, -0x40, 0x10, 0x40),
    "prensinha": (-0x10, 0, 0x10, 0x14),
    "prensa_mestra": (-0x30, -0x60, 0x30, 0),
    "eggman":        (-0x20, -0x80, 0x20, 0),
}

MONITORES = {
    "vida": 0x01, "eggman": 0x02, "aneis": 0x03, "tenis": 0x04,
    "escudo_fogo": 0x05, "escudo_raio": 0x06, "escudo_bolha": 0x07,
    "invencivel": 0x08,
}

ESTEIRA_PEDACO = 256        # largura máxima de cada pedaço de esteira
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

    def _parede_a_direita(self, x, y):
        """Primeiro x à direita de (x, y) que é sólido."""
        linha = self.ter.p1[y, :] | self.ter.p2[y, :]
        for xx in range(x, len(linha)):
            if linha[xx]:
                return xx
        raise ErroObjetos("não há parede à direita de x=%d (y=%d)" % (x, y))

    def _y(self, x, txt, desloc):
        """
        Y numérico (centro do objeto), 'chao' / 'chao@Y' (procura o chão para
        baixo) ou 'teto@Y' (procura o teto para cima a partir de Y).
        """
        if txt.startswith("teto@"):
            t = self.ter.teto(x, _numero(txt[5:]))
            if t is None:
                raise ErroObjetos("não há teto acima de y=%s na coluna x=%d" % (txt[5:], x))
            return t + desloc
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
        elif tipo == "esteira":
            # esteira X Y largura [esquerda]: X = centro, Y = topo do chão.
            # Empurra para a direita (ou para a esquerda com 'esquerda').
            # O jogo só desenha objetos com caixa de até 255 px para cada lado e só
            # carrega objetos perto da câmera; por isso a esteira vira pedaços de
            # até ESTEIRA_PEDACO px. Subtipo de cada pedaço:
            #   bits 0-3 = largura / 32, bit 4 = tem ponta esquerda, bit 5 = ponta direita
            larg = int(p[3], 0)
            if larg % 32 or not (32 <= larg <= 4096):
                raise ErroObjetos("largura da esteira deve ser múltiplo de 32, de 32 a 4096")
            flags = 0x01 if "esquerda" in extra else 0
            y = self._y(x, p[2], 0)
            esq = x - larg // 2
            feito = 0
            while feito < larg:
                pedaco = min(ESTEIRA_PEDACO, larg - feito)
                sub = pedaco // 32
                if feito == 0:
                    sub |= 0x10
                if feito + pedaco == larg:
                    sub |= 0x20
                self.objs.append((esq + feito + pedaco // 2, y, TIPOS["esteira"][0], sub, flags,
                                  "esteira %d px %s" % (pedaco, "esquerda" if flags else "direita")))
                feito += pedaco
        elif tipo in ("botao", "parede"):
            self.objs.append((x, self._y(x, p[2], TIPOS[tipo][1]), TIPOS[tipo][0], 0, 0, tipo))
        elif tipo in ("prensa_mestra", "eggman"):
            # Subtipo = distância até a parede à direita / 8: é onde a arena termina
            y = self._y(x, p[2], TIPOS[tipo][1])
            xp = self._parede_a_direita(x, y - 24)
            sub = (xp - x) // 8
            if not 16 <= sub <= 255:
                raise ErroObjetos("%s: a parede do fim da arena tem que ficar entre 128 e 2040 px "
                                  "à direita (achei %d px)" % (tipo, xp - x))
            self.objs.append((x, y, TIPOS[tipo][0], sub, 0, "%s (arena até x=%d)" % (tipo, xp)))
        elif tipo == "empacotadora":
            # empacotadora X Y canhao=X2: X = meio do alçapão, Y = topo do alçapão
            # (= chão da arena). Subtipo = (X2 - X) / 8.
            canhao = None
            for e in extra:
                if e.startswith("canhao="):
                    canhao = _numero(e[7:])
            if canhao is None or not 0 < (canhao - x) // 8 <= 255:
                raise ErroObjetos("empacotadora: falta 'canhao=X' (até 2040 px à direita)")
            self.objs.append((x, _numero(p[2]), TIPOS[tipo][0], (canhao - x) // 8, 0,
                              "empacotadora (canhão em x=%d)" % canhao))
        elif tipo == "faisca":
            alcance = 64
            for e in extra:
                if e.startswith("alcance="):
                    alcance = int(e[8:], 0)
            self.objs.append((x, self._y(x, p[2], TIPOS["faisca"][1]), TIPOS["faisca"][0],
                              min(0xff, alcance // 8), 0, "faisca"))
        elif tipo == "prensinha":
            # prensinha X teto@Y: presa no teto; desce até 4 px acima do chão.
            # Subtipo = quanto a cabeça desce, em unidades de 4 px.
            y = self._y(x, p[2], 0)
            chao = self.ter.superficie(x, y)
            if chao is None:
                raise ErroObjetos("prensinha em x=%d sem chão embaixo" % x)
            desce = chao - y - 0x14 - 4
            if desce < 16:
                raise ErroObjetos("prensinha em x=%d: espaço muito pequeno até o chão" % x)
            self.objs.append((x, y, TIPOS["prensinha"][0], min(0xff, desce // 4), 0,
                              "prensinha (desce %d px)" % desce))
        elif tipo == "espinhos":
            self.objs.append((x, self._y(x, p[2], TIPOS["espinhos"][1]), TIPOS["espinhos"][0],
                              0x00, 0, "espinhos"))
        else:
            raise ErroObjetos("tipo de objeto desconhecido: " + tipo)

    def script_lemon(self, ato, arquivo_objetos):
        """
        Gera o .lemon de um ato: constantes NFZ.AtoN.* e as listas de objetos e
        anéis (ordenadas por X). O nfz_atos_gerado.lemon escolhe o ato certo.
        """
        P = "NFZ.Ato%d" % ato
        L = []
        L.append("// ARQUIVO GERADO AUTOMATICAMENTE por ferramentas/build.py")
        L.append("// Não edite aqui: edite editor/%s e rode o build de novo." % arquivo_objetos)
        L.append("")
        L.append("constant u16 %s.INICIO_X = 0x%04x" % (P, self.inicio[0]))
        L.append("constant u16 %s.INICIO_Y = 0x%04x" % (P, self.inicio[1]))
        L.append("constant u16 %s.INICIO_KNUCKLES_X = 0x%04x" % (P, self.inicio_knuckles[0]))
        L.append("constant u16 %s.INICIO_KNUCKLES_Y = 0x%04x" % (P, self.inicio_knuckles[1]))
        L.append("constant u16 %s.LARGURA = 0x%04x" % (P, self.ter.largura))
        L.append("constant u16 %s.ALTURA = 0x%04x" % (P, self.ter.altura))
        L.append("// Altura da câmera no começo do ato: o fundo é posicionado em relação a ela")
        L.append("constant s16 %s.FUNDO_REF_Y = 0x%04x" % (P, max(0, self.inicio[1] - 0x60)))
        L.append("")
        L.append("")
        L.append("// Chamada com A0 apontando para a tabela de objetos (0x810000)")
        L.append("function void %s.construirObjetos()" % P)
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
        L.append("function void %s.construirAneis()" % P)
        L.append("{")
        L.append("\tLevelRingsTableBuilder.addRing(0x0000, 0x0000)\t\t// entrada inicial obrigatória")
        for (x, y) in sorted(self.aneis):
            L.append("\tLevelRingsTableBuilder.addRing(0x%04x, 0x%04x)" % (x, y))
        L.append("\tu32[A1] = 0xffffffff\t\t// fim da lista")
        L.append("\tA1 += 4")
        L.append("}")
        L.append("")
        return "\n".join(L)


def script_atos(atos):
    """
    nfz_atos_gerado.lemon: funções que devolvem o valor do ato atual (NFZ.ato()).
    'atos' é a lista de números de ato que existem (ex.: [1, 2]).
    """
    L = ["// ARQUIVO GERADO AUTOMATICAMENTE por ferramentas/build.py", "",
         "// Atos que existem neste build",
         "constant u8 NFZ.NUM_ATOS = %d" % len(atos), ""]
    campos = [("u16", "inicioX", "INICIO_X"), ("u16", "inicioY", "INICIO_Y"),
              ("u16", "inicioKnucklesX", "INICIO_KNUCKLES_X"), ("u16", "inicioKnucklesY", "INICIO_KNUCKLES_Y"),
              ("u16", "largura", "LARGURA"), ("u16", "altura", "ALTURA"), ("s16", "fundoRefY", "FUNDO_REF_Y")]
    for tipo, func, const in campos:
        L.append("function %s NFZ.%s()" % (tipo, func))
        L.append("{")
        for a in atos[1:]:
            L.append("\tif (NFZ.ato() == %d)" % a)
            L.append("\t\treturn NFZ.Ato%d.%s" % (a, const))
        L.append("\treturn NFZ.Ato%d.%s" % (atos[0], const))
        L.append("}")
        L.append("")
    for func in ("construirObjetos", "construirAneis"):
        L.append("function void NFZ.%s()" % func)
        L.append("{")
        for a in atos[1:]:
            L.append("\tif (NFZ.ato() == %d)" % a)
            L.append("\t{")
            L.append("\t\tNFZ.Ato%d.%s()" % (a, func))
            L.append("\t\treturn")
            L.append("\t}")
        L.append("\tNFZ.Ato%d.%s()" % (atos[0], func))
        L.append("}")
        L.append("")
    return "\n".join(L)
