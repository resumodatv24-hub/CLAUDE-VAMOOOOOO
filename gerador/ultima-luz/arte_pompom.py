"""Pompom: coelho mascote de um programa infantil (personagem original), já tocado pela Escuridão.
'pompom' = parcialmente corrompido; 'pompom-corrompido' = tomado pela Escuridão.
Olha para a DIREITA (flip_x false).
"""
import math

import numpy as np
from PIL import Image

from arte_base import (GOO, GOO_HI, Pen, canvas, corrupt_colors, eye_glow, finish, glitch_blocks, glitch_slices,
                       goo_blob, paste_rot, polar)

W, H = 760, 820
AX, AY = 380, 788

PAL = dict(fur=(124, 192, 238), fur_dk=(86, 150, 206), fur_lt=(176, 222, 250), white=(250, 250, 246),
           white_dk=(214, 220, 228), pink=(255, 154, 186), pink_dk=(226, 110, 150), over=(255, 210, 70),
           over_dk=(222, 168, 40), star=(236, 60, 70), shoe=(230, 64, 70), shoe_dk=(176, 40, 50), sole=(250, 246, 236),
           eye=(26, 20, 36), mouth=(120, 30, 50), tongue=(240, 110, 130), scarf=(236, 60, 70))


def Y(v):
    return AY + v


def glove(pen, x, y, ang, pal, kind='fist'):
    """Luva branca de desenho: palma redonda + 3 dedinhos (ou apontando)."""
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    pen.ellipse(x - ux * 4, y - uy * 4, 18, 18, pal['white_dk'])
    cx, cy = x + ux * 18, y + uy * 18
    if kind == 'point':
        pen.hose([(cx, cy), (cx + ux * 40, cy + uy * 40)], 14, pal['white'], ow=4)
    elif kind == 'open':
        for k in (-1, 0, 1):
            pen.hose([(cx, cy), (cx + ux * 28 + px * k * 16, cy + uy * 28 + py * k * 16)], 12, pal['white'], ow=4)
    pen.ellipse(cx, cy, 24, 21, pal['white'])
    if kind == 'fist':
        for k in (-1, 0, 1):
            pen.line([(cx + px * k * 10 + ux * 6, cy + py * k * 10 + uy * 6),
                      (cx + px * k * 10 + ux * 18, cy + py * k * 10 + uy * 18)], 2.4)
    pen.ellipse(x, y, 16, 11, pal['white'], ow=3.5)


def ear(img, cx, cy, ang, pal, torn=False, goo=0.0, rng=None):
    layer = canvas(200, 300)
    pen = Pen(layer)
    if torn:
        pts = []
        for i in range(25):
            t = math.pi * 0.15 + math.pi * 1.7 * i / 24
            pts.append((100 + 34 * math.sin(t), 190 - 110 * math.cos(t) * (0.75 if math.cos(t) > 0 else 1)))
        pts += [(80, 120), (96, 104), (110, 126), (124, 108)]
        pen.poly(pts, pal['fur'])
    else:
        pen.ellipse(100, 160, 34, 112, pal['fur'])
    pen.ellipse(100, 172, 18, 84 if not torn else 50, pal['pink'], ow=0)
    if goo > 0:
        goo_blob(pen, 100, 70 if not torn else 120, 36, rng, drips=2, drip_len=(30, 70))
    paste_rot(img, layer, (100, 270), (cx, cy), ang)


def head_layer(eyes='normal', mouth='smile', pal=PAL, goo=0.0, seed=0, ear_tilt=0):
    """Canvas 420x520; pescoço em (200, 470)."""
    img = canvas(420, 520)
    pen = Pen(img)
    rng = np.random.default_rng(seed + 31)
    cx, cy = 200, 330
    full = goo >= 0.9
    # orelhas
    ear(img, cx - 46, cy - 48, 18 + ear_tilt * 0.6, pal, goo=goo if full else 0, rng=rng)
    ear(img, cx + 30, cy - 58, -12 - ear_tilt, pal, torn=full, goo=goo, rng=rng)
    pen = Pen(img)
    pen.hose([(200, 470), (200, 420)], 60, pal['fur'])
    # crânio
    pen.ellipse(cx, cy, 102, 90, pal['fur'])
    pen.curve([(cx - 70, cy - 50), (cx - 30, cy - 80), (cx + 20, cy - 82)], 5, pal['fur_lt'])
    # focinho
    pen.ellipse(cx + 48, cy + 34, 56, 40, pal['white'])
    pen.ellipse(cx + 94, cy + 22, 14, 9, pal['pink'], ow=0)
    # olhos (de trás e da frente)
    ey = cy - 18
    for ex, rx, back in ((cx + 18, 20, True), (cx + 66, 17, False)):
        if eyes == 'corrupt' or (back and goo > 0):
            pen.ellipse(ex, ey, rx + 2, 31, GOO, ow=4)
            pen.ellipse(ex + 2, ey - 2, rx * 0.6, 20, (255, 255, 255), ow=0)
            pen.hose([(ex, ey + 26), (ex + 2, ey + 52 + rng.uniform(0, 20))], 8, GOO, ow=0)
            continue
        if eyes == 'closed':
            pen.curve([(ex - 16, ey + 4), (ex, ey - 12), (ex + 16, ey + 4)], 4.5)
            continue
        pen.ellipse(ex, ey, rx, 30, pal['white'], ow=4)
        px = ex + (7 if eyes != 'left' else -6)
        py = ey + (4 if eyes != 'up' else -10) + (8 if eyes == 'down' else 0)
        pen.ellipse(px, py, 9, 14, pal['eye'], ow=0)
        pen.ellipse(px + 2, py - 6, 3.5, 4.5, (255, 255, 255), ow=0)
    if eyes in ('angry', 'corrupt'):
        pen.line([(cx + 2, ey - 44), (cx + 34, ey - 32)], 5)
        pen.line([(cx + 52, ey - 32), (cx + 82, ey - 44)], 5)
    else:
        pen.curve([(cx + 4, ey - 44), (cx + 18, ey - 52), (cx + 32, ey - 46)], 4)
        pen.curve([(cx + 54, ey - 46), (cx + 66, ey - 52), (cx + 80, ey - 44)], 4)
    # nariz
    pen.poly([(cx + 84, cy + 8), (cx + 108, cy + 6), (cx + 98, cy + 22)], pal['pink_dk'], ow=3.5)
    # boca e dentões
    mx, my = cx + 76, cy + 42
    if mouth in ('open', 'wide'):
        big = mouth == 'wide'
        pen.poly([(mx - 30, my - 6), (mx + 22, my - 6), (mx + 16, my + (34 if big else 24)), (mx - 22, my + (34 if big else 24))],
                 pal['mouth'], ow=4)
        pen.ellipse(mx - 4, my + (24 if big else 16), 14, 7, pal['tongue'], ow=0)
        pen.rect(mx - 10, my - 6, mx + 8, my + 8, pal['white'], ow=3)
        pen.line([(mx - 1, my - 6), (mx - 1, my + 8)], 2.5)
    elif mouth == 'grin':
        pts = [(mx - 50, my - 8), (mx + 30, my - 14), (mx + 20, my + 34), (mx - 40, my + 30)]
        pen.poly(pts, GOO, ow=4)
        teeth = [(mx - 46, my - 6 + (12 if i % 2 else 0)) for i in range(1)]
        for i in range(9):
            tx = mx - 44 + i * 8.5
            pen.poly([(tx, my - 8), (tx + 8, my - 8), (tx + 4, my + 6)], (240, 240, 250), ow=0)
            pen.poly([(tx + 2, my + 30), (tx + 10, my + 30), (tx + 6, my + 18)], (240, 240, 250), ow=0)
        del teeth
    elif mouth == 'sad':
        pen.curve([(mx - 26, my + 12), (mx - 6, my), (mx + 14, my + 10)], 4)
        pen.rect(mx - 10, my + 4, mx + 6, my + 16, pal['white'], ow=3)
    else:
        pen.curve([(mx - 30, my - 2), (mx - 6, my + 14), (mx + 20, my - 4)], 4)
        pen.rect(mx - 10, my + 6, mx + 8, my + 20, pal['white'], ow=3)
        pen.line([(mx - 1, my + 6), (mx - 1, my + 20)], 2.5)
    # bochecha
    pen.ellipse(cx + 22, cy + 34, 16, 10, pal['pink'], ow=0)
    if goo > 0:
        goo_blob(pen, cx - 50, cy - 70, 40 + 30 * full, rng, drips=3 if full else 2, drip_len=(30, 90))
        if full:
            goo_blob(pen, cx - 70, cy + 20, 40, rng, drips=2, drip_len=(30, 70))
            goo_blob(pen, cx + 40, cy - 80, 26, rng, drips=1)
    return img

# ---------------------------------------------------------------- poses


# body (dx, dy), lean, tilt, ear tilt, braço de trás/da frente: (cotovelo, mão, ângulo, luva)
POSES = {
    'idle0': dict(body=(0, 0), lean=0, tilt=0, ears=0, armB=((-30, 70), (-24, 136), 90, 'fist'),
                  armF=((26, 70), (24, 136), 90, 'fist')),
    'idle1': dict(body=(0, 6), lean=0, tilt=-2, ears=4, armB=((-32, 72), (-26, 134), 90, 'fist'),
                  armF=((28, 72), (26, 134), 90, 'fist')),
    'idle2': dict(body=(0, 12), lean=0, tilt=-3, ears=9, armB=((-34, 74), (-28, 130), 92, 'fist'),
                  armF=((30, 74), (28, 130), 88, 'fist')),
    'left': dict(body=(-16, 4), lean=7, tilt=8, ears=-12, armB=((-70, 26), (-140, 6), 186, 'point'),
                 armF=((20, 70), (10, 128), 100, 'fist')),
    'down': dict(body=(0, 40), lean=0, tilt=-10, ears=18, armB=((-50, 60), (-70, 120), 110, 'open'),
                 armF=((40, 60), (64, 118), 70, 'open')),
    'up': dict(body=(0, -14), lean=-2, tilt=-10, ears=-6, armB=((-30, 70), (-24, 132), 90, 'fist'),
               armF=((30, -40), (40, -110), -84, 'point')),
    'right': dict(body=(16, 2), lean=-7, tilt=-6, ears=-10, armB=((-30, 70), (-30, 130), 90, 'fist'),
                  armF=((66, 22), (136, 8), -6, 'point')),
    'hey': dict(body=(0, -8), lean=0, tilt=-4, ears=-8, armB=((-50, -30), (-70, -100), -110, 'open'),
                armF=((50, -30), (70, -100), -70, 'open')),
}


def draw_pompom(pose='idle0', eyes='normal', mouth='smile', goo=0.35, seed=0, pal=PAL, slices=None):
    P = POSES[pose]
    full = goo >= 0.9
    img = canvas(W, H)
    pen = Pen(img)
    rng = np.random.default_rng(seed + 5)
    bx, by = P['body']
    hip = (AX + bx * 0.5, Y(-130) + by * 0.6)
    chest = (AX + bx, Y(-290) + by)
    shB, shF = (chest[0] - 76, chest[1] + 10), (chest[0] + 70, chest[1] + 12)
    # rabinho de pompom
    for k in range(7):
        a = 2 * math.pi * k / 7
        pen.ellipse(hip[0] - 96 + math.cos(a) * 12, hip[1] - 50 + math.sin(a) * 12, 22, 22, pal['white'], ow=4)
    pen.ellipse(hip[0] - 96, hip[1] - 50, 26, 26, pal['white'], ow=0)
    # braço de trás
    (eb, hb, ab, kb) = P['armB']
    elb, hdb = (shB[0] + eb[0], shB[1] + eb[1]), (shB[0] + hb[0], shB[1] + hb[1])
    pen.hose([shB, elb, hdb], 28, pal['fur'])
    glove(pen, hdb[0], hdb[1], ab, pal, kb)
    # pernas + sapatões
    for sx in (-1, 1):
        fx = AX + sx * 44
        pen.hose([(hip[0] + sx * 34, hip[1]), (fx, Y(-40))], 34, pal['fur'])
        pen.ellipse(fx + 20, Y(-28), 56, 30, pal['shoe'])
        pen.curve([(fx - 10, Y(-48)), (fx + 30, Y(-56)), (fx + 60, Y(-44))], 3.5, (255, 140, 140))
        pen.rect(fx - 34, Y(-10), fx + 74, Y(0), pal['sole'], ow=3.5)
        for k in range(3):
            pen.line([(fx + 2 + k * 10, Y(-54) + k), (fx + 8 + k * 10, Y(-42) + k)], 2.5)
    # corpo (pera) + jardineira
    pen.smooth_poly([[(chest[0] - 70, chest[1] - 6), (chest[0], chest[1] - 40), (chest[0] + 70, chest[1] - 6)],
                     [(chest[0] + 70, chest[1] - 6), (hip[0] + 130, hip[1] - 30), (hip[0] + 90, hip[1] + 20)],
                     [(hip[0] + 90, hip[1] + 20), (hip[0], hip[1] + 40), (hip[0] - 96, hip[1] + 20)],
                     [(hip[0] - 96, hip[1] + 20), (hip[0] - 136, hip[1] - 30), (chest[0] - 70, chest[1] - 6)]], pal['fur'])
    pen.smooth_poly([[(hip[0] - 112, hip[1] - 70), (hip[0], hip[1] - 84), (hip[0] + 110, hip[1] - 70)],
                     [(hip[0] + 110, hip[1] - 70), (hip[0] + 120, hip[1] - 10), (hip[0] + 90, hip[1] + 22)],
                     [(hip[0] + 90, hip[1] + 22), (hip[0], hip[1] + 42), (hip[0] - 96, hip[1] + 22)],
                     [(hip[0] - 96, hip[1] + 22), (hip[0] - 124, hip[1] - 10), (hip[0] - 112, hip[1] - 70)]], pal['over'])
    bib = [(chest[0] - 16, chest[1] + 30), (chest[0] + 64, chest[1] + 26), (hip[0] + 78, hip[1] - 70), (hip[0] - 30, hip[1] - 70)]
    pen.poly(bib, pal['over'])
    pen.poly([(hip[0] + 80, hip[1] - 66), (hip[0] + 112, hip[1] - 60), (hip[0] + 92, hip[1] + 16), (hip[0] + 64, hip[1] + 26)],
             pal['over_dk'], ow=0)
    for sx0, sx1 in ((chest[0] - 10, chest[0] - 50), (chest[0] + 58, chest[0] + 40)):
        pen.line([(sx0, chest[1] + 34), (sx1, chest[1] - 12)], 10, pal['over_dk'])
        pen.ellipse(sx0, chest[1] + 34, 7, 7, pal['white_dk'], ow=3)
    # estrela no peito
    scx, scy = chest[0] + 26, chest[1] + 62
    star = []
    for i in range(10):
        r = 26 if i % 2 == 0 else 11
        a = -math.pi / 2 + i * math.pi / 5
        star.append((scx + math.cos(a) * r, scy + math.sin(a) * r))
    pen.poly(star, pal['star'], ow=3.5)
    # lencinho no pescoço
    pen.poly([(chest[0] - 40, chest[1] - 26), (chest[0] + 50, chest[1] - 28), (chest[0] + 10, chest[1] + 12)], pal['scarf'], ow=4)
    # cabeça
    head = head_layer(eyes, mouth, pal, goo, seed, P['ears'])
    paste_rot(img, head, (200, 470), (chest[0] + 6, chest[1] - 14), P['tilt'])
    pen = Pen(img)
    # braço da frente
    (ef, hf, af, kf) = P['armF']
    elf, hdf = (shF[0] + ef[0], shF[1] + ef[1]), (shF[0] + hf[0], shF[1] + hf[1])
    pen.hose([shF, elf, hdf], 28, pal['fur'])
    glove(pen, hdf[0], hdf[1], af, pal, kf)
    # gosma no corpo
    if goo > 0:
        goo_blob(pen, shB[0] + 10, shB[1] + 10, 26 + 20 * full, rng, drips=2, drip_len=(30, 80))
        if full:
            goo_blob(pen, hip[0] + 40, hip[1] - 50, 34, rng, drips=3, drip_len=(30, 90))
            goo_blob(pen, elf[0], elf[1], 22, rng, drips=1)
            goo_blob(pen, AX - 40, Y(-30), 26, rng, drips=0)
    im = finish(img)
    if P['lean']:
        im = im.rotate(P['lean'], resample=Image.BICUBIC, center=(AX, AY))
    if full:
        im = corrupt_colors(im, 0.8)
    if goo > 0:
        im = eye_glow(im)
    n = slices if slices is not None else (int(2 + 5 * goo) if full else (0 if seed % 3 else 2))
    if n:
        im = glitch_slices(im, 0.6 + 0.4 * full, seed, n=n, keep_rows=AY - 60)
    if full or seed % 4 == 1:
        im = glitch_blocks(im, 0.6 if full else 0.15, seed)
    return im
