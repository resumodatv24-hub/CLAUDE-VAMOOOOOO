"""Gera as fotos "antigas" do jogo (cenas simples desenhadas por código,
envelhecidas com grão, vinheta, riscos e tom sépia).

Uso: python3 tools/gen_images.py   (grava em src/img/)
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "src", "img")
W, H = 800, 560
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def caesar(txt, k):
    out = []
    for ch in txt:
        if "A" <= ch <= "Z":
            out.append(chr((ord(ch) - 65 + k) % 26 + 65))
        else:
            out.append(ch)
    return "".join(out)


def age(img, seed, tone=(1.0, 0.86, 0.66), fade=0.12, grain=16, blur=1.1):
    """Envelhece uma imagem em tons de cinza (L) e devolve RGB."""
    rnd = random.Random(seed)
    img = img.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img).astype(np.float32) / 255.0
    rng = np.random.default_rng(seed)
    # grão
    a = a + rng.normal(0, grain / 255.0, a.shape)
    # vinheta
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    a = a * (1 - 0.55 * np.clip(d - 0.35, 0, 1) ** 1.4)
    # desbotado
    a = a * (1 - fade) + fade * 0.55
    a = np.clip(a, 0, 1)
    rgb = np.stack([a * tone[0], a * tone[1], a * tone[2]], axis=-1)
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB")
    # riscos e poeira
    dr = ImageDraw.Draw(im)
    for _ in range(rnd.randint(4, 9)):
        x = rnd.randint(0, W)
        c = rnd.randint(170, 230)
        dr.line([(x, rnd.randint(0, H // 2)), (x + rnd.randint(-12, 12), rnd.randint(H // 2, H))],
                fill=(c, int(c * .9), int(c * .75)), width=1)
    for _ in range(rnd.randint(60, 120)):
        x, y = rnd.randint(0, W), rnd.randint(0, H)
        r = rnd.choice([1, 1, 1, 2])
        c = rnd.choice([20, 30, 210, 230])
        dr.ellipse([x, y, x + r, y + r], fill=(c, int(c * .9), int(c * .75)))
    # borda branca de foto antiga
    framed = Image.new("RGB", (W + 24, H + 24), (226, 218, 198))
    framed.paste(im, (12, 12))
    return framed


def hills(dr, base, amp, shade, seed):
    rnd = random.Random(seed)
    pts = [(0, H)]
    ph = rnd.random() * 6
    for x in range(0, W + 20, 20):
        y = base - amp * (0.6 * math.sin(x / 130 + ph) + 0.4 * math.sin(x / 47 + ph * 2))
        pts.append((x, y))
    pts.append((W, H))
    dr.polygon(pts, fill=shade)


def sky(img, top, bottom):
    dr = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        dr.line([(0, y), (W, y)], fill=int(top + (bottom - top) * t))
    return dr


def church(dr, cx, base, s=1.0, shade=40, window=200):
    w = 150 * s
    dr.rectangle([cx - w / 2, base - 170 * s, cx + w / 2, base], fill=shade)
    dr.polygon([(cx - w / 2 - 6, base - 170 * s), (cx, base - 230 * s), (cx + w / 2 + 6, base - 170 * s)], fill=shade)
    # torre
    tw = 52 * s
    dr.rectangle([cx - tw / 2, base - 330 * s, cx + tw / 2, base - 170 * s], fill=shade - 6)
    dr.polygon([(cx - tw / 2 - 4, base - 330 * s), (cx, base - 400 * s), (cx + tw / 2 + 4, base - 330 * s)], fill=shade - 6)
    dr.line([(cx, base - 400 * s), (cx, base - 432 * s)], fill=shade - 6, width=max(2, int(4 * s)))
    dr.line([(cx - 12 * s, base - 420 * s), (cx + 12 * s, base - 420 * s)], fill=shade - 6, width=max(2, int(4 * s)))
    # janela do sino
    dr.rectangle([cx - 14 * s, base - 300 * s, cx + 14 * s, base - 262 * s], fill=window)
    dr.ellipse([cx - 9 * s, base - 292 * s, cx + 9 * s, base - 270 * s], fill=shade - 20)
    # porta e janelas
    dr.rectangle([cx - 22 * s, base - 80 * s, cx + 22 * s, base], fill=shade - 25)
    dr.ellipse([cx - 22 * s, base - 102 * s, cx + 22 * s, base - 58 * s], fill=shade - 25)
    for dx in (-50, 50):
        dr.rectangle([cx + dx * s - 9 * s, base - 140 * s, cx + dx * s + 9 * s, base - 100 * s], fill=window - 40)


def house(dr, x, base, w, h, shade, roof):
    dr.rectangle([x, base - h, x + w, base], fill=shade)
    dr.polygon([(x - 6, base - h), (x + w / 2, base - h - w * 0.35), (x + w + 6, base - h)], fill=roof)
    dr.rectangle([x + w * .2, base - h * .55, x + w * .38, base - h * .2], fill=shade - 30)
    dr.rectangle([x + w * .6, base - h * .45, x + w * .78, base], fill=shade - 35)


def person(dr, x, base, h, shade):
    head = h * 0.13
    dr.ellipse([x - head / 2, base - h, x + head / 2, base - h + head], fill=shade)
    dr.polygon([(x - h * .13, base - h + head * 1.1), (x + h * .13, base - h + head * 1.1),
                (x + h * .16, base - h * .45), (x - h * .16, base - h * .45)], fill=shade)
    dr.rectangle([x - h * .1, base - h * .46, x - h * .02, base], fill=shade)
    dr.rectangle([x + h * .02, base - h * .46, x + h * .1, base], fill=shade)


def tree(dr, x, base, h, shade):
    dr.rectangle([x - 4, base - h * .45, x + 4, base], fill=shade)
    dr.ellipse([x - h * .28, base - h, x + h * .28, base - h * .4], fill=shade)


# ---------------------------------------------------------------- cenas

def estudio():
    img = Image.new("L", (W, H), 150)
    dr = ImageDraw.Draw(img)
    dr.rectangle([0, 0, W, 330], fill=170)
    dr.rectangle([0, 330, W, H], fill=95)
    # janela com antena lá fora
    dr.rectangle([480, 60, 740, 250], fill=210)
    dr.line([(610, 60), (610, 250)], fill=120, width=6)
    dr.line([(480, 155), (740, 155)], fill=120, width=6)
    for i in range(8):
        y = 230 - i * 22
        dr.line([(690 - i * 2, y), (700 + i * 2, y - 20)], fill=150, width=2)
    dr.line([(700, 70), (690, 240)], fill=140, width=3)
    # mesa e mesa de som
    dr.rectangle([40, 330, 640, 380], fill=70)
    dr.rectangle([140, 290, 460, 335], fill=55)
    for i in range(14):
        dr.rectangle([155 + i * 21, 298, 165 + i * 21, 325], fill=120 + (i % 3) * 25)
    # microfone
    dr.line([(560, 330), (560, 230)], fill=40, width=6)
    dr.line([(560, 230), (500, 200)], fill=40, width=5)
    dr.rounded_rectangle([470, 170, 515, 225], 18, fill=30)
    # cartaz
    dr.rectangle([60, 70, 300, 230], fill=200)
    f = ImageFont.truetype(FONT_BOLD, 54)
    dr.text((86, 92), "87,9", fill=60, font=f)
    f2 = ImageFont.truetype(FONT_BOLD, 22)
    dr.text((84, 170), "PEDRA FUNDA", fill=80, font=f2)
    return age(img, 11, tone=(1.0, 0.93, 0.82), fade=.08, grain=12)


def equipe():
    img = Image.new("L", (W, H), 160)
    dr = sky(img, 175, 135)
    dr.rectangle([0, 380, W, H], fill=110)
    dr.rectangle([90, 120, 710, 380], fill=150)
    dr.rectangle([120, 150, 680, 230], fill=185)
    f = ImageFont.truetype(FONT_BOLD, 40)
    dr.text((170, 165), "RÁDIO PEDRA FUNDA", fill=95, font=f)
    xs = [180, 280, 380, 480, 600]
    for i, x in enumerate(xs):
        person(dr, x, 470, 250 - (i % 2) * 14, 45 + i * 6)
    # um rosto riscado à mão (o Lúcio)
    dr.line([(586, 222), (616, 248)], fill=225, width=4)
    dr.line([(614, 220), (586, 250)], fill=225, width=4)
    return age(img, 12, tone=(1.0, 0.92, 0.8), fade=.1)


def represa():
    img = Image.new("L", (W, H), 150)
    dr = sky(img, 190, 150)
    hills(dr, 230, 40, 115, 3)
    hills(dr, 270, 25, 95, 4)
    dr.rectangle([0, 290, W, H], fill=118)
    # reflexos
    rnd = random.Random(5)
    for _ in range(140):
        y = rnd.randint(295, H)
        x = rnd.randint(0, W)
        dr.line([(x, y), (x + rnd.randint(10, 60), y)], fill=rnd.choice([130, 140, 105]))
    # a ponta da torre aparecendo na água
    dr.polygon([(402, 292), (411, 262), (420, 292)], fill=78)
    dr.line([(411, 262), (411, 248)], fill=78, width=2)
    dr.line([(405, 254), (417, 254)], fill=78, width=2)
    # guarda-corpo do mirante
    dr.rectangle([0, 470, W, 480], fill=50)
    for x in range(0, W, 60):
        dr.rectangle([x, 470, x + 7, H], fill=50)
    return age(img, 13, tone=(0.95, 0.95, 0.9), fade=.15)


def praca():
    img = Image.new("L", (W, H), 160)
    dr = sky(img, 200, 165)
    hills(dr, 260, 30, 140, 7)
    church(dr, 400, 430, s=0.75, shade=95, window=170)
    house(dr, 40, 440, 130, 110, 120, 80)
    house(dr, 600, 440, 150, 100, 130, 85)
    dr.rectangle([0, 430, W, H], fill=135)
    for x in (210, 600 - 20):
        tree(dr, x, 450, 150, 70)
    for i, x in enumerate([150, 260, 330, 470, 520, 690]):
        person(dr, x, 520 - (i % 3) * 8, 95 + (i % 2) * 12, 55 + i * 5)
    # varal de bandeirinhas
    for i in range(20):
        x = 30 + i * 37
        y = 300 + 18 * math.sin(i / 3)
        dr.polygon([(x, y), (x + 14, y), (x + 7, y + 14)], fill=110 + (i % 3) * 30)
    return age(img, 21, fade=.16)


def celeste():
    img = Image.new("L", (W, H), 140)
    dr = ImageDraw.Draw(img)
    dr.rectangle([0, 0, W, H], fill=120)
    # parede de madeira
    for x in range(0, W, 46):
        dr.line([(x, 0), (x, 360)], fill=100, width=2)
    dr.rectangle([0, 360, W, H], fill=80)
    # aparelho valvulado
    dr.rectangle([470, 180, 720, 360], fill=60)
    for i in range(3):
        dr.ellipse([495 + i * 72, 220, 545 + i * 72, 270], fill=140)
    dr.rectangle([495, 300, 700, 330], fill=150)
    # mulher sentada ao microfone
    dr.ellipse([250, 130, 330, 220], fill=40)          # cabeça
    dr.ellipse([232, 110, 350, 200], fill=35)          # cabelo
    dr.polygon([(215, 360), (230, 240), (290, 215), (350, 240), (360, 360)], fill=45)
    dr.line([(380, 360), (380, 250)], fill=30, width=6)
    dr.rounded_rectangle([355, 205, 395, 255], 14, fill=25)
    # cruz na parede (rádio da paróquia)
    dr.rectangle([100, 60, 110, 130], fill=70)
    dr.rectangle([82, 80, 128, 90], fill=70)
    dr.rectangle([0, 360, W, 380], fill=65)
    return age(img, 22, fade=.14)


def igreja():
    img = Image.new("L", (W, H), 150)
    dr = sky(img, 120, 85)
    church(dr, 400, 470, s=1.05, shade=70, window=150)
    # escadaria na sombra (faixa bem escura embaixo)
    dr.rectangle([0, 470, W, H], fill=20)
    for i in range(4):
        dr.line([(120 - i * 25, 470 + i * 20), (680 + i * 25, 470 + i * 20)], fill=24, width=2)
    tree(dr, 110, 480, 220, 45)
    tree(dr, 700, 480, 200, 42)
    im = age(img, 23, tone=(1.0, 0.88, 0.7), fade=.04, grain=6)
    # escurece a faixa de baixo até quase preto e escreve a mensagem escondida
    a = np.asarray(im).astype(np.int16)
    band = slice(12 + 478, 12 + H - 6)
    a[band, 12:12 + W] = np.clip(a[band, 12:12 + W] * 0.25, 0, 255).astype(np.int16)
    base = np.array([11, 9, 7], dtype=np.int16)
    a[band, 12:12 + W] = base
    rng = np.random.default_rng(7)
    a[band, 12:12 + W] += rng.integers(0, 2, a[band, 12:12 + W].shape).astype(np.int16)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT_BOLD, 30)
    l1 = caesar("SINTONIZE NOVENTA", 3)
    l2 = caesar("E OITO PONTO SETE", 3)
    for i, line in enumerate((l1, l2)):
        tw = dr.textlength(line, font=f)
        dr.text(((W + 24 - tw) / 2, 494 + i * 34), line, fill=(16, 13, 10), font=f)
    return im


def barragem():
    img = Image.new("L", (W, H), 60)
    dr = sky(img, 40, 70)
    hills(dr, 250, 35, 30, 9)
    dr.polygon([(0, 300), (W, 260), (W, 420), (0, 440)], fill=95)  # muro
    for i in range(6):
        x = 90 + i * 115
        dr.rectangle([x, 300 - i * 6, x + 55, 420 - i * 4], fill=55)
    dr.rectangle([0, 430, W, H], fill=45)
    rnd = random.Random(9)
    for _ in range(90):
        y = rnd.randint(440, H)
        x = rnd.randint(0, W)
        dr.line([(x, y), (x + rnd.randint(10, 50), y)], fill=rnd.choice([60, 70]))
    # holofotes
    for x in (120, 690):
        dr.ellipse([x - 6, 255, x + 6, 267], fill=230)
    return age(img, 24, tone=(0.9, 0.92, 0.95), fade=.05, grain=18)


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = {
        "estudio2003": estudio, "equipe2003": equipe, "represa2005": represa,
        "praca1987": praca, "celeste1987": celeste, "igreja1987": igreja, "barragem1987": barragem,
    }
    for name, fn in jobs.items():
        im = fn()
        q = 95 if name == "igreja1987" else 80
        im.save(os.path.join(OUT, name + ".jpg"), quality=q, subsampling=0 if q == 95 else 2, optimize=True)
        print(name, os.path.getsize(os.path.join(OUT, name + ".jpg")) // 1024, "KB")


if __name__ == "__main__":
    main()
