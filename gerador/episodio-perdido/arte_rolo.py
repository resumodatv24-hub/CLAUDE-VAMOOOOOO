"""Arte do Rolo (ratinho de desenho P&B dos anos 30, personagem original) e da forma distorcida.

Gera: atlas do personagem (normal e distorcido), ícones, personagem do Story Mode,
retratos de diálogo. Tudo desenhado com Pillow, sem assets externos.
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.join(REPO, 'skills', 'fnf-psych-mod', 'scripts'))
import sparrow  # noqa: E402

MOD = os.path.join(REPO, 'Episodio-Perdido')
IMG = os.path.join(MOD, 'images')
SS = 2
W, H = 1000, 1000
ANCHOR = (470, 940)           # ponto dos pés (tamanho final)
OUT = (14, 14, 14)
OW = 6                        # contorno (tamanho final)

PAL = {
    'normal': dict(fur=(118, 118, 122), fur_dk=(84, 84, 88), fur_lt=(150, 150, 154), face=(214, 210, 200),
                   face_dk=(178, 174, 166), ear_in=(190, 186, 178), cloth=(54, 54, 58), cloth_lt=(80, 80, 86),
                   glove=(244, 242, 236), glove_dk=(200, 198, 192), shoe=(34, 34, 36), shoe_lt=(74, 74, 78),
                   hat=(24, 24, 26), hat_lt=(60, 60, 64), eye=(246, 244, 238), pupil=(14, 14, 14),
                   mouth=(40, 24, 24), tongue=(150, 120, 120), tie=(20, 20, 20)),
    'dist': dict(fur=(92, 90, 92), fur_dk=(56, 54, 56), fur_lt=(120, 118, 120), face=(196, 190, 182),
                 face_dk=(150, 144, 138), ear_in=(160, 150, 146), cloth=(40, 40, 42), cloth_lt=(64, 62, 64),
                 glove=(222, 218, 210), glove_dk=(170, 166, 160), shoe=(24, 24, 26), shoe_lt=(54, 54, 56),
                 hat=(16, 16, 18), hat_lt=(44, 44, 46), eye=(10, 10, 10), pupil=(255, 40, 40),
                 mouth=(12, 6, 6), tongue=(90, 30, 30), tie=(12, 12, 12)),
}

# ---------------------------------------------------------------- primitivas (coordenadas finais, x SS)


class Pen:
    def __init__(self, img, ox=0, oy=0):
        self.d = ImageDraw.Draw(img)
        self.ox, self.oy = ox, oy

    def p(self, x, y):
        return ((x + self.ox) * SS, (y + self.oy) * SS)

    def ellipse(self, cx, cy, rx, ry, fill, ow=OW, outline=OUT):
        x0, y0 = self.p(cx - rx, cy - ry)
        x1, y1 = self.p(cx + rx, cy + ry)
        if ow:
            self.d.ellipse([x0 - ow * SS, y0 - ow * SS, x1 + ow * SS, y1 + ow * SS], fill=outline)
        self.d.ellipse([x0, y0, x1, y1], fill=fill)

    def poly(self, pts, fill, ow=OW, outline=OUT):
        pp = [self.p(*q) for q in pts]
        if ow:
            self.d.polygon(pp, fill=outline)
            self.d.line(pp + [pp[0]], fill=outline, width=ow * 2 * SS, joint='curve')
            for q in pp:
                self.d.ellipse([q[0] - ow * SS, q[1] - ow * SS, q[0] + ow * SS, q[1] + ow * SS], fill=outline)
        self.d.polygon(pp, fill=fill)

    def hose(self, pts, width, fill, ow=OW):
        """Membro de 'mangueira de borracha': curva grossa com contorno."""
        pp = [self.p(*q) for q in bezier(pts)]
        w = width * SS
        self.d.line(pp, fill=OUT, width=int(w + ow * 2 * SS), joint='curve')
        for q in (pp[0], pp[-1]):
            r = (w + ow * 2 * SS) / 2
            self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=OUT)
        self.d.line(pp, fill=fill, width=int(w), joint='curve')
        for q in (pp[0], pp[-1]):
            r = w / 2
            self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=fill)

    def line(self, pts, width, fill=OUT):
        pp = [self.p(*q) for q in pts]
        self.d.line(pp, fill=fill, width=int(width * SS), joint='curve')

    def arc_line(self, pts, width, fill=OUT):
        self.line(bezier(pts), width, fill)


def bezier(pts, steps=24):
    if len(pts) == 2:
        return pts
    out = []
    for i in range(steps + 1):
        t = i / steps
        q = list(pts)
        while len(q) > 1:
            q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out

# ---------------------------------------------------------------- partes


def glove(pen, x, y, ang, pal, point=False, open_=False):
    """Luva de 3 dedos (mitene de desenho antigo). ang = direção do braço em graus."""
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    # punho
    pen.ellipse(x - ux * 6, y - uy * 6, 26, 26, pal['glove_dk'])
    cx, cy = x + ux * 26, y + uy * 26
    pen.ellipse(cx, cy, 34, 30, pal['glove'])
    if point:
        tx, ty = cx + ux * 40, cy + uy * 40
        pen.hose([(cx, cy), (tx, ty)], 20, pal['glove'], ow=5)
    elif open_:
        for k in (-1, 0, 1):
            fx = cx + ux * 30 + px * k * 20
            fy = cy + uy * 30 + py * k * 20
            pen.ellipse(fx, fy, 13, 13, pal['glove'], ow=5)
    else:
        for k in (-1, 0, 1):
            pen.arc_line([(cx + px * k * 14 - ux * 4, cy + py * k * 14 - uy * 4),
                          (cx + px * k * 14 + ux * 18, cy + py * k * 14 + uy * 18)], 3)
    pen.ellipse(x, y, 22, 16, pal['glove'], ow=5)   # dobra do punho


def draw_head(pal, eyes='normal', mouth='smile', dist=0.0, seed=0):
    """Cabeça num canvas próprio (pescoço em (300, 420) no tamanho final)."""
    hw, hh = 640, 520
    img = Image.new('RGBA', (hw * SS, hh * SS), (0, 0, 0, 0))
    pen = Pen(img)
    cx, cy = 300, 250                     # centro do crânio
    # orelhas (ovais em pé, uma com um rasgo)
    for ex, ey, rot, notch in ((cx - 92, cy - 132, -18, False), (cx + 58, cy - 150, 12, True)):
        ear = Image.new('RGBA', (240 * SS, 300 * SS), (0, 0, 0, 0))
        ep = Pen(ear)
        ep.ellipse(120, 150, 62, 98, pal['fur'])
        ep.ellipse(120, 162, 38, 68, pal['ear_in'], ow=0)
        if notch:
            ep.poly([(160, 80), (196, 92), (172, 112)], (0, 0, 0, 0), ow=0)
            ep.line([(160, 80), (172, 112), (196, 92)], 5)
        ear = ear.rotate(rot, resample=Image.BICUBIC, center=(120 * SS, 240 * SS))
        img.alpha_composite(ear, (int((ex - 120) * SS), int((ey - 150) * SS)))
    # crânio
    pen.ellipse(cx, cy, 128, 118, pal['fur'])
    pen.ellipse(cx - 40, cy - 52, 46, 30, pal['fur_lt'], ow=0)
    # máscara do rosto + focinho alongado para a direita
    pen.poly([(cx - 30, cy + 10), (cx + 30, cy - 34), (cx + 120, cy - 30), (cx + 218, cy + 4),
              (cx + 232, cy + 40), (cx + 196, cy + 82), (cx + 90, cy + 112), (cx - 6, cy + 100)], pal['face'])
    pen.ellipse(cx + 40, cy + 70, 70, 40, pal['face_dk'], ow=0)
    pen.ellipse(cx + 70, cy + 40, 110, 58, pal['face'], ow=0)
    # nariz
    pen.ellipse(cx + 226, cy + 18, 26, 20, OUT, ow=0)
    pen.ellipse(cx + 220, cy + 12, 8, 5, (120, 120, 120), ow=0)
    # bigodes
    for k, dy in enumerate((-6, 8, 22)):
        pen.line([(cx + 186, cy + 36 + dy), (cx + 250 + k * 6, cy + 24 + dy * 1.6)], 3)
    # olhos
    eye_pos = [(cx + 66, cy - 20), (cx + 132, cy - 26)]
    for i, (ex, ey) in enumerate(eye_pos):
        if eyes == 'closed':
            pen.arc_line([(ex - 24, ey + 6), (ex, ey + 16), (ex + 24, ey + 6)], 6)
            continue
        if eyes == 'hollow':
            pen.ellipse(ex, ey, 30, 46, OUT, ow=4)
            pen.ellipse(ex + 4, ey + 6, 7, 9, pal['pupil'], ow=0)
            pen.ellipse(ex + 4, ey + 6, 3, 4, (255, 230, 230), ow=0)
            continue
        pen.ellipse(ex, ey, 26, 40, pal['eye'], ow=5)
        lay = Image.new('RGBA', img.size, (0, 0, 0, 0))
        lp = Pen(lay)
        dx, dy = {'normal': (6, 6), 'up': (6, -12), 'down': (4, 16), 'left': (-8, 6), 'right': (10, 4)}.get(eyes, (6, 6))
        lp.ellipse(ex + dx, ey + dy, 13, 22, pal['pupil'], ow=0)
        # corte de "torta" na pupila (desenho anos 30)
        lp.poly([(ex + dx + 2, ey + dy - 4), (ex + dx + 12, ey + dy - 22), (ex + dx + 15, ey + dy - 8)], pal['eye'], ow=0)
        # pálpebra caída: triste mesmo sorrindo
        lid = 0.42 if eyes in ('normal', 'left', 'right') else (0.2 if eyes == 'up' else 0.55)
        y_lid = ey - 40 + 80 * lid
        yl, yr = y_lid + (-4 if i else 6), y_lid + (6 if i else -4)
        lp.poly([(ex - 30, ey - 46), (ex + 30, ey - 46), (ex + 30, yr), (ex - 30, yl)], pal['fur'], ow=0)
        lp.line([(ex - 30, yl), (ex + 30, yr)], 5)
        mask = Image.new('L', img.size, 0)
        ImageDraw.Draw(mask).ellipse([(ex - 26) * SS, (ey - 40) * SS, (ex + 26) * SS, (ey + 40) * SS], fill=255)
        img.paste(lay, (0, 0), Image.composite(lay, Image.new('RGBA', img.size), mask).split()[3])
    # boca
    if mouth == 'smile':
        pen.arc_line([(cx + 96, cy + 52), (cx + 150, cy + 92), (cx + 206, cy + 54)], 6)
        pen.arc_line([(cx + 92, cy + 46), (cx + 100, cy + 58)], 5)
    elif mouth in ('o', 'wide', 'sing'):
        rx, ry = {'o': (22, 26), 'wide': (46, 34), 'sing': (34, 28)}[mouth]
        pen.ellipse(cx + 150, cy + 76, rx, ry, pal['mouth'], ow=5)
        pen.ellipse(cx + 150, cy + 76 + ry * 0.45, rx * 0.6, ry * 0.4, pal['tongue'], ow=0)
    elif mouth == 'sad':
        pen.arc_line([(cx + 100, cy + 84), (cx + 150, cy + 66), (cx + 200, cy + 82)], 6)
    elif mouth == 'grin':
        # sorriso rasgado da forma distorcida
        top = [(cx + 20, cy + 40), (cx + 110, cy + 56), (cx + 236, cy + 44)]
        bot = [(cx + 236, cy + 44), (cx + 150, cy + 128), (cx + 20, cy + 40)]
        pts = bezier(top, 16) + bezier(bot, 16)
        pen.poly(pts, pal['mouth'], ow=5)
        # dentes
        for k in range(9):
            tx = cx + 36 + k * 22
            ty = cy + 50 + (k * 3 if k < 5 else (8 - k) * 3)
            pen.poly([(tx, ty), (tx + 18, ty - 2), (tx + 9, ty + 20)], (232, 228, 220), ow=3)
            pen.poly([(tx + 4, ty + 46 - abs(k - 4) * 6), (tx + 20, ty + 46 - abs(k - 4) * 6), (tx + 12, ty + 28 - abs(k - 4) * 6)],
                     (232, 228, 220), ow=3)
    # chapéu-coco torto
    hat = Image.new('RGBA', (300 * SS, 200 * SS), (0, 0, 0, 0))
    hp = Pen(hat)
    hp.ellipse(150, 130, 112, 22, pal['hat'])
    hp.poly([(78, 128), (84, 70), (110, 42), (150, 34), (190, 42), (216, 70), (222, 128)], pal['hat'])
    hp.ellipse(150, 70, 70, 34, pal['hat'], ow=0)
    hp.poly([(82, 108), (218, 108), (220, 126), (80, 126)], (70, 70, 74), ow=0)
    hp.ellipse(118, 66, 20, 10, pal['hat_lt'], ow=0)
    hat = hat.rotate(-14, resample=Image.BICUBIC)
    img.alpha_composite(hat, (int((cx - 120) * SS), int((cy - 236) * SS)))
    if dist > 0:
        img = warp(img, dist, seed)
    return img


def warp(img, amount, seed):
    """Distorce: ondas horizontais + rasgos de imagem (como fita danificada)."""
    a = np.array(img)
    h, w = a.shape[:2]
    rng = np.random.default_rng(seed)
    out = np.zeros_like(a)
    ph = rng.random() * 6.28
    for y in range(h):
        sh = int(amount * 14 * SS * math.sin(y / (26 * SS) + ph))
        out[y] = np.roll(a[y], sh, axis=0)
    # rasgos
    for _ in range(int(3 + 5 * amount)):
        y0 = rng.integers(0, h - 20 * SS)
        hh = rng.integers(6 * SS, 22 * SS)
        sh = int(rng.integers(-24, 25) * SS * amount)
        out[y0:y0 + hh] = np.roll(out[y0:y0 + hh], sh, axis=1)
    return Image.fromarray(out)


POSES = {
    #        squash   lean  head(dx,dy,tilt)     braço de trás (cotovelo, mão, ang)          braço da frente                    olhos     boca
    'idle0': dict(sy=1.00, lean=0, head=(0, 0, 0), back=((-130, -330), (-120, -250), 95), front=((120, -340), (130, -255), 85), eyes='normal', mouth='smile'),
    'idle1': dict(sy=0.975, lean=0, head=(0, 6, 1.5), back=((-132, -322), (-124, -244), 95), front=((122, -332), (134, -248), 85), eyes='normal', mouth='smile'),
    'idle2': dict(sy=0.955, lean=0, head=(0, 12, 3), back=((-134, -316), (-128, -238), 97), front=((124, -326), (138, -242), 83), eyes='normal', mouth='smile'),
    'left0': dict(sy=1.0, lean=8, head=(-18, -4, 8), back=((-170, -420), (-280, -470), 200), front=((90, -380), (40, -330), 160), eyes='left', mouth='sing'),
    'left1': dict(sy=1.0, lean=6, head=(-14, -2, 6), back=((-165, -415), (-268, -458), 198), front=((92, -378), (44, -330), 160), eyes='left', mouth='o'),
    'right0': dict(sy=1.0, lean=-8, head=(18, -4, -8), back=((-120, -360), (-60, -320), 20), front=((180, -420), (300, -460), -15), eyes='right', mouth='sing'),
    'right1': dict(sy=1.0, lean=-6, head=(14, -2, -6), back=((-120, -358), (-62, -320), 20), front=((176, -416), (290, -452), -15), eyes='right', mouth='o'),
    'up0': dict(sy=1.06, lean=0, head=(4, -20, -6), back=((-140, -420), (-110, -560), 280), front=((250, -470), (300, -610), -60), eyes='up', mouth='wide'),
    'up1': dict(sy=1.045, lean=0, head=(4, -16, -5), back=((-138, -416), (-112, -548), 280), front=((246, -466), (294, -600), -60), eyes='up', mouth='o'),
    'down0': dict(sy=0.90, lean=0, head=(10, 26, 10), back=((-150, -300), (-150, -190), 100), front=((160, -310), (170, -200), 80), eyes='down', mouth='wide'),
    'down1': dict(sy=0.92, lean=0, head=(8, 20, 8), back=((-148, -304), (-148, -196), 100), front=((158, -312), (168, -206), 80), eyes='down', mouth='o'),
    'hey': dict(sy=1.04, lean=0, head=(0, -10, -4), back=((-180, -470), (-150, -600), 260), front=((250, -480), (290, -600), -60), eyes='closed', mouth='wide', open_=True),
}


def draw_rolo(pose_name, pal_name='normal', dist=0.0, seed=0, eyes=None, mouth=None):
    P = POSES[pose_name]
    pal = PAL[pal_name]
    ax, ay = ANCHOR
    sy = P['sy']
    img = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    pen = Pen(img)

    def Y(dy):
        return ay + dy * sy

    # cauda fina e longa
    pen.hose([(ax - 90, Y(-290)), (ax - 250, Y(-260)), (ax - 300, Y(-120)), (ax - 200, Y(-90)), (ax - 230, Y(-190))], 9, pal['fur_dk'], ow=5)
    # braço de trás
    sh = (ax - 70, Y(-455))
    (ex, ey), (hx, hy), ang = P['back']
    pen.hose([sh, (ax + ex, Y(ey)), (ax + hx, Y(hy))], 20, pal['fur_dk'])
    glove(pen, ax + hx, Y(hy), ang, pal, open_=P.get('open_', False))
    # pernas e botinas
    for side in (-1, 1):
        hip = (ax + side * 42, Y(-250))
        foot = (ax + side * 64, ay - 40)
        pen.hose([hip, (ax + side * 70, Y(-140)), foot], 22, pal['fur_dk'])
    for side in (-1, 1):
        fx = ax + side * 64
        pen.ellipse(fx + 34, ay - 24, 82, 34, pal['shoe'])
        pen.ellipse(fx + 54, ay - 38, 30, 10, pal['shoe_lt'], ow=0)
        pen.poly([(fx - 30, ay - 14), (fx + 100, ay - 14), (fx + 96, ay - 4), (fx - 26, ay - 4)], (60, 60, 62), ow=0)
    # corpo em pera
    pen.poly([(ax - 70, Y(-470)), (ax + 70, Y(-470)), (ax + 112, Y(-380)), (ax + 118, Y(-280)), (ax + 80, Y(-226)),
              (ax - 80, Y(-226)), (ax - 118, Y(-280)), (ax - 110, Y(-380))], pal['fur'])
    # macacão de uma alça
    pen.poly([(ax - 116, Y(-330)), (ax + 116, Y(-330)), (ax + 118, Y(-270)), (ax + 82, Y(-206)), (ax + 26, Y(-196)),
              (ax, Y(-226)), (ax - 26, Y(-196)), (ax - 82, Y(-206)), (ax - 118, Y(-270))], pal['cloth'])
    pen.poly([(ax + 30, Y(-330)), (ax + 64, Y(-330)), (ax + 6, Y(-470)), (ax - 22, Y(-468))], pal['cloth'])
    pen.ellipse(ax + 40, Y(-318), 10, 10, (150, 150, 150), ow=4)
    pen.poly([(ax - 90, Y(-300)), (ax - 40, Y(-300)), (ax - 44, Y(-262)), (ax - 86, Y(-262))], pal['cloth_lt'], ow=4)  # remendo
    pen.line([(ax - 78, Y(-292)), (ax - 52, Y(-270))], 3)
    pen.line([(ax - 52, Y(-292)), (ax - 78, Y(-270))], 3)
    # cabeça (camada própria, gira no pescoço)
    hdx, hdy, tilt = P['head']
    head = draw_head(pal, eyes or P['eyes'], mouth or P['mouth'], dist, seed)
    neck = (300, 362)
    head = head.rotate(tilt, resample=Image.BICUBIC, center=(neck[0] * SS, neck[1] * SS))
    px = ax + 4 + hdx - neck[0]
    py = Y(-462) + hdy - neck[1]
    img.alpha_composite(head, (int(px * SS), int(py * SS)))
    # gravata-borboleta
    bx, by = ax + 10, Y(-452)
    pen.poly([(bx, by), (bx - 44, by - 22), (bx - 44, by + 22)], pal['tie'], ow=4)
    pen.poly([(bx, by), (bx + 44, by - 22), (bx + 44, by + 22)], pal['tie'], ow=4)
    pen.ellipse(bx, by, 12, 12, pal['tie'], ow=4)
    # braço da frente
    shf = (ax + 76, Y(-450))
    (ex, ey), (hx, hy), ang = P['front']
    pen.hose([shf, (ax + ex, Y(ey)), (ax + hx, Y(hy))], 20, pal['fur'])
    glove(pen, ax + hx, Y(hy), ang, pal, point=pose_name.startswith(('left', 'right', 'up')), open_=P.get('open_', False))

    im = img.resize((W, H), Image.LANCZOS)
    if P['lean']:
        im = sparrow.lean(im, P['lean'], ANCHOR)
    if dist > 0:
        im = body_glitch(im, dist, seed)
    return im


def body_glitch(im, amount, seed):
    """Grão + linhas de varredura escuras + um rasgo horizontal (sem mover os pés)."""
    rng = np.random.default_rng(seed + 99)
    a = np.array(im).astype(np.int16)
    h, w = a.shape[:2]
    alpha = a[..., 3] > 0
    noise = rng.integers(-28, 28, (h, w))
    for c in range(3):
        a[..., c] = np.where(alpha, np.clip(a[..., c] + noise * amount, 0, 255), a[..., c])
    for _ in range(int(2 + 3 * amount)):
        y0 = int(rng.integers(80, ANCHOR[1] - 200))
        hh = int(rng.integers(4, 16))
        sh = int(rng.integers(-14, 15) * amount)
        a[y0:y0 + hh] = np.roll(a[y0:y0 + hh], sh, axis=1)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

# ---------------------------------------------------------------- montagem


def build_char(pal_name, name, atlas_name):
    dist = 1.0 if pal_name == 'dist' else 0.0
    frames = []
    cache = {}

    def get(pose, seed=0, **kw):
        k = (pose, seed, tuple(sorted(kw.items())))
        if k not in cache:
            cache[k] = draw_rolo(pose, pal_name, dist, seed, **kw)
        return cache[k]

    extra = dict(eyes='hollow', mouth='grin') if dist else {}
    idle = ['idle0', 'idle0', 'idle1', 'idle1', 'idle2', 'idle2', 'idle2', 'idle2', 'idle1', 'idle1', 'idle1', 'idle0', 'idle0', 'idle0']
    seeds = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6] if dist else [0] * 14
    frames += sparrow.seq(f'{name} idle', [get(p, s, **extra) for p, s in zip(idle, seeds)])
    for d, key in (('LEFT', 'left'), ('DOWN', 'down'), ('UP', 'up'), ('RIGHT', 'right')):
        mouth = {} if not dist else dict(eyes='hollow', mouth='grin')
        a, b = get(key + '0', 7, **mouth), get(key + '1', 8, **mouth)
        frames += sparrow.seq(f'{name} sing {d}', [a, a, b, b, b, b, b, b])
    if dist:
        # sem "hey": a forma distorcida tem um surto de estática
        frames += sparrow.seq(f'{name} glitch', [get('idle0', 20 + i, eyes='hollow', mouth='grin') for i in range(8)])
    else:
        h = get('hey')
        frames += sparrow.seq(f'{name} hey', [h] * 10)
        # transformação: o rosto vai se desfazendo
        g = []
        for i in range(10):
            dd = i / 9
            im = draw_rolo('idle0', 'normal', dd, 30 + i,
                           eyes='hollow' if i >= 5 else 'normal', mouth='grin' if i >= 7 else ('sad' if i >= 3 else 'smile'))
            g.append(im)
        frames += sparrow.seq(f'{name} glitch', g)
    os.makedirs(os.path.join(IMG, 'characters'), exist_ok=True)
    sparrow.save_atlas(frames, os.path.join(IMG, 'characters', atlas_name))
    return cache


def head_icon(pal_name, eyes, mouth, losing=False, dist=0.0, seed=0):
    head = draw_head(PAL[pal_name], eyes, mouth, dist, seed)
    head = head.resize((head.width // SS, head.height // SS), Image.LANCZOS)
    bbox = head.getbbox()
    head = head.crop(bbox)
    s = 146 / max(head.size)
    head = head.resize((int(head.width * s), int(head.height * s)), Image.LANCZOS)
    tile = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    tile.alpha_composite(head, ((150 - head.width) // 2, (150 - head.height) // 2 + 2))
    if losing:
        d = ImageDraw.Draw(tile)
        d.line([(100, 64), (112, 80), (104, 94)], fill=OUT, width=3)   # rachadura
        d.ellipse([22, 70, 32, 86], fill=(200, 220, 235), outline=OUT, width=2)   # gota de suor
    return tile


def build_icons():
    os.makedirs(os.path.join(IMG, 'icons'), exist_ok=True)
    for name, pal, n_eyes, n_mouth, l_eyes, l_mouth, dist in (
            ('rolo', 'normal', 'normal', 'smile', 'down', 'sad', 0.0),
            ('rolo-distorcido', 'dist', 'hollow', 'grin', 'hollow', 'grin', 0.6)):
        a = head_icon(pal, n_eyes, n_mouth, False, dist, 1)
        b = head_icon(pal, l_eyes, l_mouth, True, dist * 1.6, 2)
        icon = Image.new('RGBA', (300, 150), (0, 0, 0, 0))
        icon.alpha_composite(a, (0, 0))
        icon.alpha_composite(b, (150, 0))
        icon.save(os.path.join(IMG, 'icons', f'icon-{name}.png'))


def build_menu_character():
    """Personagem do Story Mode (meio tamanho)."""
    frames = []
    idle = [draw_rolo(p) for p in ('idle0', 'idle1', 'idle2')]
    hey = draw_rolo('hey')
    small = lambda im: im.resize((W // 2, H // 2), Image.LANCZOS)  # noqa: E731
    si = [small(x) for x in idle]
    frames += sparrow.seq('rolo menu idle', [si[0], si[0], si[1], si[1], si[2], si[2], si[2], si[1], si[1], si[0], si[0], si[0]])
    frames += sparrow.seq('rolo menu hey', [small(hey)] * 8)
    os.makedirs(os.path.join(IMG, 'menucharacters'), exist_ok=True)
    sparrow.save_atlas(frames, os.path.join(IMG, 'menucharacters', 'Menu_Rolo'))


def build_portraits():
    """Retratos de diálogo: busto; 'talk' alterna boca aberta/fechada, 'idle' fica parado."""
    frames = []
    exprs = [  # nome, paleta, olhos, boca parada, boca falando, distorção
        ('normal', 'normal', 'normal', 'smile', 'sing', 0.0),
        ('triste', 'normal', 'down', 'sad', 'o', 0.0),
        ('feliz', 'normal', 'closed', 'smile', 'wide', 0.0),
        ('estranho', 'normal', 'hollow', 'smile', 'sing', 0.25),
        ('distorcido', 'dist', 'hollow', 'grin', 'grin', 1.0),
    ]

    def bust(pal, eyes, mouth, dist, seed):
        full = draw_rolo('idle0', pal, dist, seed, eyes=eyes, mouth=mouth)
        b = full.crop((ANCHOR[0] - 300, ANCHOR[1] - 900, ANCHOR[0] + 360, ANCHOR[1] - 360))
        canvas = Image.new('RGBA', (700, 600), (0, 0, 0, 0))
        canvas.alpha_composite(b, (20, 30))
        return canvas
    for name, pal, eyes, m_idle, m_talk, dist in exprs:
        idle = bust(pal, eyes, m_idle, dist, 5)
        talk = bust(pal, eyes, m_talk, dist, 6) if m_talk != m_idle else bust(pal, eyes, m_talk, dist * 1.3, 9)
        frames += sparrow.seq(f'rolo {name} idle', [idle])
        frames += sparrow.seq(f'rolo {name} talk', [talk, talk, talk, idle, idle, idle])
    os.makedirs(os.path.join(IMG, 'dialogue'), exist_ok=True)
    sparrow.save_atlas(frames, os.path.join(IMG, 'dialogue', 'Rolo_Dialogo'))


def contact_sheet(cache_n, cache_d, out):
    poses = ['idle0', 'left0', 'down0', 'up0', 'right0', 'hey']
    sheet = Image.new('RGB', (len(poses) * 330, 2 * 340), (70, 70, 80))
    d = ImageDraw.Draw(sheet)
    for r, (pal, extra) in enumerate((('normal', {}), ('dist', dict(eyes='hollow', mouth='grin')))):
        for c, p in enumerate(poses):
            if pal == 'dist' and p == 'hey':
                continue
            im = draw_rolo(p, pal, 1.0 if pal == 'dist' else 0.0, 3, **extra)
            th = im.resize((330, 330))
            sheet.paste(th, (c * 330, r * 340), th)
            d.rectangle([c * 330, r * 340, c * 330 + 329, r * 340 + 329], outline=(255, 0, 0))
            d.text((c * 330 + 4, r * 340 + 4), p, fill=(255, 255, 0))
    sheet.save(out)


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('sheet',):
        contact_sheet(None, None, sys.argv[2])
    if what in ('all', 'char'):
        build_char('normal', 'rolo', 'Rolo')
        build_char('dist', 'rolo dist', 'Rolo_Distorcido')
    if what in ('all', 'icons'):
        build_icons()
    if what in ('all', 'menu'):
        build_menu_character()
    if what in ('all', 'portraits'):
        build_portraits()
