#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Confere as funções que o mod SUBSTITUI (as que chamam "base.Nome(...)").

O compilador do LemonScript só resolve "base." quando o jogo roda; se a
assinatura (tipo de retorno + tipos dos parâmetros) não for idêntica à da
função original, o mod cria uma função nova em vez de substituir a original,
e o "base." falha. Este script pega esse erro antes de abrir o jogo.

Uso:
    python3 conferir_substituicoes.py <pasta scripts oficiais> <pasta scripts do mod>
"""

import os
import re
import sys

RE_FUNC = re.compile(r"^\s*function\s+([\w<>]+)\s+([\w.]+)\s*\(([^)]*)\)", re.M)
RE_BASE = re.compile(r"\bbase\.([\w.]+)\s*\(")


def assinaturas(pasta):
    sig = {}
    for raiz, _, arquivos in os.walk(pasta):
        for a in arquivos:
            if not a.endswith(".lemon"):
                continue
            txt = open(os.path.join(raiz, a), encoding="utf-8", errors="replace").read()
            for ret, nome, params in RE_FUNC.findall(txt):
                tipos = tuple(p.split()[0] for p in params.split(",") if p.strip())
                sig.setdefault(nome, set()).add((ret, tipos))
    return sig


def main():
    oficial = assinaturas(sys.argv[1])
    erros = 0
    for raiz, _, arquivos in os.walk(sys.argv[2]):
        for a in arquivos:
            if not a.endswith(".lemon"):
                continue
            txt = open(os.path.join(raiz, a), encoding="utf-8").read()
            funcs = list(RE_FUNC.finditer(txt))
            for i, m in enumerate(funcs):
                fim = funcs[i + 1].start() if i + 1 < len(funcs) else len(txt)
                corpo = txt[m.end():fim]
                ret, nome, params = m.groups()
                tipos = tuple(p.split()[0] for p in params.split(",") if p.strip())
                for chamada in RE_BASE.findall(corpo):
                    if chamada != nome:
                        print("ERRO %s: %s chama base.%s (nome diferente)" % (a, nome, chamada))
                        erros += 1
                    elif (ret, tipos) not in oficial.get(nome, set()):
                        print("ERRO %s: %s%s -> %s não existe nos scripts oficiais (oficial: %s)"
                              % (a, nome, tipos, ret, oficial.get(nome)))
                        erros += 1
                    else:
                        print("ok   %s: %s" % (a, nome))
    print("Substituições com problema: %d" % erros)
    sys.exit(1 if erros else 0)


if __name__ == "__main__":
    main()
