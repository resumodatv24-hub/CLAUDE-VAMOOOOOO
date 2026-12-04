"""Gera as texturas do Bloco de Comando Vermelho e os ícones dos pacotes.

Uso: python3 ferramentas/gerar_texturas.py   (rodar dentro de playground-do-heitor/)
"""
from pathlib import Path
from PIL import Image

AQUI = Path(__file__).resolve().parent.parent
BLOCOS = AQUI / "PlaygroundDoHeitor_RP" / "textures" / "blocks"

ESCURO = (74, 10, 10)
BASE = (139, 26, 26)
MEDIO = (178, 38, 30)
CLARO = (230, 80, 64)
BRILHO = (255, 170, 150)
PRETO = (30, 8, 8)


def base():
    img = Image.new("RGB", (16, 16), BASE)
    p = img.load()
    for i in range(16):
        for borda in (0, 15):
            p[i, borda] = ESCURO
            p[borda, i] = ESCURO
    for i in range(1, 15):  # luz em cima/esquerda, sombra embaixo/direita
        p[i, 1] = MEDIO
        p[1, i] = MEDIO
        p[i, 14] = ESCURO
        p[14, i] = ESCURO
    return img


def lado():
    img = base()
    p = img.load()
    # trilhas de "circuito"
    for x in range(3, 13):
        p[x, 5] = CLARO
        p[x, 10] = CLARO
    for y in range(5, 11):
        p[3, y] = CLARO
        p[12, y] = CLARO
    for x, y in ((6, 5), (9, 10), (3, 7), (12, 8)):
        p[x, y] = BRILHO
    return img


def frente():
    img = base()
    p = img.load()
    # tela no meio
    for x in range(4, 12):
        for y in range(4, 12):
            p[x, y] = PRETO
    for i in range(4, 12):
        p[i, 4] = CLARO
        p[i, 11] = CLARO
        p[4, i] = CLARO
        p[11, i] = CLARO
    # sinal ">" e cursor "_" na tela
    for x, y in ((6, 6), (7, 7), (6, 8)):
        p[x, y] = BRILHO
    for x in (8, 9):
        p[x, 9] = BRILHO
    return img


def tras():
    img = base()
    p = img.load()
    for x in range(3, 13):
        p[x, 7] = CLARO
        p[x, 8] = MEDIO
    return img


def icone_pacote():
    # bloco em "3D" simples sobre fundo escuro, 16x16 ampliado para 256x256
    img = Image.new("RGB", (16, 16), (25, 22, 30))
    f = frente()
    img.paste(f.resize((12, 12), Image.NEAREST), (2, 2))
    return img.resize((256, 256), Image.NEAREST)


if __name__ == "__main__":
    BLOCOS.mkdir(parents=True, exist_ok=True)
    lado().save(BLOCOS / "cmd_vermelho_lado.png")
    frente().save(BLOCOS / "cmd_vermelho_frente.png")
    tras().save(BLOCOS / "cmd_vermelho_tras.png")
    icone = icone_pacote()
    icone.save(AQUI / "PlaygroundDoHeitor_RP" / "pack_icon.png")
    icone.save(AQUI / "PlaygroundDoHeitor_BP" / "pack_icon.png")
    print("texturas geradas")
