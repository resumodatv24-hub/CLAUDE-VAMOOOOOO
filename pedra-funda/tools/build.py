"""Monta o jogo num único arquivo: jogo/index.html

- Junta src/index.html + src/style.css + src/game.js
- Embute as fotos de src/img como data URIs
- Cifra cada página trancada (src/locked/*.html) com a resposta do capítulo,
  para que ler o código-fonte não entregue o conteúdo antes da hora.

Uso: python3 tools/build.py
"""
import base64
import json
import os
import unicodedata

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "src")
M = 0xFFFFFFFF

# página trancada -> resposta que a destranca (normalizada: minúsculas, sem acento, só letras/números)
LOCKS = {
    "painel": "madrugadafunda",
    "moderacao": "celeste",
    "album-1987": "sino",
    "transmissao": "987",
    "fim": "lucio",
    # dicas dos capítulos 2..5 só abrem depois que o capítulo é alcançado
    "dica2": "madrugadafunda",
    "dica3": "celeste",
    "dica4": "sino",
    "dica5": "987",
}


def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return "".join(c for c in s if c.isascii() and c.isalnum())


def fnv(s):
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) & M
    return h


def imul(a, b):
    return (a * b) & M


def mulberry(a):
    a &= M
    while True:
        a = (a + 0x6D2B79F5) & M
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & M) ^ t
        yield (t ^ (t >> 14)) & M


def encrypt(text, key):
    data = ("<!--PF-->" + text).encode("utf-8")
    r = mulberry(fnv("pf879:" + key))
    out = bytes(b ^ (next(r) & 255) for b in data)
    return base64.b64encode(out).decode()


def main():
    read = lambda p: open(os.path.join(SRC, p), encoding="utf-8").read()
    html = read("index.html")
    css = read("style.css")
    js = read("game.js")

    locked = {}
    for name, key in LOCKS.items():
        assert key == norm(key)
        locked[name] = encrypt(read(os.path.join("locked", name + ".html")), key)

    imgs = {}
    for f in sorted(os.listdir(os.path.join(SRC, "img"))):
        if f.endswith(".jpg"):
            b = open(os.path.join(SRC, "img", f), "rb").read()
            imgs[f[:-4]] = "data:image/jpeg;base64," + base64.b64encode(b).decode()

    data = "const LOCKED=" + json.dumps(locked) + ";\nconst IMG=" + json.dumps(imgs) + ";\n"
    html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "\n</style>")
    html = html.replace('<script src="game.js"></script>', "<script>\n" + data + js + "\n</script>")
    os.makedirs(os.path.join(ROOT, "jogo"), exist_ok=True)
    out = os.path.join(ROOT, "jogo", "index.html")
    open(out, "w", encoding="utf-8").write(html)
    print("ok:", out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    main()
