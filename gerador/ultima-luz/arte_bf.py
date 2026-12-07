"""BF sobrevivente: boné desbotado e rasgado, moletom rasgado, curativos, mochila e
microfone remendado com fita. Olha para a ESQUERDA (personagem jogável: flip_x true no json).
"""
import math

from PIL import Image

from arte_base import (GOO, OUT, Pen, canvas, corrupt_colors, eye_glow, finish, glitch_slices, goo_blob,
                       paste_rot, polar)
import numpy as np

W, H = 560, 640
AX, AY = 300, 606          # pés

PAL = dict(skin=(255, 224, 196), skin_dk=(226, 186, 160), hair=(48, 150, 214), hair_dk=(30, 100, 160),
           cap=(176, 52, 58), cap_dk=(126, 34, 42), cap_lt=(214, 92, 92), hood=(54, 96, 102), hood_dk=(36, 66, 72),
           hood_lt=(78, 128, 132), shirt=(232, 230, 220), shorts=(44, 52, 96), shorts_dk=(30, 36, 70),
           shoe=(204, 52, 60), sole=(240, 238, 232), tape=(170, 172, 176), tape_dk=(128, 130, 134),
           bag=(112, 112, 62), bag_dk=(80, 80, 44), bandage=(240, 226, 196), mic=(40, 40, 46),
           mic_head=(96, 98, 106), eye=(20, 16, 28), mouth=(110, 24, 40), tongue=(226, 96, 110),
           dirt=(120, 104, 96))


def Y(v):
    return AY + v

# ---------------------------------------------------------------- cabeça


def head_layer(eyes='normal', mouth='closed', pal=PAL, corrupt=0.0, seed=0):
    """Cabeça num canvas 300x300; pescoço em (160, 250)."""
    img = canvas(300, 300)
    pen = Pen(img)
    cx, cy = 150, 160
    pen.hose([(160, 252), (158, 212)], 34, pal['skin'])
    # espetos de cabelo atrás
    spikes = [(cx + 10, cy - 64), (cx + 66, cy - 98), (cx + 60, cy - 62), (cx + 112, cy - 66), (cx + 84, cy - 30),
              (cx + 120, cy - 8), (cx + 84, cy + 8), (cx + 104, cy + 40), (cx + 62, cy + 30), (cx + 44, cy + 58),
              (cx + 10, cy + 10)]
    pen.poly(spikes, pal['hair'])
    pen.poly([(cx + 60, cy - 50), (cx + 96, cy - 58), (cx + 74, cy - 30)], pal['hair_dk'], ow=0)
    pen.poly([(cx + 66, cy + 10), (cx + 92, cy + 34), (cx + 56, cy + 24)], pal['hair_dk'], ow=0)
    # rosto
    pen.ellipse(cx, cy + 6, 76, 70, pal['skin'])
    pen.poly([(cx + 30, cy + 40), (cx + 60, cy + 10), (cx + 70, cy + 34), (cx + 40, cy + 70)], pal['skin_dk'], ow=0)
    pen.ellipse(cx, cy + 6, 74, 68, pal['skin'], ow=0)
    # orelha
    pen.ellipse(cx + 54, cy + 14, 14, 19, pal['skin'])
    pen.curve([(cx + 52, cy + 6), (cx + 58, cy + 14), (cx + 52, cy + 22)], 2.2)
    # boné: copa + aba para a esquerda
    dome = []
    for i in range(25):
        t = math.pi + math.pi * i / 24
        dome.append((cx + 6 + 82 * math.cos(t), cy - 26 + 56 * math.sin(t)))
    dome += [(cx + 88, cy - 16), (cx - 74, cy - 16)]
    pen.poly(dome, pal['cap'])
    pen.poly([(cx + 40, cy - 70), (cx + 82, cy - 40), (cx + 86, cy - 18), (cx + 46, cy - 18)], pal['cap_dk'], ow=0)
    pen.curve([(cx - 40, cy - 60), (cx - 20, cy - 76), (cx + 10, cy - 80)], 3, pal['cap_lt'])
    pen.ellipse(cx + 6, cy - 82, 9, 6, pal['cap_dk'], ow=3)
    # rasgo costurado + remendo
    pen.rect(cx + 22, cy - 58, cx + 46, cy - 36, pal['tape'], ow=2.5)
    for k in range(3):
        pen.line([(cx - 30 + k * 9, cy - 52), (cx - 25 + k * 9, cy - 40)], 2)
    pen.curve([(cx - 34, cy - 46), (cx - 18, cy - 48), (cx - 6, cy - 44)], 2)
    pen.poly([(cx - 72, cy - 22), (cx - 128, cy - 14), (cx - 124, cy - 2), (cx - 66, cy - 8)], pal['cap_dk'])
    pen.line([(cx - 72, cy - 16), (cx - 122, cy - 9)], 2, pal['cap'])
    # franja saindo debaixo da aba
    for bx, by, tx, ty in ((cx - 48, cy - 10, cx - 62, cy + 8), (cx - 24, cy - 10, cx - 30, cy + 6),
                           (cx - 2, cy - 12, cx + 4, cy + 4), (cx + 24, cy - 12, cx + 36, cy + 6)):
        pen.poly([(bx - 14, by), (bx + 14, by), (tx, ty)], pal['hair'], ow=3)
    # olhos (perto e longe)
    ex1, ex2, ey = cx - 18, cx - 52, cy + 22
    if eyes == 'corrupt':
        for ex, rx in ((ex1, 12), (ex2, 10)):
            pen.ellipse(ex, ey, rx, 18, GOO, ow=0)
            pen.ellipse(ex, ey - 2, rx * 0.7, 13, (255, 255, 255), ow=0)
        rng = np.random.default_rng(seed)
        pen.hose([(ex1, ey + 14), (ex1 + 2, ey + 40 + rng.uniform(0, 10))], 6, GOO, ow=0)
        pen.hose([(ex2, ey + 14), (ex2 - 1, ey + 30)], 5, GOO, ow=0)
    elif eyes == 'wide':
        for ex, rx in ((ex1, 13), (ex2, 11)):
            pen.ellipse(ex, ey, rx, 19, (255, 255, 255), ow=3)
            pen.ellipse(ex - 2, ey + 2, 4, 6, pal['eye'], ow=0)
        pen.curve([(ex2 - 10, ey - 30), (ex2, ey - 36), (ex2 + 10, ey - 32)], 3)
        pen.curve([(ex1 - 10, ey - 32), (ex1, ey - 38), (ex1 + 12, ey - 34)], 3)
    elif eyes == 'shut':
        for ex in (ex1, ex2):
            pen.line([(ex - 10, ey - 6), (ex + 6, ey), (ex - 10, ey + 6)], 3.5)
    elif eyes == 'wink':
        pen.ellipse(ex2, ey, 9, 16, pal['eye'], ow=0)
        pen.ellipse(ex2 + 2, ey - 6, 3, 4, (255, 255, 255), ow=0)
        pen.curve([(ex1 - 11, ey + 2), (ex1, ey - 6), (ex1 + 11, ey + 2)], 3.5)
    else:
        for ex, rx in ((ex1, 11), (ex2, 9)):
            pen.ellipse(ex, ey, rx, 17, pal['eye'], ow=0)
            pen.ellipse(ex + 2, ey - 6, 3.5, 5, (255, 255, 255), ow=0)
        if eyes in ('determined', 'sad'):
            up = eyes == 'sad'
            pen.line([(ex2 - 12, ey - (30 if not up else 24)), (ex2 + 8, ey - (24 if not up else 32))], 3.5)
            pen.line([(ex1 - 10, ey - (24 if not up else 32)), (ex1 + 12, ey - (30 if not up else 24))], 3.5)
    # nariz
    pen.curve([(cx - 70, cy + 22), (cx - 76, cy + 30), (cx - 66, cy + 32)], 2.5)
    # boca
    mx, my = cx - 40, cy + 52
    if mouth == 'open':
        pen.poly([(mx - 16, my - 6), (mx + 14, my - 8), (mx + 8, my + 12), (mx - 10, my + 12)], pal['mouth'], ow=3)
        pen.ellipse(mx - 2, my + 7, 7, 4, pal['tongue'], ow=0)
    elif mouth == 'wide':
        pen.poly([(mx - 22, my - 8), (mx + 18, my - 10), (mx + 10, my + 18), (mx - 14, my + 18)], pal['mouth'], ow=3)
        pen.rect(mx - 18, my - 8, mx + 14, my - 2, (255, 255, 255), ow=0)
        pen.ellipse(mx - 2, my + 12, 9, 5, pal['tongue'], ow=0)
    elif mouth == 'o':
        pen.ellipse(mx, my + 4, 8, 11, pal['mouth'], ow=3)
    elif mouth == 'frown':
        pen.curve([(mx - 14, my + 8), (mx, my), (mx + 14, my + 8)], 3.2)
    elif mouth == 'grin':
        pen.poly([(mx - 20, my - 6), (mx + 18, my - 10), (mx + 4, my + 10)], pal['mouth'], ow=3)
        pen.poly([(mx - 17, my - 5), (mx + 15, my - 8), (mx + 12, my - 3), (mx - 14, my)], (255, 255, 255), ow=0)
    elif mouth == 'teeth':
        pen.rect(mx - 16, my - 6, mx + 14, my + 8, (255, 255, 255), ow=3)
        pen.line([(mx - 16, my + 1), (mx + 14, my + 1)], 2)
    elif mouth == 'corrupt':
        pts = [(mx - 26, my - 6)]
        for i in range(7):
            pts.append((mx - 22 + i * 7, my + (10 if i % 2 else -2)))
        pts += [(mx + 24, my - 8), (mx + 14, my + 18), (mx - 18, my + 18)]
        pen.poly([(mx - 26, my - 8), (mx + 24, my - 10), (mx + 14, my + 20), (mx - 18, my + 20)], GOO, ow=3)
        pen.line(pts[:-3], 2.5, (240, 240, 250))
    else:
        pen.curve([(mx - 14, my + 2), (mx - 2, my + 8), (mx + 14, my - 2)], 3.2)
    # curativo no nariz + arranhões + sujeira
    pen.poly([(cx - 78, cy + 12), (cx - 46, cy + 4), (cx - 43, cy + 16), (cx - 74, cy + 24)], pal['bandage'], ow=2.5)
    for k in range(3):
        pen.ellipse(cx - 66 + k * 9, cy + 13 - k * 2, 1.4, 1.4, (190, 170, 140), ow=0)
    pen.line([(cx + 18, cy + 36), (cx + 30, cy + 30)], 2, (200, 70, 70))
    pen.line([(cx + 20, cy + 44), (cx + 34, cy + 37)], 2, (200, 70, 70))
    if corrupt <= 0:
        pen.ellipse(cx + 28, cy + 52, 10, 6, pal['dirt'] + (90,), ow=0)
    return img

# ---------------------------------------------------------------- partes do corpo


def shoe(pen, x, y, pal, flip=False):
    """Tênis de bico para a esquerda, com fita prata remendando."""
    s = -1 if not flip else 1
    pen.poly([(x + 22 * -s, y - 30), (x + 34 * -s, y - 8), (x + 34 * -s, y), (x - 40 * -s, y), (x - 46 * -s, y - 12),
              (x - 20 * -s, y - 26)], pal['shoe'])
    pen.rect(min(x - 46 * -s, x + 34 * -s), y - 8, max(x - 46 * -s, x + 34 * -s), y + 2, pal['sole'], ow=3)
    pen.rect(x - 8, y - 26, x + 8, y - 8, pal['tape'], ow=2)


def hand(pen, x, y, ang, kind, pal):
    if kind == 'mic':
        hx, hy = polar(x, y, ang, 40)
        pen.hose([(x, y), (hx, hy)], 12, pal['mic'])
        for f in (0.3, 0.6):
            tx, ty = polar(x, y, ang, 40 * f)
            pen.hose([polar(tx, ty, ang, -4), polar(tx, ty, ang, 4)], 15, pal['tape'], ow=2)
        mx, my = polar(x, y, ang, 52)
        pen.ellipse(mx, my, 16, 16, pal['mic_head'])
        for k in (-8, 0, 8):
            pen.line([(mx - 12, my + k), (mx + 12, my + k)], 1.6, (60, 60, 66))
        pen.ellipse(x, y, 13, 12, pal['skin'])
        pen.curve([(x - 6, y - 4), (x, y - 8), (x + 6, y - 4)], 2)
    elif kind == 'peace':
        for da in (-16, 12):
            fx, fy = polar(x, y, ang + da, 26)
            pen.hose([(x, y), (fx, fy)], 9, pal['skin'], ow=3)
        pen.ellipse(x, y, 13, 12, pal['skin'])
    elif kind == 'thumb':
        fx, fy = polar(x, y, -90, 24)
        pen.hose([(x, y), (fx, fy)], 10, pal['skin'], ow=3)
        pen.ellipse(x, y + 2, 14, 12, pal['skin'])
    elif kind == 'open':
        for da in (-30, -10, 10, 30):
            fx, fy = polar(x, y, ang + da, 20)
            pen.hose([(x, y), (fx, fy)], 7, pal['skin'], ow=3)
        pen.ellipse(x, y, 13, 12, pal['skin'])
    else:
        pen.ellipse(x, y, 13, 12, pal['skin'])


def arm(pen, sh, el, hd, kind, ang, pal, bandage=False):
    pen.hose([sh, el], 26, pal['hood'])
    pen.hose([el, hd], 20, pal['skin'])
    # punho do moletom arregaçado
    cx, cy = el[0] * 0.75 + hd[0] * 0.25, el[1] * 0.75 + hd[1] * 0.25
    pen.ellipse(cx, cy, 15, 15, pal['hood_lt'], ow=3)
    if bandage:
        bx, by = el[0] * 0.4 + hd[0] * 0.6, el[1] * 0.4 + hd[1] * 0.6
        a = math.degrees(math.atan2(hd[1] - el[1], hd[0] - el[0]))
        pen.hose([polar(bx, by, a, -6), polar(bx, by, a, 6)], 22, pal['bandage'], ow=2.5)
    hand(pen, hd[0], hd[1], ang, kind, pal)


def leg(pen, hp, kn, ft, pal):
    pen.hose([hp, kn], 36, pal['shorts'])
    pen.hose([kn, ft[:1] + (ft[1] - 24,)], 22, pal['skin'])
    # barra rasgada do short no joelho
    kx, ky = kn
    pen.poly([(kx - 20, ky - 14), (kx + 20, ky - 14), (kx + 18, ky + 2), (kx + 8, ky - 4), (kx, ky + 4), (kx - 8, ky - 4),
              (kx - 18, ky + 2)], pal['shorts_dk'], ow=3)

# ---------------------------------------------------------------- poses


# offsets: body (dx, dy), lean, cabeça (tilt), braço da frente (cotovelo, mão relativos ao ombro, ângulo do mic),
# braço de trás (cotovelo, mão, tipo, ângulo), pernas (joelho/pé da frente e de trás relativos ao AX/AY)
POSES = {
    'idle0': dict(body=(0, 0), lean=0, tilt=0, armF=((-24, 52), (-46, 30), -100),
                  armB=((14, 58), (10, 112), 'fist', 90), kneeF=(-30, -76), footF=(-46, 0), kneeB=(26, -76), footB=(40, 0)),
    'idle1': dict(body=(0, 5), lean=0, tilt=1, armF=((-24, 54), (-46, 34), -98),
                  armB=((14, 58), (10, 112), 'fist', 90), kneeF=(-32, -72), footF=(-46, 0), kneeB=(28, -72), footB=(40, 0)),
    'idle2': dict(body=(0, 9), lean=0, tilt=2, armF=((-24, 56), (-46, 38), -96),
                  armB=((14, 58), (12, 110), 'fist', 90), kneeF=(-34, -68), footF=(-46, 0), kneeB=(30, -68), footB=(40, 0)),
    'left': dict(body=(-14, 4), lean=7, tilt=6, armF=((-58, 18), (-114, 4), 182),
                 armB=((22, 50), (34, 96), 'fist', 90), kneeF=(-48, -72), footF=(-70, 0), kneeB=(22, -74), footB=(34, 0)),
    'down': dict(body=(0, 38), lean=0, tilt=10, armF=((-40, 46), (-74, 92), 120),
                 armB=((30, 44), (44, 90), 'fist', 90), kneeF=(-64, -58), footF=(-62, 0), kneeB=(56, -56), footB=(54, 0)),
    'up': dict(body=(0, -10), lean=-2, tilt=-12, armF=((-34, -36), (-46, -96), -96),
               armB=((26, 40), (50, 10), 'fist', -60), kneeF=(-26, -80), footF=(-40, 0), kneeB=(26, -80), footB=(36, 0)),
    'right': dict(body=(14, 2), lean=-7, tilt=-4, armF=((14, 52), (62, 26), -8),
                  armB=((40, 30), (88, 6), 'open', -20), kneeF=(-22, -76), footF=(-36, 0), kneeB=(44, -72), footB=(66, 0)),
    'hey': dict(body=(0, -4), lean=0, tilt=-6, armF=((-40, -20), (-58, -82), -110),
                armB=((34, -10), (56, -70), 'peace', -80), kneeF=(-30, -78), footF=(-48, 0), kneeB=(30, -78), footB=(46, 0)),
    'scared': dict(body=(8, 6), lean=-5, tilt=-6, armF=((-14, 52), (-28, 20), -80),
                   armB=((34, 30), (6, 4), 'open', -120), kneeF=(-30, -72), footF=(-50, 0), kneeB=(34, -70), footB=(52, 0)),
    'relief': dict(body=(0, -2), lean=2, tilt=-4, armF=((-38, 26), (-50, -30), -100),
                   armB=((34, 40), (60, 4), 'thumb', -90), kneeF=(-30, -78), footF=(-48, 0), kneeB=(30, -78), footB=(46, 0)),
}


def draw_bf(pose='idle0', eyes='normal', mouth='closed', corrupt=0.0, seed=0, pal=PAL, goo_seed=4):
    P = POSES[pose]
    img = canvas(W, H)
    pen = Pen(img)
    bx, by = P['body']
    hip = (AX + bx, Y(-150) + by)
    chest = (AX + bx * 1.2 + 4, Y(-262) + by)
    shF = (chest[0] - 40, chest[1] + 8)
    shB = (chest[0] + 38, chest[1] + 4)
    neck = (chest[0] - 6, chest[1] - 18)
    # mochila (nas costas = lado direito)
    pen.smooth_poly([[(chest[0] + 30, chest[1] - 8), (chest[0] + 80, chest[1] - 14), (chest[0] + 84, chest[1] + 30)],
                     [(chest[0] + 84, chest[1] + 30), (chest[0] + 92, hip[1] - 20), (chest[0] + 70, hip[1] + 6)],
                     [(chest[0] + 70, hip[1] + 6), (chest[0] + 40, hip[1] + 10), (chest[0] + 30, chest[1] - 8)]],
                    pal['bag'])
    pen.rect(chest[0] + 52, chest[1] + 40, chest[0] + 86, chest[1] + 74, pal['bag_dk'], ow=3)
    pen.line([(chest[0] + 56, chest[1] + 48), (chest[0] + 82, chest[1] + 48)], 2)
    # braço de trás
    (eb, hb, kb, ab) = P['armB']
    arm(pen, shB, (shB[0] + eb[0], shB[1] + eb[1]), (shB[0] + hb[0], shB[1] + hb[1]), kb, ab, pal)
    # pernas
    for knee, foot, side in ((P['kneeB'], P['footB'], 1), (P['kneeF'], P['footF'], -1)):
        hp = (hip[0] + 20 * side, hip[1] + 4)
        kn = (AX + knee[0] + bx * 0.5, AY + knee[1] + by * 0.6)
        ft = (AX + foot[0], AY - 2)
        leg(pen, hp, kn, ft, pal)
        shoe(pen, ft[0], ft[1], pal)
    # moletom
    hem = [(hip[0] + 44, hip[1] + 10)]
    for i in range(1, 8):
        x = hip[0] + 44 - i * 88 / 8
        hem.append((x, hip[1] + (22 if i % 2 else 8)))
    hem.append((hip[0] - 46, hip[1] + 10))
    body = [(shF[0] - 8, shF[1] - 12), (chest[0] - 6, chest[1] - 22), (shB[0] + 8, shB[1] - 12)] + hem
    pen.poly(body, pal['hood'])
    pen.poly([(shB[0] + 4, shB[1] - 4), (hip[0] + 40, hip[1] + 6), (hip[0] + 18, hip[1] + 12), (shB[0] - 14, shB[1] + 6)],
             pal['hood_dk'], ow=0)
    # camiseta aparecendo + capuz atrás do pescoço
    pen.poly([(neck[0] - 18, neck[1] + 10), (neck[0] + 14, neck[1] + 10), (hip[0] - 4, hip[1] - 10),
              (hip[0] - 26, hip[1] - 12)], pal['shirt'], ow=3)
    pen.ellipse(neck[0] + 22, neck[1] + 4, 30, 14, pal['hood_dk'], ow=3)
    # rasgos
    for rx, ry in ((hip[0] + 22, hip[1] - 50), (shF[0] + 4, shF[1] + 40)):
        pen.poly([(rx - 9, ry), (rx - 2, ry - 7), (rx + 2, ry + 1), (rx + 9, ry - 4), (rx + 4, ry + 8), (rx - 6, ry + 6)],
                 (24, 40, 44), ow=0)
    # alça da mochila no ombro da frente
    pen.poly([(shF[0] + 6, shF[1] - 14), (shF[0] + 22, shF[1] - 12), (hip[0] - 8, hip[1] - 4), (hip[0] - 22, hip[1] - 6)],
             pal['bag'], ow=3)
    pen.rect(shF[0] + 14, shF[1] + 44, shF[0] + 30, shF[1] + 54, pal['tape'], ow=2)
    # cabeça
    head = head_layer(eyes, mouth, pal, corrupt, seed)
    paste_rot(img, head, (160, 250), (neck[0], neck[1] + 8), P['tilt'], 1.2)
    # braço da frente com o microfone
    (ef, hf, af) = P['armF']
    arm(pen, shF, (shF[0] + ef[0], shF[1] + ef[1]), (shF[0] + hf[0], shF[1] + hf[1]), 'mic', af, pal, bandage=True)
    if corrupt > 0:
        rng = np.random.default_rng(goo_seed)
        for gx, gy, r in ((chest[0] + 10, chest[1] + 30, 30), (hip[0] - 20, hip[1] - 20, 22),
                          (neck[0] + 30, neck[1] - 120, 40), (AX - 40, AY - 40, 22)):
            goo_blob(pen, gx, gy, r * (0.6 + 0.4 * corrupt), rng, drips=2)
    im = finish(img)
    if P['lean']:
        im = im.rotate(P['lean'], resample=Image.BICUBIC, center=(AX, AY))
    if corrupt > 0:
        im = corrupt_colors(im, corrupt)
        im = eye_glow(im)
        im = glitch_slices(im, corrupt, seed)
    return im


def miss_tint(im):
    """Erro: tom arroxeado (como no jogo base), sem mexer na transparência."""
    a = np.array(im).astype(np.float32)
    a[..., :3] = a[..., :3] * np.array([0.62, 0.52, 0.86]) + np.array([12, 0, 30])
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))
