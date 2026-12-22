#!/usr/bin/env python3
"""Gera a API do simulador a partir do codigo-fonte do sm64coopdx.

uso: python3 gerar_api.py <pasta do sm64coopdx> [versao]

Le os arquivos que o proprio jogo usa para expor o Lua:
  src/pc/lua/smlua_functions_autogen.c  -> funcoes, numero e tipo dos argumentos
  src/pc/lua/smlua_cobject_autogen.c    -> campos de cada estrutura (tipo, so-leitura)
  src/pc/lua/smlua_constants_autogen.c  -> as constantes, como o jogo as carrega
e escreve api_<versao>.lua e constantes_<versao>.lua ao lado deste arquivo.
"""
import os
import re
import sys

src = sys.argv[1]
version = sys.argv[2] if len(sys.argv) > 2 else "v1.5.1"
lua_dir = os.path.join(src, "src", "pc", "lua")
out_dir = os.path.dirname(os.path.abspath(__file__))


def read(name):
    with open(os.path.join(lua_dir, name), encoding="utf-8", errors="replace") as f:
        return f.read()


# ---------------------------------------------------------------- functions
PARAM = [
    (re.compile(r"smlua_to_integer\(L, (\d+)\)"), "i"),
    (re.compile(r"smlua_to_number\(L, (\d+)\)"), "n"),
    (re.compile(r"smlua_to_string\(L, (\d+)\)"), "s"),
    (re.compile(r"smlua_to_bytestring\(L, (\d+)\)"), "s"),
    (re.compile(r"smlua_to_boolean\(L, (\d+)\)"), "b"),
    (re.compile(r"smlua_to_lua_function\(L, (\d+)\)"), "f"),
    (re.compile(r"smlua_to_cobject\(L, (\d+), (LOT_\w+)\)"), "o"),
    (re.compile(r"smlua_to_cpointer\(L, (\d+), (LVT_\w+)\)"), "p"),
    (re.compile(r"smlua_to_texture_info\(L, (\d+)\)"), "t"),
    (re.compile(r"smlua_get_(vec3f|vec3s|vec3i|vec4f|vec2f|color|mat4)\(\w+, (\d+)\)"), "v"),
]
funcs = {}
text = read("smlua_functions_autogen.c")
for m in re.finditer(r"^int smlua_func_(\w+)\(lua_State\* L\) \{\n(.*?)^\}", text, re.S | re.M):
    name, body = m.group(1), m.group(2)
    lo = hi = None
    c = re.search(r"if \(top != (\d+)\)", body)
    if c:
        lo = hi = int(c.group(1))
    c = re.search(r"if \(top < (\d+) \|\| top > (\d+)\)", body)
    if c:
        lo, hi = int(c.group(1)), int(c.group(2))
    params = {}
    for rx, kind in PARAM:
        for p in rx.finditer(body):
            if kind == "v":
                params[int(p.group(2))] = "v:" + p.group(1)
            elif kind in ("o", "p"):
                params[int(p.group(1))] = kind + ":" + p.group(2)
            else:
                params[int(p.group(1))] = kind
    ret = "nil"
    r = re.search(r"(lua_pushinteger|lua_pushnumber|lua_pushboolean|lua_pushstring|smlua_push_object\(L, (LOT_\w+)|smlua_push_lua_table|smlua_push_pointer)", body)
    if r:
        ret = {"lua_pushinteger": "i", "lua_pushnumber": "n", "lua_pushboolean": "b",
               "lua_pushstring": "s", "smlua_push_lua_table": "table", "smlua_push_pointer": "p"}.get(r.group(1))
        if ret is None:
            ret = "o:" + r.group(2)
    n = max(params) if params else 0
    funcs[name] = {"min": lo if lo is not None else n, "max": hi if hi is not None else n,
                   "params": [params.get(i, "any") for i in range(1, n + 1)], "ret": ret}

# ---------------------------------------------------------------- structs
ctext = read("smlua_cobject_autogen.c")
lot_of = {}
for m in re.finditer(r"\{\s*(LOT_\w+),\s*s(\w+)Fields,", ctext):
    lot_of["s" + m.group(2) + "Fields"] = m.group(1)
structs = {}
for m in re.finditer(r"static struct LuaObjectField (s\w+Fields)\[[^\]]*\] = \{\n(.*?)\n\};", ctext, re.S):
    lot = lot_of.get(m.group(1))
    if lot is None:
        continue
    fields = {}
    for line in m.group(2).splitlines():
        f = re.match(r'\s*\{\s*"(\w+)",\s*(LVT_\w+),(.*)\},?\s*$', line)
        if not f:
            continue
        key, lvt, rest = f.groups()
        imm = re.search(r"offsetof\([^)]*\),\s*(true|false)", rest)
        sub = re.search(r"(LOT_\w+)", rest)
        count = re.search(r"LOT_\w+,\s*(\w+),\s*sizeof", rest)
        fields[key] = {
            "t": lvt[4:],
            "ro": (imm is not None and imm.group(1) == "true") or lvt in ("LVT_FUNCTION",),
            "lot": sub.group(1) if sub and sub.group(1) != "LOT_NONE" else None,
            "arr": count is not None,
        }
    structs[lot] = fields

# ------------------------------------------------- gBehaviorValues.dialogs
hard = open(os.path.join(src, "src", "game", "hardcoded.c"), encoding="utf-8", errors="replace").read()
dialogs = {k: v for k, v in re.findall(r"\.(\w+Dialog)\s*=\s*(DIALOG_\w+)", hard)}

# ---------------------------------------------------------------- constants
ktext = read("smlua_constants_autogen.c")
body = ktext[ktext.index("gSmluaConstants[] = ") :]
body = body[: body.index("\n;")]
parts = re.findall(r'"((?:[^"\\]|\\.)*)"', body)
lua = "".join(bytes(p, "utf-8").decode("unicode_escape") for p in parts)


def lua_str(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def lua_val(v):
    if v is None:
        return "nil"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, str):
        return lua_str(v)
    if isinstance(v, list):
        return "{" + ",".join(lua_val(x) for x in v) + "}"
    return "{" + ",".join("[" + lua_str(k) + "]=" + lua_val(x) for k, x in sorted(v.items())) + "}"


with open(os.path.join(out_dir, "api_%s.lua" % version), "w") as f:
    f.write("-- gerado por gerar_api.py a partir do sm64coopdx %s: nao editar\n" % version)
    f.write("return {\nversion=%s,\nfuncs=%s,\nstructs=%s,\ndialogs=%s,\n}\n" % (lua_str(version), lua_val(funcs), lua_val(structs), lua_val(dialogs)))
with open(os.path.join(out_dir, "constantes_%s.lua" % version), "w") as f:
    f.write("-- gerado por gerar_api.py: as constantes do sm64coopdx %s, como o jogo as carrega\n" % version)
    f.write(lua)
print("%d funcoes, %d estruturas, %d linhas de constantes" % (len(funcs), len(structs), lua.count("\n")))
