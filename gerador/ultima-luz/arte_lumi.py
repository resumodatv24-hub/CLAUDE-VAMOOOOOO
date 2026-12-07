"""Lumi: heroína original que fica no lugar da GF. Capa de chuva amarela com faixas refletivas,
maria-chiquinhas laranja, galochas roxas e uma lanterna enorme que espanta a Escuridão.
Olha para a frente (flip_x false). Animações: danceLeft/danceRight, sad, cheer, sing*.
"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from arte_base import (GOO, Pen, canvas, corrupt_colors, eye_glow, finish, glitch_slices, goo_blob, paste_rot,
                       polar)

W, H = 700, 700
AX, AY = 350, 530

PAL = dict(skin=(248, 208, 172), skin_dk=(222, 172, 140), hair=(242, 118, 42), hair_dk=(196, 78, 28),
           hair_lt=(255, 160, 80), tie=(150, 90, 210), coat=(255, 206, 52), coat_dk=(222, 160, 30),
           coat_lt=(255, 232, 130), stripe=(214, 222, 236), boot=(136, 82, 196), boot_dk=(98, 56, 150),
           tights=(70, 58, 96), eye=(92, 52, 30), mouth=(140, 40, 50), tongue=(236, 110, 120),
           fl_body=(178, 190, 204), fl_dk=(110, 120, 136), fl_grip=(40, 140, 150), lens=(255, 248, 196),
           freckle=(214, 140, 100), band=(250, 232, 200))


LAST = {}   # posição da lente no último desenho (usada na animação de morte)


def Y(v):
    return AY + v


def flashlight(pen, x, y, ang, pal, lit=0.0):
    """Lanterna: (x, y) = ponto da mão de trás; a cabeça aponta para ang."""
    a0 = polar(x, y, ang, -16)
    a1 = polar(x, y, ang, 70)
    pen.hose([a0, a1], 28, pal['fl_body'])
    for f in (-6, 8, 22):
        p = polar(x, y, ang, f)
        pen.hose([polar(*p, ang, -3), polar(*p, ang, 3)], 30, pal['fl_grip'], ow=2.5)
    hx, hy = polar(x, y, ang, 92)
    # cabeça (trapézio)
    pa = math.radians(ang + 90)
    ux, uy = math.cos(pa), math.sin(pa)
    b0 = polar(x, y, ang, 66)
    pen.poly([(b0[0] + ux * 16, b0[1] + uy * 16), (hx + ux * 28, hy + uy * 28), (hx - ux * 28, hy - uy * 28),
              (b0[0] - ux * 16, b0[1] - uy * 16)], pal['fl_body'])
    pen.poly([(b0[0] + ux * 16, b0[1] + uy * 16), (hx + ux * 28, hy + uy * 28), (hx + ux * 14, hy + uy * 14),
              (b0[0] + ux * 6, b0[1] + uy * 6)], pal['fl_dk'], ow=0)
    lx, ly = polar(hx, hy, ang, 3)
    pen.rot_ellipse(lx, ly, 7, 27, ang, pal['lens'] if lit > 0 else (200, 210, 220), ow=3.5)
    # botão
    bx, by = polar(x, y, ang, 40)
    pen.ellipse(bx + ux * 13, by + uy * 13, 5, 5, (230, 60, 60), ow=2.5)
    return (lx, ly)


def light_glow(img, x, y, ang, amount, reach=110):
    """Brilho + fachinho curto de luz saindo da lente (desenhado no canvas final)."""
    if amount <= 0:
        return img
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = math.radians(ang)
    pa = a + math.pi / 2
    tip = (x + math.cos(a) * reach, y + math.sin(a) * reach)
    w0, w1 = 24, 24 + reach * 0.55
    poly = [(x + math.cos(pa) * w0, y + math.sin(pa) * w0), (tip[0] + math.cos(pa) * w1, tip[1] + math.sin(pa) * w1),
            (tip[0] - math.cos(pa) * w1, tip[1] - math.sin(pa) * w1), (x - math.cos(pa) * w0, y - math.sin(pa) * w0)]
    d.polygon(poly, fill=(255, 246, 190, int(110 * amount)))
    r = 30 + 20 * amount
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 250, 210, int(150 * amount)))
    layer = layer.filter(ImageFilter.GaussianBlur(9))
    return Image.alpha_composite(img, layer)

# ---------------------------------------------------------------- cabeça


def head_layer(eyes='normal', mouth='smile', pal=PAL, puff_dy=0, seed=0):
    """Canvas 320x300; pescoço em (160, 262)."""
    img = canvas(320, 300)
    pen = Pen(img)
    cx, cy = 160, 168
    # maria-chiquinhas (atrás)
    for sx in (-1, 1):
        px, py = cx + sx * 92, cy - 10 + puff_dy * (1 if sx < 0 else 0.6)
        pen.ellipse(px, py, 38, 40, pal['hair'])
        pen.ellipse(px + sx * 8, py + 8, 22, 22, pal['hair_dk'], ow=0)
        pen.ellipse(px - sx * 4, py - 14, 14, 10, pal['hair_lt'], ow=0)
        pen.ellipse(cx + sx * 62, cy - 14, 12, 14, pal['tie'], ow=3)
    pen.hose([(160, 268), (160, 232)], 30, pal['skin'])
    # cabelo de trás + rosto
    pen.ellipse(cx, cy - 6, 76, 72, pal['hair'])
    pen.ellipse(cx, cy + 8, 68, 64, pal['skin'])
    for sx in (-1, 1):
        pen.ellipse(cx + sx * 46, cy + 38, 14, 9, (255, 150, 150), ow=0)
    # franja ondulada
    fr = [(cx + 77 * math.cos(math.pi + math.pi * i / 16), cy - 4 + 78 * math.sin(math.pi + math.pi * i / 16))
          for i in range(17)]
    fr += [(cx + 76, cy + 2), (cx + 60, cy - 14), (cx + 44, cy - 30), (cx + 26, cy - 16), (cx + 6, cy - 34),
           (cx - 12, cy - 18), (cx - 34, cy - 34), (cx - 50, cy - 14), (cx - 64, cy - 22)]
    pen.poly(fr, pal['hair'])
    pen.curve([(cx - 40, cy - 66), (cx - 10, cy - 78), (cx + 24, cy - 72)], 4, pal['hair_lt'])
    # olhos
    ey = cy + 14
    for sx in (-1, 1):
        ex = cx + sx * 28
        if eyes == 'corrupt':
            pen.ellipse(ex, ey, 17, 20, GOO, ow=0)
            pen.ellipse(ex, ey - 2, 12, 15, (255, 255, 255), ow=0)
            pen.hose([(ex, ey + 16), (ex + sx * 2, ey + 40)], 6, GOO, ow=0)
        elif eyes == 'closed':
            pen.curve([(ex - 14, ey + 4), (ex, ey - 8), (ex + 14, ey + 4)], 4)
        elif eyes == 'wide':
            pen.ellipse(ex, ey, 17, 20, (255, 255, 255), ow=3.5)
            pen.ellipse(ex, ey + 2, 6, 7, pal['eye'], ow=0)
            pen.curve([(ex - 14, ey - 30), (ex, ey - 36), (ex + 14, ey - 30)], 3)
        else:
            pen.ellipse(ex, ey, 16, 19, (255, 255, 255), ow=3.5)
            pen.ellipse(ex + 2, ey + 3, 10, 13, pal['eye'], ow=0)
            pen.ellipse(ex + 2, ey + 4, 5, 6, (30, 18, 14), ow=0)
            pen.ellipse(ex - 3, ey - 3, 4, 4, (255, 255, 255), ow=0)
            if eyes == 'sad':
                pen.line([(ex - sx * 14, ey - 24), (ex + sx * 10, ey - 32)], 3.5)
            elif eyes == 'determined':
                pen.line([(ex - sx * 14, ey - 32), (ex + sx * 12, ey - 24)], 3.5)
            else:
                pen.curve([(ex - 12, ey - 28), (ex, ey - 32), (ex + 12, ey - 28)], 3)
    # sardas, nariz, curativo
    for k in range(3):
        pen.ellipse(cx + 38 + k * 7, cy + 34 + (k % 2) * 4, 1.8, 1.8, pal['freckle'], ow=0)
    pen.curve([(cx - 3, cy + 34), (cx + 2, cy + 38), (cx + 6, cy + 34)], 2.5)
    pen.poly([(cx - 62, cy + 44), (cx - 40, cy + 38), (cx - 37, cy + 48), (cx - 59, cy + 54)], pal['band'], ow=2.5)
    # boca
    mx, my = cx + 2, cy + 50
    if mouth == 'open':
        pen.ellipse(mx, my + 2, 12, 10, pal['mouth'], ow=3)
        pen.ellipse(mx, my + 7, 7, 4, pal['tongue'], ow=0)
    elif mouth == 'wide':
        pen.poly([(mx - 20, my - 6), (mx + 20, my - 6), (mx + 10, my + 16), (mx - 10, my + 16)], pal['mouth'], ow=3)
        pen.ellipse(mx, my + 10, 9, 5, pal['tongue'], ow=0)
    elif mouth == 'o':
        pen.ellipse(mx, my + 4, 8, 10, pal['mouth'], ow=3)
    elif mouth == 'worried':
        pen.curve([(mx - 12, my + 6), (mx - 4, my), (mx + 4, my + 4), (mx + 12, my - 2)], 3)
    elif mouth == 'corrupt':
        pen.poly([(mx - 22, my - 6), (mx + 22, my - 6), (mx + 14, my + 16), (mx - 14, my + 16)], GOO, ow=3)
        pts = [(mx - 18 + i * 6, my + (8 if i % 2 else -2)) for i in range(7)]
        pen.line(pts, 2.5, (240, 240, 250))
    else:
        pen.curve([(mx - 12, my), (mx, my + 8), (mx + 12, my)], 3.2)
    return img

# ---------------------------------------------------------------- poses


# body: (dx, dy); tilt da cabeça; fl: (mão de trás rel. ao centro do peito, ângulo da lanterna, luz);
# arms: 'both' segura com as duas mãos, 'up' ergue com uma e a outra acena
POSES = {
    'danceL0': dict(body=(-6, 0), tilt=5, lean=2, fl=((-28, 40), -128, 0), arms='both', puff=0),
    'danceL1': dict(body=(-10, 4), tilt=7, lean=3, fl=((-32, 44), -132, 0), arms='both', puff=6),
    'danceL2': dict(body=(-8, 8), tilt=6, lean=3, fl=((-30, 48), -130, 0), arms='both', puff=10),
    'danceR0': dict(body=(6, 0), tilt=-5, lean=-2, fl=((28, 40), -52, 0), arms='both', puff=0),
    'danceR1': dict(body=(10, 4), tilt=-7, lean=-3, fl=((32, 44), -48, 0), arms='both', puff=6),
    'danceR2': dict(body=(8, 8), tilt=-6, lean=-3, fl=((30, 48), -50, 0), arms='both', puff=10),
    'left': dict(body=(-10, 2), tilt=6, lean=5, fl=((-50, 30), 186, 1), arms='both', puff=2),
    'down': dict(body=(0, 26), tilt=-2, lean=0, fl=((-10, 56), 100, 1), arms='both', puff=12),
    'up': dict(body=(0, -8), tilt=-8, lean=0, fl=((62, -36), -80, 1), arms='both', puff=-4),
    'right': dict(body=(10, 2), tilt=-6, lean=-5, fl=((50, 30), -6, 1), arms='both', puff=2),
    'sad': dict(body=(0, 10), tilt=8, lean=0, fl=((0, 60), -96, 0), arms='hug', puff=12),
    'cheer': dict(body=(0, -10), tilt=-6, lean=0, fl=((58, -66), -72, 1), arms='up', puff=-6),
    'scared': dict(body=(-4, 6), tilt=-4, lean=2, fl=((-20, 36), -150, 0), arms='both', puff=4),
}


def draw_lumi(pose='danceL0', eyes=None, mouth=None, corrupt=0.0, seed=0, pal=PAL, lit=None, goo_seed=9):
    P = POSES[pose]
    eyes = eyes or {'sad': 'sad', 'cheer': 'closed', 'scared': 'wide'}.get(pose, 'normal')
    mouth = mouth or {'sad': 'worried', 'cheer': 'wide', 'scared': 'o'}.get(pose, 'smile')
    lit = P['fl'][2] if lit is None else lit
    img = canvas(W, H)
    pen = Pen(img)
    bx, by = P['body']
    chest = (AX + bx, Y(-200) + by)
    hem_y = Y(-92) + by * 0.4
    shL, shR = (chest[0] - 44, chest[1] + 8), (chest[0] + 44, chest[1] + 8)
    # pernas e galochas
    for sx in (-1, 1):
        fx = AX + sx * 30
        pen.hose([(fx + bx * 0.3, hem_y - 6), (fx, Y(-46))], 20, pal['tights'])
        pen.poly([(fx - 22, Y(-60)), (fx + 22, Y(-60)), (fx + 24, Y(-8)), (fx + sx * 34, Y(-6)), (fx + sx * 36, Y(0)),
                  (fx - 26, Y(0)), (fx - 24, Y(-8))], pal['boot'])
        pen.rect(fx - 26, Y(-8), fx + 36 * (sx > 0) + 24 * (sx < 0), Y(0), pal['boot_dk'], ow=2.5)
        pen.line([(fx - 20, Y(-50)), (fx + 20, Y(-50))], 2.5)
    # capa de chuva (trapézio)
    coat = [(shL[0] - 4, shL[1] - 12), (shR[0] + 4, shR[1] - 12), (AX + bx * 0.5 + 80, hem_y),
            (AX + bx * 0.5 - 80, hem_y)]
    pen.poly(coat, pal['coat'])
    pen.poly([(shR[0] - 6, shR[1] - 4), (shR[0] + 2, shR[1] - 8), (AX + bx * 0.5 + 76, hem_y - 3),
              (AX + bx * 0.5 + 50, hem_y - 3)], pal['coat_dk'], ow=0)
    sy = hem_y - 20
    pen.poly([(AX + bx * 0.5 - 75, sy - 6), (AX + bx * 0.5 + 75, sy - 6), (AX + bx * 0.5 + 77, sy + 6),
              (AX + bx * 0.5 - 77, sy + 6)], pal['stripe'], ow=2.5)
    for k in range(3):
        pen.ellipse(chest[0] + 2 + bx * 0.15 * k, chest[1] + 22 + k * 30, 5, 5, pal['coat_dk'], ow=2.5)
    pen.line([(chest[0] - 2, chest[1] + 6), (AX + bx * 0.5 - 2, hem_y - 26)], 2.5)
    # gola
    for sx in (-1, 1):
        pen.poly([(chest[0], chest[1] - 4), (chest[0] + sx * 30, chest[1] - 14), (chest[0] + sx * 22, chest[1] + 16)],
                 pal['coat_lt'], ow=3)
    # cabeça
    head = head_layer(eyes, mouth, pal, P['puff'], seed)
    paste_rot(img, head, (160, 262), (chest[0], chest[1] - 2), P['tilt'], 1.0)
    # braços + lanterna
    (gx, gy), ang, _ = P['fl']
    grip = (chest[0] + gx, chest[1] + 40 + gy)
    front = polar(*grip, ang, 26)
    if P['arms'] == 'up':
        # lanterna erguida com a mão direita, mão esquerda acenando
        pen.hose([shL, (shL[0] - 34, shL[1] + 20), (shL[0] - 54, shL[1] - 26)], 20, pal['coat'])
        pen.ellipse(shL[0] - 56, shL[1] - 34, 13, 13, pal['skin'])
        lens = flashlight(pen, grip[0], grip[1], ang, pal, lit)
        pen.hose([shR, (shR[0] + 26, shR[1] - 30), grip], 20, pal['coat'])
        pen.ellipse(grip[0], grip[1], 13, 13, pal['skin'])
    else:
        hug = P['arms'] == 'hug'
        hands = []
        for sh, hd in ((shL, grip if not hug else (grip[0] - 18, grip[1] - 10)),
                       (shR, front if not hug else (grip[0] + 18, grip[1] - 30))):
            mid = ((sh[0] + hd[0]) / 2 + (sh[0] - chest[0]) * 0.35, (sh[1] + hd[1]) / 2 + 10)
            pen.hose([sh, mid, hd], 20, pal['coat'])
            pen.hose([polar(*hd, math.degrees(math.atan2(hd[1] - mid[1], hd[0] - mid[0])), -10), hd], 22,
                     pal['stripe'], ow=2.5)
            hands.append(hd)
        lens = flashlight(pen, grip[0], grip[1], ang, pal, lit)
        for hd in hands:
            pen.ellipse(hd[0], hd[1], 13, 12, pal['skin'])
    if corrupt > 0:
        rng = np.random.default_rng(goo_seed)
        for gx2, gy2, r in ((chest[0] - 50, chest[1] - 130, 34), (chest[0] + 30, chest[1] + 50, 26),
                            (AX - 30, AY - 40, 18)):
            goo_blob(pen, gx2, gy2, r * (0.6 + 0.4 * corrupt), rng, drips=2)
    im = finish(img)
    if P['lean']:
        im = im.rotate(P['lean'], resample=Image.BICUBIC, center=(AX, AY))
        lx, ly = lens[0] - AX, lens[1] - AY
        a = math.radians(-P['lean'])
        lens = (AX + lx * math.cos(a) - ly * math.sin(a), AY + lx * math.sin(a) + ly * math.cos(a))
        ang -= P['lean']
    if corrupt > 0:
        im = corrupt_colors(im, corrupt)
        im = eye_glow(im)
        im = glitch_slices(im, corrupt, seed)
    elif lit:
        im = light_glow(im, lens[0], lens[1], ang, lit)
    LAST['lens'], LAST['ang'] = lens, ang
    return im
