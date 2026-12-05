"""Arte do mod, desenhada proceduralmente com Pillow.

B1-T: robô-fliperama (cabeça de monitor CRT, corpo de gabinete de arcade, microfone).
Gera atlas Sparrow (.png + .xml) compatíveis com a Psych Engine.
"""
import math
import os
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

RAIZ = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(os.path.dirname(RAIZ), 'Arcade-Showdown')
IMG = os.path.join(MOD, 'images')
SS = 2  # supersampling
FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT_MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
OUT = (16, 10, 24)

PALETTES = {
    'normal': {
        'metal': (150, 164, 196), 'metal_dk': (100, 110, 146), 'metal_lt': (205, 214, 236),
        'body': (98, 62, 200), 'body_dk': (66, 38, 150), 'body_lt': (140, 104, 240),
        'deck': (40, 34, 70), 'screen': (8, 26, 36), 'glow': (70, 240, 255),
        'stick': (255, 70, 90), 'btn': [(255, 214, 64), (90, 255, 140), (80, 170, 255)],
        'boot': (44, 40, 66), 'bulb': (255, 70, 90), 'slot': (255, 214, 64),
    },
    'overdrive': {
        'metal': (98, 96, 112), 'metal_dk': (58, 56, 70), 'metal_lt': (150, 146, 166),
        'body': (150, 26, 46), 'body_dk': (96, 12, 30), 'body_lt': (210, 52, 70),
        'deck': (30, 14, 20), 'screen': (34, 4, 8), 'glow': (255, 48, 64),
        'stick': (255, 220, 60), 'btn': [(255, 90, 40), (255, 40, 90), (255, 200, 60)],
        'boot': (26, 20, 26), 'bulb': (255, 230, 60), 'slot': (255, 70, 70),
    },
}


def font(path, size):
    return ImageFont.truetype(path, size)

# ---------------------------------------------------------------- atlas sparrow


def save_atlas(name, frames, max_w=4096, pad=4):
    """frames: lista de (nome_do_frame, Image). Imagens repetidas (mesmo objeto) dividem o espaço."""
    uniq = {}
    order = []
    for fname, im in frames:
        if id(im) not in uniq:
            bbox = im.getbbox() or (0, 0, 1, 1)
            uniq[id(im)] = {'im': im, 'bbox': bbox, 'crop': im.crop(bbox)}
            order.append(id(im))
    # empacotamento em prateleiras (mais altos primeiro)
    items = sorted(order, key=lambda k: -uniq[k]['crop'].height)
    x = y = shelf_h = 0
    width = 0
    for k in items:
        c = uniq[k]['crop']
        if x + c.width + pad > max_w:
            x = 0
            y += shelf_h + pad
            shelf_h = 0
        uniq[k]['pos'] = (x, y)
        x += c.width + pad
        shelf_h = max(shelf_h, c.height)
        width = max(width, x)
    height = y + shelf_h
    sheet = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    for k in items:
        sheet.paste(uniq[k]['crop'], uniq[k]['pos'])
    lines = ['<?xml version="1.0" encoding="utf-8"?>', f'<TextureAtlas imagePath="{os.path.basename(name)}.png">']
    for fname, im in frames:
        u = uniq[id(im)]
        (px, py), (l, t, r, b) = u['pos'], u['bbox']
        lines.append(f'\t<SubTexture name="{fname}" x="{px}" y="{py}" width="{r - l}" height="{b - t}" '
                     f'frameX="{-l}" frameY="{-t}" frameWidth="{im.width}" frameHeight="{im.height}"/>')
    lines.append('</TextureAtlas>')
    path = os.path.join(IMG, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sheet.save(path + '.png', optimize=True)
    with open(path + '.xml', 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'atlas {name}: {len(order)} quadros únicos, {width}x{height}')


def seq(prefix, imgs):
    return [(f'{prefix}{i:04d}', im) for i, im in enumerate(imgs)]

# ---------------------------------------------------------------- rosto pixelado da tela

FACE_W, FACE_H = 30, 18


def face_image(eyes, mouth, glow):
    f = Image.new('L', (FACE_W, FACE_H), 0)
    d = ImageDraw.Draw(f)
    ex = [(7, 4), (19, 4)]  # canto sup. esquerdo de cada olho (4x6)
    for i, (x, y) in enumerate(ex):
        if eyes == 'normal':
            d.rectangle([x, y, x + 3, y + 5], fill=255)
        elif eyes == 'up':
            d.rectangle([x, y - 2, x + 3, y + 3], fill=255)
        elif eyes == 'side':
            d.rectangle([x + 1, y, x + 4, y + 5], fill=255)
        elif eyes == 'sideL':
            d.rectangle([x - 1, y, x + 2, y + 5], fill=255)
        elif eyes == 'squint':
            d.rectangle([x, y + 3, x + 3, y + 4], fill=255)
        elif eyes == 'closed':
            d.rectangle([x - 1, y + 4, x + 4, y + 4], fill=255)
        elif eyes == 'happy':
            d.line([x - 1, y + 4, x + 1, y + 2], fill=255)
            d.line([x + 2, y + 2, x + 4, y + 4], fill=255)
        elif eyes == 'angry':
            d.rectangle([x, y + 1, x + 3, y + 5], fill=255)
            if i == 0:
                d.polygon([(x, y + 1), (x + 3, y + 3), (x + 3, y + 1)], fill=0)
            else:
                d.polygon([(x, y + 1), (x, y + 3), (x + 3, y + 1)], fill=0)
        elif eyes == 'sad':
            d.rectangle([x, y + 2, x + 3, y + 5], fill=255)
            if i == 0:
                d.polygon([(x, y + 2), (x, y + 3), (x + 3, y + 2)], fill=0)
            else:
                d.polygon([(x + 3, y + 2), (x + 3, y + 3), (x, y + 2)], fill=0)
        elif eyes == 'x':
            d.line([x, y + 1, x + 3, y + 4], fill=255)
            d.line([x + 3, y + 1, x, y + 4], fill=255)
    if mouth == 'smile':
        d.line([10, 12, 11, 13], fill=255)
        d.line([12, 14, 17, 14], fill=255)
        d.line([18, 13, 19, 12], fill=255)
    elif mouth == 'flat':
        d.line([12, 13, 17, 13], fill=255)
    elif mouth == 'open':
        d.rectangle([11, 11, 18, 15], fill=255)
        d.rectangle([12, 12, 17, 14], fill=0)
        d.rectangle([12, 14, 17, 14], fill=150)
    elif mouth == 'wide':
        d.rectangle([9, 11, 20, 15], fill=255)
        d.rectangle([10, 12, 19, 14], fill=0)
    elif mouth == 'o':
        d.rectangle([13, 11, 16, 15], fill=255)
        d.rectangle([14, 12, 15, 14], fill=0)
    elif mouth == 'grin':
        d.rectangle([9, 11, 20, 15], fill=255)
        for xx in range(10, 20, 2):
            d.line([xx, 12, xx, 14], fill=0)
    elif mouth == 'frown':
        d.line([10, 15, 11, 14], fill=255)
        d.line([12, 13, 17, 13], fill=255)
        d.line([18, 14, 19, 15], fill=255)
    elif mouth == 'zig':
        pts = [(9, 13), (11, 11), (13, 14), (15, 11), (17, 14), (19, 11), (20, 13)]
        d.line(pts, fill=255)
    return f


def draw_screen(img, box, eyes, mouth, pal, cracked=False, static=0.0, rng=None):
    """Desenha a tela CRT com rosto pixelado + brilho + scanlines dentro de box (coords SS)."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    scr = Image.new('RGBA', (w, h), pal['screen'] + (255,))
    face = face_image(eyes, mouth, pal['glow']).resize((w, h), Image.NEAREST)
    col = Image.new('RGBA', (w, h), pal['glow'] + (255,))
    glow = face.filter(ImageFilter.GaussianBlur(w / 30))
    glow = glow.point(lambda v: min(255, int(v * 1.6)))
    scr = Image.composite(Image.blend(scr, col, 0.35), scr, glow)
    scr = Image.composite(col, scr, face)
    if static > 0 and rng is not None:
        nz = Image.effect_noise((w // 4, h // 4), 120).resize((w, h), Image.NEAREST)
        nz = nz.point(lambda v: 255 if v > 150 else 0)
        scr = Image.composite(Image.new('RGBA', (w, h), (230, 230, 240, 255)), scr,
                              nz.point(lambda v: int(v * static)))
    d = ImageDraw.Draw(scr)
    for yy in range(0, h, 4 * SS):
        d.line([0, yy, w, yy], fill=(0, 0, 0, 70), width=SS)
    # reflexo
    d.polygon([(w * 0.06, h * 0.08), (w * 0.4, h * 0.08), (w * 0.22, h * 0.32), (w * 0.06, h * 0.32)],
              fill=(255, 255, 255, 38))
    if cracked:
        cx, cy = w * 0.7, h * 0.3
        for a in (10, 60, 140, 200, 280, 330):
            r = w * 0.35
            d.line([cx, cy, cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)) * 0.7],
                   fill=(230, 240, 255, 230), width=2 * SS)
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=int(h * 0.18), fill=255)
    img.paste(scr, (x0, y0), mask)

# ---------------------------------------------------------------- o robô


def limb(d, p0, p1, p2, width, color, ow):
    for a, b in ((p0, p1), (p1, p2)):
        d.line([a, b], fill=OUT, width=width + ow * 2)
    for p in (p0, p1):
        r = width / 2 + ow
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=OUT)
    for a, b in ((p0, p1), (p1, p2)):
        d.line([a, b], fill=color, width=width)
    for p in (p0, p1):
        r = width / 2
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=color)


def blob(d, c, r, color, ow):
    d.ellipse([c[0] - r - ow, c[1] - r - ow, c[0] + r + ow, c[1] + r + ow], fill=OUT)
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=color)


def draw_mic(d, hand, angle, ow, pal):
    """Microfone saindo da mão na direção angle (graus, 0 = direita, -90 = cima)."""
    a = math.radians(angle)
    L = 92 * SS
    tip = (hand[0] + math.cos(a) * L, hand[1] + math.sin(a) * L)
    d.line([hand, tip], fill=OUT, width=22 * SS + ow * 2)
    d.line([hand, tip], fill=(40, 40, 52), width=22 * SS)
    r = 22 * SS
    d.ellipse([tip[0] - r - ow, tip[1] - r - ow, tip[0] + r + ow, tip[1] + r + ow], fill=OUT)
    d.ellipse([tip[0] - r, tip[1] - r, tip[0] + r, tip[1] + r], fill=(170, 176, 196))
    for k in range(-2, 3):
        d.line([tip[0] - r * 0.8, tip[1] + k * 7 * SS, tip[0] + r * 0.8, tip[1] + k * 7 * SS],
               fill=(110, 114, 136), width=SS * 2)


POSES = {
    #        dx  dy   rot   sy    head(dx,dy)  free arm: elbow, hand      mic arm: elbow, hand, mic_angle  eyes  mouth
    'idle0': dict(dx=0, dy=0, rot=0, sy=1.00, head=(0, 0), fe=(-30, 95), fh=(-20, 185), me=(55, 85), mh=(-25, 25), ma=-120, eyes='normal', mouth='smile'),
    'idle1': dict(dx=0, dy=0, rot=0, sy=0.975, head=(0, 6), fe=(-32, 92), fh=(-24, 180), me=(55, 82), mh=(-25, 28), ma=-120, eyes='normal', mouth='smile'),
    'idle2': dict(dx=0, dy=0, rot=0, sy=0.955, head=(0, 12), fe=(-34, 88), fh=(-28, 172), me=(56, 80), mh=(-24, 32), ma=-118, eyes='normal', mouth='smile'),
    'idle3': dict(dx=0, dy=0, rot=0, sy=0.99, head=(0, 2), fe=(-30, 94), fh=(-21, 184), me=(55, 84), mh=(-25, 26), ma=-120, eyes='closed', mouth='smile'),
    'left0': dict(dx=0, dy=0, rot=8, sy=0.98, head=(-14, 0), fe=(-90, 5), fh=(-165, -50), me=(50, 80), mh=(-30, 20), ma=-125, eyes='sideL', mouth='open'),
    'left1': dict(dx=0, dy=0, rot=5.5, sy=0.99, head=(-9, 2), fe=(-85, 15), fh=(-158, -35), me=(52, 82), mh=(-28, 22), ma=-123, eyes='sideL', mouth='open'),
    'right0': dict(dx=0, dy=0, rot=-8, sy=0.98, head=(14, 0), fe=(-40, 90), fh=(-70, 160), me=(85, 30), mh=(150, -10), ma=-30, eyes='side', mouth='wide'),
    'right1': dict(dx=0, dy=0, rot=-5.5, sy=0.99, head=(9, 2), fe=(-38, 92), fh=(-62, 168), me=(85, 35), mh=(160, 0), ma=-35, eyes='side', mouth='wide'),
    'up0': dict(dx=0, dy=-12, rot=0, sy=1.05, head=(0, -16), fe=(-70, -60), fh=(-60, -190), me=(50, 50), mh=(-20, -10), ma=-110, eyes='up', mouth='o'),
    'up1': dict(dx=0, dy=-8, rot=0, sy=1.035, head=(0, -10), fe=(-70, -45), fh=(-65, -170), me=(52, 55), mh=(-22, -5), ma=-112, eyes='up', mouth='o'),
    'down0': dict(dx=0, dy=0, rot=0, sy=0.89, head=(0, 26), fe=(-80, 90), fh=(-140, 150), me=(70, 100), mh=(10, 80), ma=-150, eyes='squint', mouth='wide'),
    'down1': dict(dx=0, dy=0, rot=0, sy=0.915, head=(0, 20), fe=(-75, 92), fh=(-130, 160), me=(68, 98), mh=(5, 75), ma=-145, eyes='squint', mouth='wide'),
    'hey0': dict(dx=0, dy=-10, rot=0, sy=1.03, head=(0, -6), fe=(-110, -70), fh=(-150, -190), me=(110, -60), mh=(150, -170), ma=-80, eyes='happy', mouth='grin'),
    'hey1': dict(dx=0, dy=-6, rot=0, sy=1.02, head=(0, -3), fe=(-105, -60), fh=(-140, -180), me=(105, -55), mh=(145, -160), ma=-82, eyes='happy', mouth='grin'),
}

W, H = 1100, 960
ANCHOR = (550, 880)


def draw_robot(pose, pal_name='normal', eyes=None, mouth=None, static=0.0, scale=1.0, over=None):
    p = dict(POSES[pose])
    p.update(over or {})
    if eyes:
        p['eyes'] = eyes
    if mouth:
        p['mouth'] = mouth
    pal = PALETTES[pal_name]
    od = pal_name == 'overdrive'
    if od and p['eyes'] in ('normal', 'closed', 'sideL', 'side', 'up'):
        p['eyes'] = 'angry'
    if od and p['mouth'] == 'smile':
        p['mouth'] = 'zig'
    Wd, Hd = W * SS, H * SS
    img = Image.new('RGBA', (Wd, Hd), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ow = 6 * SS
    ax, ay = ANCHOR[0] * SS, ANCHOR[1] * SS

    def P(x, y):
        return (ax + x * SS, ay + y * SS)

    # ---- pernas e botas
    for s in (-1, 1):
        limb(d, P(48 * s, -250), P(58 * s, -130), P(54 * s, -40), 40 * SS, pal['metal_dk'], ow)
        d.rounded_rectangle([*P(54 * s - 48, -52), *P(54 * s + 48, -2)], radius=16 * SS, fill=OUT)
        d.rounded_rectangle([*P(54 * s - 42, -46), *P(54 * s + 42, -8)], radius=12 * SS, fill=pal['boot'])
        d.rounded_rectangle([*P(54 * s - 36, -42), *P(54 * s + 10, -34)], radius=4 * SS, fill=pal['metal_lt'])

    sh_y = -445
    shoulders = {'free': (-128, sh_y), 'mic': (128, sh_y)}

    def arm(which):
        sx, sy_ = shoulders[which]
        e = p['fe'] if which == 'free' else p['me']
        h = p['fh'] if which == 'free' else p['mh']
        a0 = P(sx, sy_)
        a1 = P(sx + e[0], sy_ + e[1])
        a2 = P(sx + h[0], sy_ + h[1])
        limb(d, a0, a1, a2, 30 * SS, pal['metal'], ow)
        return a2

    # braço livre atrás do corpo se estiver baixo
    free_behind = p['fh'][1] > 100
    if free_behind:
        hand = arm('free')
        blob(d, hand, 30 * SS, pal['metal_lt'], ow)

    # ---- tronco (gabinete)
    top, bot = -465, -235
    tw, bw = 135, 115
    d.polygon([P(-tw - 6, top - 6), P(tw + 6, top - 6), P(bw + 6, bot + 6), P(-bw - 6, bot + 6)], fill=OUT)
    d.polygon([P(-tw, top), P(tw, top), P(bw, bot), P(-bw, bot)], fill=pal['body'])
    d.polygon([P(tw * 0.55, top), P(tw, top), P(bw, bot), P(bw * 0.6, bot)], fill=pal['body_dk'])
    d.polygon([P(-tw + 10, top + 8), P(-tw * 0.3, top + 8), P(-bw * 0.35, bot - 10), P(-bw + 8, bot - 10)],
              fill=pal['body_lt'])
    # painel de controle
    d.polygon([P(-tw - 18, -385), P(tw + 18, -385), P(tw + 6, -340), P(-tw - 6, -340)], fill=OUT)
    d.polygon([P(-tw - 12, -380), P(tw + 12, -380), P(tw, -346), P(-tw, -346)], fill=pal['deck'])
    # joystick
    d.line([P(-70, -365), P(-78, -405)], fill=OUT, width=12 * SS)
    d.line([P(-70, -365), P(-78, -405)], fill=(30, 30, 30), width=6 * SS)
    blob(d, P(-78, -410), 15 * SS, pal['stick'], 4 * SS)
    d.ellipse([*P(-84, -418), *P(-76, -411)], fill=(255, 255, 255))
    for i, c in enumerate(pal['btn']):
        bx = 0 + i * 38
        d.ellipse([*P(bx - 14, -372), *P(bx + 14, -356)], fill=OUT)
        d.ellipse([*P(bx - 11, -372), *P(bx + 11, -360)], fill=c)
    # porta da moeda
    d.rounded_rectangle([*P(-48, -320), *P(48, -255)], radius=8 * SS, fill=OUT)
    d.rounded_rectangle([*P(-42, -314), *P(42, -261)], radius=6 * SS, fill=pal['body_dk'])
    d.rounded_rectangle([*P(-8, -306), *P(8, -276)], radius=3 * SS, fill=pal['slot'])
    d.rectangle([*P(-3, -302), *P(3, -280)], fill=OUT)
    # pescoço
    d.rectangle([*P(-34, -490), *P(34, -458)], fill=OUT)
    d.rectangle([*P(-26, -490), *P(26, -462)], fill=pal['metal_dk'])

    # ---- cabeça (monitor CRT)
    hx, hy = p['head']
    hl, ht, hr, hb = -142 + hx, -690 + hy, 142 + hx, -478 + hy
    # antena
    d.line([P(40 + hx, ht + 4 - hy + hy), P(70 + hx, ht - 50)], fill=OUT, width=12 * SS)
    d.line([P(40 + hx, ht + 4), P(70 + hx, ht - 50)], fill=pal['metal_dk'], width=6 * SS)
    blob(d, P(70 + hx, ht - 56), 13 * SS, pal['bulb'], 4 * SS)
    d.ellipse([*P(64 + hx, ht - 64), *P(70 + hx, ht - 58)], fill=(255, 255, 255))
    d.rounded_rectangle([*P(hl - 7, ht - 7), *P(hr + 7, hb + 7)], radius=34 * SS, fill=OUT)
    d.rounded_rectangle([*P(hl, ht), *P(hr, hb)], radius=28 * SS, fill=pal['metal'])
    d.rounded_rectangle([*P(hr - 60, ht), *P(hr, hb)], radius=28 * SS, fill=pal['metal_dk'])
    d.rectangle([*P(hr - 60, ht + 6), *P(hr - 40, hb - 6)], fill=pal['metal'])
    d.rounded_rectangle([*P(hl + 14, ht + 10), *P(hl + 150, ht + 24)], radius=6 * SS, fill=pal['metal_lt'])
    # moldura da tela
    sl, st, sr, sb = hl + 24, ht + 32, hr - 44, hb - 26
    d.rounded_rectangle([*P(sl - 6, st - 6), *P(sr + 6, sb + 6)], radius=26 * SS, fill=OUT)
    draw_screen(img, (*map(int, P(sl, st)), *map(int, P(sr, sb))), p['eyes'], p['mouth'], pal,
                static=static, rng=random.Random(1))
    d = ImageDraw.Draw(img)
    # botões laterais do monitor
    for i in range(3):
        yy = st + 18 + i * 36
        d.ellipse([*P(hr - 34, yy), *P(hr - 16, yy + 18)], fill=OUT)
        d.ellipse([*P(hr - 31, yy + 3), *P(hr - 19, yy + 15)], fill=pal['glow'] if i == 0 else pal['metal_lt'])

    # ---- braços na frente
    if not free_behind:
        hand = arm('free')
        blob(d, hand, 30 * SS, pal['metal_lt'], ow)
    mh = arm('mic')
    draw_mic(d, mh, p['ma'], ow, pal)
    blob(d, mh, 32 * SS, pal['metal_lt'], ow)
    d.arc([mh[0] - 22 * SS, mh[1] - 22 * SS, mh[0] + 22 * SS, mh[1] + 22 * SS], 200, 340, fill=OUT, width=3 * SS)

    # ---- aura overdrive
    if od:
        a = img.split()[3].filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(14 * SS))
        aura = Image.new('RGBA', img.size, (255, 30, 50, 0))
        aura.putalpha(a.point(lambda v: int(v * 0.55)))
        img = Image.alpha_composite(aura, img)

    # ---- squash/stretch e rotação em torno dos pés
    if p['sy'] != 1.0:
        nh = int(Hd * p['sy'])
        stretched = img.resize((Wd, nh), Image.LANCZOS)
        img = Image.new('RGBA', (Wd, Hd), (0, 0, 0, 0))
        img.paste(stretched, (0, ay - int(ay * p['sy'])), stretched)
    if p['rot']:
        img = img.rotate(p['rot'], resample=Image.BICUBIC, center=(ax, ay))
    if p['dx'] or p['dy']:
        # translada SEM dar a volta na imagem (o offset antigo jogava pedaços pro outro lado)
        moved = Image.new('RGBA', img.size, (0, 0, 0, 0))
        moved.paste(img, (int(p['dx'] * SS), int(p['dy'] * SS)), img)
        img = moved
    img = img.resize((int(W * scale), int(H * scale)), Image.LANCZOS)
    return img


def glitchify(im, seed, strength=1.0):
    rng = random.Random(seed)
    w, h = im.size
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    y = 0
    while y < h:
        bh = rng.randint(8, 40)
        dx = int(rng.uniform(-40, 40) * strength) if rng.random() < 0.6 else 0
        out.paste(im.crop((0, y, w, y + bh)), (dx, y))
        y += bh
    r, g, b, a = out.split()
    r = ImageChops.offset(r, int(10 * strength), 0)
    b = ImageChops.offset(b, int(-10 * strength), 0)
    a2 = ImageChops.lighter(a, ImageChops.offset(a, int(10 * strength), 0))
    return Image.merge('RGBA', (r, g, b, a2))


def build_character(pal):
    tag = 'B1T' if pal == 'normal' else 'B1T OD'
    I = [draw_robot(f'idle{i}', pal) for i in range(4)]
    idle = [I[0], I[0], I[1], I[1], I[2], I[2], I[2], I[1], I[1], I[0], I[0], I[0], I[3], I[0]]
    frames = seq(f'{tag} idle', idle)
    for direc in ('left', 'down', 'up', 'right'):
        a, b = draw_robot(direc + '0', pal), draw_robot(direc + '1', pal)
        frames += seq(f'{tag} sing {direc.upper()}', [a, a, b, b, b, b, b, b])
    h0, h1 = draw_robot('hey0', pal), draw_robot('hey1', pal)
    frames += seq(f'{tag} hey', [h0, h0, h1, h1, h1, h1, h1, h1, h1, h1])
    if pal == 'normal':
        g = [glitchify(draw_robot('idle0', pal, static=0.6), s, 0.6 + 0.3 * (s % 3)) for s in range(4)]
        frames += seq(f'{tag} glitch', [g[0], g[1], g[2], g[3], g[1], g[2], g[0], g[3]])
    save_atlas('characters/' + ('B1T' if pal == 'normal' else 'B1T_Overdrive'), frames)
    return I[0]


# ---------------------------------------------------------------- ícones

def head_only(pal_name, eyes, mouth, cracked=False):
    pal = PALETTES[pal_name]
    S = 150 * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ow = 5 * SS
    hl, ht, hr, hb = 8 * SS, 28 * SS, 142 * SS, 138 * SS
    d.line([(95 * SS, ht), (112 * SS, 8 * SS)], fill=OUT, width=8 * SS)
    d.line([(95 * SS, ht), (112 * SS, 8 * SS)], fill=pal['metal_dk'], width=4 * SS)
    blob(d, (112 * SS, 10 * SS), 8 * SS, pal['bulb'], 3 * SS)
    d.rounded_rectangle([hl - ow, ht - ow, hr + ow, hb + ow], radius=22 * SS, fill=OUT)
    d.rounded_rectangle([hl, ht, hr, hb], radius=18 * SS, fill=pal['metal'])
    d.rounded_rectangle([hr - 30 * SS, ht, hr, hb], radius=18 * SS, fill=pal['metal_dk'])
    sl, st, sr, sb = hl + 12 * SS, ht + 14 * SS, hr - 24 * SS, hb - 14 * SS
    d.rounded_rectangle([sl - 3 * SS, st - 3 * SS, sr + 3 * SS, sb + 3 * SS], radius=16 * SS, fill=OUT)
    draw_screen(img, (sl, st, sr, sb), eyes, mouth, pal, cracked=cracked)
    if pal_name == 'overdrive':
        a = img.split()[3].filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(6 * SS))
        aura = Image.new('RGBA', img.size, (255, 30, 50, 0))
        aura.putalpha(a.point(lambda v: int(v * 0.6)))
        img = Image.alpha_composite(aura, img)
    return img.resize((150, 150), Image.LANCZOS)


def build_icons():
    os.makedirs(os.path.join(IMG, 'icons'), exist_ok=True)
    for pal, name in (('normal', 'b1t'), ('overdrive', 'b1t-overdrive')):
        ok = head_only(pal, 'normal' if pal == 'normal' else 'angry', 'smile' if pal == 'normal' else 'grin')
        lose = head_only(pal, 'x' if pal == 'normal' else 'sad', 'frown' if pal == 'normal' else 'zig', cracked=True)
        sheet = Image.new('RGBA', (300, 150))
        sheet.paste(ok, (0, 0))
        sheet.paste(lose, (150, 0))
        sheet.save(os.path.join(IMG, 'icons', f'icon-{name}.png'))
    print('ícones ok')

# ---------------------------------------------------------------- menu e diálogo


def build_menu_character():
    f = [draw_robot(f'idle{i}', scale=0.5) for i in range(3)]
    hey = draw_robot('hey0', scale=0.5)
    frames = seq('B1T menu idle', [f[0], f[0], f[1], f[1], f[2], f[2], f[1], f[1], f[0], f[0]])
    frames += seq('B1T menu hey', [hey] * 6)
    save_atlas('menucharacters/Menu_B1T', frames)


def build_dialogue():
    frames = []
    expr = {
        'talk': ('normal', 'smile', 'open'),
        'happy': ('happy', 'grin', 'wide'),
        'angry': ('angry', 'flat', 'wide'),
        'confused': ('sideL', 'flat', 'o'),
    }
    for pal, tag in (('normal', 'B1T'), ('overdrive', 'B1T OD')):
        for name, (eyes, m_idle, m_talk) in expr.items():
            if pal == 'overdrive' and name != 'angry':
                continue
            base = draw_robot('idle0', pal, eyes=eyes, mouth=m_idle, scale=1.15)
            talk = draw_robot('idle0', pal, eyes=eyes, mouth=m_talk, scale=1.15)
            # recorta o busto (cabeça + tronco)
            box = (int(300 * 1.15), int(140 * 1.15), int(800 * 1.15), int(640 * 1.15))
            b, t = base.crop(box), talk.crop(box)
            n = name if pal == 'normal' else 'overdrive'
            frames += [(f'{tag} {n} idle0000', b)]
            frames += seq(f'{tag} {n} talk', [t, t, b, b])
    save_atlas('dialogue/B1T_Dialogue', frames)

# ---------------------------------------------------------------- cenário


def vgrad(w, h, top, bottom):
    g = Image.new('RGB', (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        g.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return g.resize((w, h))


def neon_text(size_img, text, fsize, color, pos, blur=10):
    w, h = size_img
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font(FONT_BOLD, fsize)
    d.text(pos, text, font=f, fill=color + (255,), anchor='mm')
    glow = layer.filter(ImageFilter.GaussianBlur(blur))
    core = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(core).text(pos, text, font=f, fill=(255, 255, 255, 255), anchor='mm', stroke_width=0)
    core = core.filter(ImageFilter.GaussianBlur(1))
    out = Image.alpha_composite(glow, glow)
    out = Image.alpha_composite(out, layer)
    tint = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(tint).text(pos, text, font=f, fill=tuple(min(255, c + 140) for c in color) + (255,),
                              anchor='mm')
    tint = tint.filter(ImageFilter.MinFilter(3)) if fsize > 40 else tint
    return Image.alpha_composite(out, tint)


def build_stage():
    d_out = os.path.join(IMG, 'arcade')
    os.makedirs(d_out, exist_ok=True)
    rng = random.Random(42)

    # parede do fundo (scroll 0.6)
    w, h = 2600, 1400
    wall = vgrad(w, h, (20, 8, 40), (46, 18, 76)).convert('RGBA')
    d = ImageDraw.Draw(wall)
    for x in range(0, w, 160):
        d.rectangle([x, 0, x + 6, h], fill=(30, 12, 54))
    for y in range(80, h, 120):
        d.line([0, y, w, y], fill=(36, 16, 64), width=3)
    # faixas de neon horizontais
    for y, c in ((260, (0, 220, 255)), (300, (255, 60, 230))):
        strip = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(strip).line([0, y, w, y], fill=c + (255,), width=6)
        wall = Image.alpha_composite(wall, strip.filter(ImageFilter.GaussianBlur(8)))
        wall = Image.alpha_composite(wall, strip)
    # pôsteres
    d = ImageDraw.Draw(wall)
    posters = [('HI-SCORE', (255, 214, 64)), ('1UP', (90, 255, 140)), ('PRESS START', (80, 170, 255)),
               ('BOSS RUSH', (255, 70, 90)), ('COMBO x99', (255, 60, 230))]
    for i, x in enumerate(range(200, w - 200, 470)):
        txt, c = posters[i % len(posters)]
        if x + 226 > 950 and x < 1760:
            continue  # espaço da placa ARCADE
        y = 420 + (i % 2) * 40
        d.rectangle([x - 6, y - 6, x + 226, y + 306], fill=(10, 4, 20))
        d.rectangle([x, y, x + 220, y + 300], fill=tuple(int(v * 0.35) for v in c))
        for k in range(6):
            yy = y + 30 + k * 40
            d.rectangle([x + 20 + (k * 13) % 50, yy, x + 200 - (k * 29) % 70, yy + 16], fill=tuple(int(v * 0.6) for v in c))
        d.text((x + 110, y + 270), txt, font=font(FONT_BOLD, 26), fill=c, anchor='mm')
    wall.convert('RGB').save(os.path.join(d_out, 'wall.png'), optimize=True)

    # placa "ARCADE" piscando (2 quadros) — sprite animado
    sw, sh = 900, 260
    on = Image.new('RGBA', (sw, sh), (0, 0, 0, 0))
    dd = ImageDraw.Draw(on)
    dd.rounded_rectangle([20, 20, sw - 20, sh - 20], radius=40, outline=(255, 60, 230), width=8)
    on = Image.alpha_composite(on.filter(ImageFilter.GaussianBlur(10)), on)
    on = Image.alpha_composite(on, neon_text((sw, sh), 'ARCADE', 150, (0, 220, 255), (sw // 2, sh // 2 + 6), 16))
    off = on.copy()
    off.putalpha(on.split()[3].point(lambda v: int(v * 0.25)))
    half = on.copy()
    a = half.split()[3]
    # metade da placa apagada
    mask = Image.new('L', (sw, sh), 255)
    ImageDraw.Draw(mask).rectangle([sw // 2 + 60, 0, sw, sh], fill=70)
    half.putalpha(ImageChops.multiply(a, mask))
    save_atlas('arcade/sign', seq('sign on', [on]) + seq('sign flicker', [on, off, on, half, off, on]))

    # fileira de fliperamas (scroll 0.85)
    w, h = 2800, 760
    cab = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    cols = [(255, 70, 90), (80, 170, 255), (90, 255, 140), (255, 214, 64), (255, 60, 230), (0, 220, 255)]
    for i, x in enumerate(range(20, w - 200, 230)):
        c = cols[i % len(cols)]
        body = (34, 22, 60) if i % 2 else (44, 26, 74)
        top = 110 + (i % 3) * 14
        L = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        d.polygon([(x, top), (x + 190, top), (x + 200, top + 70), (x + 190, h), (x, h), (x - 10, top + 70)], fill=OUT)
        d.polygon([(x + 6, top + 6), (x + 184, top + 6), (x + 192, top + 72), (x + 184, h), (x + 6, h), (x - 2, top + 72)], fill=body)
        d.rectangle([x + 14, top + 14, x + 176, top + 64], fill=c)
        d.text((x + 95, top + 39), ['ZAP!', 'BLOX', 'SNAKE', 'RACER', 'ORBIT', 'BEAT'][i % 6], font=font(FONT_BOLD, 28),
               fill=(20, 10, 30), anchor='mm')
        # tela
        d.rectangle([x + 18, top + 90, x + 172, top + 230], fill=OUT)
        scr = vgrad(146, 132, tuple(v // 3 for v in c), tuple(v // 6 for v in c)).convert('RGBA')
        sd = ImageDraw.Draw(scr)
        for k in range(8):
            px, py = rng.randint(10, 130), rng.randint(10, 116)
            sd.rectangle([px, py, px + 8, py + 8], fill=c)
        for yy in range(0, 132, 4):
            sd.line([0, yy, 146, yy], fill=(0, 0, 0, 80))
        L.paste(scr, (x + 22, top + 94))
        d.polygon([(x - 4, top + 250), (x + 194, top + 250), (x + 210, top + 300), (x - 20, top + 300)], fill=(20, 14, 36))
        d.ellipse([x + 30, top + 262, x + 50, top + 282], fill=cols[(i + 2) % 6])
        for k in range(3):
            d.ellipse([x + 100 + k * 26, top + 266, x + 116 + k * 26, top + 280], fill=cols[(i + k + 3) % 6])
        d.rectangle([x + 70, top + 360, x + 120, top + 420], fill=(20, 14, 36))
        d.rectangle([x + 90, top + 372, x + 100, top + 408], fill=(255, 214, 64))
        glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(glow).rectangle([x + 10, top + 80, x + 180, top + 240], fill=c + (120,))
        cab = Image.alpha_composite(cab, glow.filter(ImageFilter.GaussianBlur(22)))
        cab = Image.alpha_composite(cab, L)
    shade = vgrad(w, h, (0, 0, 0), (0, 0, 0)).convert('RGBA')
    shade.putalpha(vgrad(w, h, (0, 0, 0), (150, 150, 150)).convert('L'))
    cab = Image.alpha_composite(cab, Image.composite(shade, Image.new('RGBA', (w, h)), cab.split()[3]))
    cab.save(os.path.join(d_out, 'cabinets.png'), optimize=True)

    # chão xadrez em perspectiva (scroll 1)
    w, h = 3200, 700
    floor = Image.new('RGB', (w, h), (14, 8, 26))
    d = ImageDraw.Draw(floor)
    vx = w / 2
    horizon = -900
    rows = []
    z = 1.0
    y = 0
    k = 0
    while y < h:
        y2 = y + 28 + k * 9
        rows.append((y, y2))
        y = y2
        k += 1
    for r, (y0, y1) in enumerate(rows):
        for cidx in range(-40, 40):
            def xat(yy, cc):
                return vx + cc * 120 * (yy - horizon) / (0 - horizon)
            pts = [(xat(y0, cidx), y0), (xat(y0, cidx + 1), y0), (xat(y1, cidx + 1), y1), (xat(y1, cidx), y1)]
            if (r + cidx) % 2 == 0:
                d.polygon(pts, fill=(36, 20, 66))
            else:
                d.polygon(pts, fill=(22, 12, 42))
    lines = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lines)
    ld.line([0, 2, w, 2], fill=(0, 220, 255, 255), width=5)
    for cidx in range(-40, 41, 2):
        ld.line([(vx + cidx * 120, 0), (vx + cidx * 120 * (h - horizon) / (-horizon), h)], fill=(255, 60, 230, 60), width=2)
    floor = Image.alpha_composite(floor.convert('RGBA'), lines.filter(ImageFilter.GaussianBlur(4)))
    floor = Image.alpha_composite(floor, lines)
    # escurece as bordas
    vign = Image.new('L', (w, h), 0)
    ImageDraw.Draw(vign).ellipse([-w * 0.1, -h * 0.6, w * 1.1, h * 1.6], fill=255)
    vign = vign.filter(ImageFilter.GaussianBlur(120))
    floor = Image.composite(floor, Image.new('RGBA', (w, h), (6, 2, 12, 255)), vign)
    floor.convert('RGB').save(os.path.join(d_out, 'floor.png'), optimize=True)

    # luzes do teto em primeiro plano (scroll 1.3, blend add)
    w, h = 2800, 500
    lights = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for i, x in enumerate(range(150, w, 520)):
        c = cols[(i * 2) % len(cols)]
        cone = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(cone).polygon([(x - 30, 0), (x + 30, 0), (x + 220, h), (x - 220, h)], fill=c + (70,))
        lights = Image.alpha_composite(lights, cone.filter(ImageFilter.GaussianBlur(30)))
    lights.save(os.path.join(d_out, 'lights.png'), optimize=True)

    # luz de alarme (overdrive)
    al = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    ImageDraw.Draw(al).ellipse([56, 56, 456, 456], fill=(255, 30, 40, 255))
    al = al.filter(ImageFilter.GaussianBlur(70))
    al.save(os.path.join(d_out, 'alarm.png'))

    # vinheta de estática (glitch note)
    st = Image.effect_noise((640, 360), 90).convert('L').resize((1280, 720), Image.NEAREST)
    st = Image.merge('RGBA', (st, st, st, st.point(lambda v: 140 if v > 128 else 60)))
    d = ImageDraw.Draw(st)
    for yy in range(0, 720, 6):
        d.line([0, yy, 1280, yy], fill=(0, 0, 0, 120), width=2)
    st.save(os.path.join(d_out, 'static.png'), optimize=True)
    print('cenário ok')

# ---------------------------------------------------------------- telas de menu


def build_menus():
    rng = random.Random(7)
    # fundo da semana no Story Mode (1280x386)
    w, h = 1280, 386
    bg = vgrad(w, h, (26, 10, 50), (70, 20, 90)).convert('RGBA')
    d = ImageDraw.Draw(bg)
    for x in range(-400, w + 400, 80):
        d.line([(w / 2 + (x - w / 2) * 0.25, 200), (x, h)], fill=(255, 60, 230, 90), width=2)
    for y in (220, 240, 270, 310, 360):
        d.line([0, y, w, y], fill=(0, 220, 255), width=2)
    d.rectangle([0, 0, w, 200], fill=(18, 6, 36))
    for i in range(70):
        x, y = rng.randint(0, w), rng.randint(0, 190)
        d.rectangle([x, y, x + 2, y + 2], fill=(255, 255, 255))
    bg = Image.alpha_composite(bg, neon_text((w, h), 'ARCADE', 120, (0, 220, 255), (w // 2, 110), 14))
    os.makedirs(os.path.join(IMG, 'menubackgrounds'), exist_ok=True)
    bg.convert('RGB').save(os.path.join(IMG, 'menubackgrounds', 'menu_arcade.png'))

    # título da semana (aparece na lista do Story Mode)
    t = Image.new('RGBA', (520, 100), (0, 0, 0, 0))
    td = ImageDraw.Draw(t)
    td.text((260, 50), 'VS. B1-T', font=font(FONT_BOLD, 72), fill=(255, 255, 255), anchor='mm',
            stroke_width=6, stroke_fill=(0, 0, 0))
    os.makedirs(os.path.join(IMG, 'storymenu'), exist_ok=True)
    t.crop(t.getbbox()).save(os.path.join(IMG, 'storymenu', 'arcade-week.png'))

    # ícone do mod (pack.png 150x150)
    p = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    pd = ImageDraw.Draw(p)
    pd.rounded_rectangle([4, 4, 146, 146], radius=26, fill=(40, 16, 70), outline=(0, 220, 255), width=5)
    p.alpha_composite(head_only('normal', 'happy', 'grin').resize((118, 118), Image.LANCZOS), (16, 10))
    p.save(os.path.join(MOD, 'pack.png'))

    # conquistas 150x150
    os.makedirs(os.path.join(IMG, 'achievements'), exist_ok=True)
    ach = {
        'arcade_champion': ('normal', 'x', 'frown', (255, 214, 64), 'TOP 1'),
        'arcade_glitchfree': ('overdrive', 'sad', 'zig', (255, 48, 64), '0 BUG'),
        'arcade_perfect_coin': ('normal', 'happy', 'grin', (90, 255, 140), 'FC'),
    }
    for key, (pal, eyes, mouth, col, label) in ach.items():
        a = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
        ad = ImageDraw.Draw(a)
        ad.rounded_rectangle([3, 3, 147, 147], radius=20, fill=(20, 10, 36), outline=col, width=6)
        a.alpha_composite(head_only(pal, eyes, mouth).resize((96, 96), Image.LANCZOS), (27, 8))
        ad.text((75, 124), label, font=font(FONT_BOLD, 24), fill=col, anchor='mm', stroke_width=3,
                stroke_fill=(0, 0, 0))
        a.save(os.path.join(IMG, 'achievements', key + '.png'))

    # ícones de créditos
    os.makedirs(os.path.join(IMG, 'credits'), exist_ok=True)
    c = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    cd = ImageDraw.Draw(c)
    cd.rounded_rectangle([5, 5, 145, 145], radius=28, fill=(30, 16, 56), outline=(0, 220, 255), width=6)
    cd.text((75, 78), '</>', font=font(FONT_MONO, 52), fill=(255, 214, 64), anchor='mm')
    c.save(os.path.join(IMG, 'credits', 'claude.png'))
    head_only('normal', 'normal', 'smile').save(os.path.join(IMG, 'credits', 'b1t.png'))
    print('menus ok')


# ---------------------------------------------------------------- tela de título e menu principal


def synth_sky(w, h, rng, sun=True):
    """Céu synthwave com sol listrado, estrelas e grade no chão."""
    img = vgrad(w, h, (14, 4, 34), (120, 30, 110)).convert('RGBA')
    d = ImageDraw.Draw(img)
    horizon = int(h * 0.62)
    for i in range(160):
        x, y = rng.randint(0, w), rng.randint(0, int(horizon * 0.8))
        r = rng.choice((1, 1, 1, 2))
        d.ellipse([x, y, x + r, y + r], fill=(255, 255, 255, rng.randint(120, 255)))
    if sun:
        R = int(h * 0.27)
        cx, cy = w // 2, horizon - int(R * 0.35)
        sunl = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        sg = vgrad(2 * R, 2 * R, (255, 230, 90), (255, 60, 150)).convert('RGBA')
        m = Image.new('L', (2 * R, 2 * R), 0)
        md = ImageDraw.Draw(m)
        md.ellipse([0, 0, 2 * R - 1, 2 * R - 1], fill=255)
        for k in range(7):
            yy = int(R * 1.0 + k * R * 0.15)
            md.rectangle([0, yy, 2 * R, yy + 3 + k * 2], fill=0)
        sunl.paste(sg, (cx - R, cy - R), m)
        glow = sunl.filter(ImageFilter.GaussianBlur(40))
        img = Image.alpha_composite(img, glow)
        img = Image.alpha_composite(img, sunl)
    # chão em grade
    g = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    gd.rectangle([0, horizon, w, h], fill=(18, 4, 36, 255))
    vx = w / 2
    for k in range(-30, 31):
        gd.line([(vx + k * 18, horizon), (vx + k * 260, h)], fill=(255, 60, 230, 200), width=2)
    y, step = horizon, 6
    while y < h:
        gd.line([0, y, w, y], fill=(0, 220, 255, 220), width=2)
        y += step
        step = int(step * 1.35) + 2
    img = Image.alpha_composite(img, g.filter(ImageFilter.GaussianBlur(3)))
    img = Image.alpha_composite(img, g)
    return img, horizon


def cabinet_skyline(w, h, horizon, rng, count=9, scale=1.0):
    """Silhuetas de fliperamas gigantes no horizonte."""
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cols = [(255, 70, 90), (80, 170, 255), (90, 255, 140), (255, 214, 64), (255, 60, 230), (0, 220, 255)]
    x = -40
    while x < w:
        cw = int(rng.randint(90, 150) * scale)
        ch = int(rng.randint(150, 260) * scale)
        top = horizon - ch
        d.polygon([(x, top), (x + cw, top), (x + cw + 8, top + ch * 0.3), (x + cw, horizon + 2), (x, horizon + 2),
                   (x - 8, top + ch * 0.3)], fill=(20, 6, 40))
        c = rng.choice(cols)
        d.rectangle([x + 10, top + int(ch * 0.33), x + cw - 10, top + int(ch * 0.62)], fill=c + (170,))
        d.rectangle([x + 6, top + 6, x + cw - 6, top + int(ch * 0.15)], fill=c + (230,))
        x += cw + rng.randint(10, 60)
    glow = layer.filter(ImageFilter.GaussianBlur(10))
    return Image.alpha_composite(glow, layer)


def build_title():
    rng = random.Random(2026)
    W_, H_ = 1280, 720
    bg, horizon = synth_sky(W_, H_, rng)
    bg = Image.alpha_composite(bg, cabinet_skyline(W_, H_, horizon, rng))
    vign = Image.new('L', (W_, H_), 0)
    ImageDraw.Draw(vign).ellipse([-200, -200, W_ + 200, H_ + 260], fill=255)
    vign = vign.filter(ImageFilter.GaussianBlur(120))
    bg = Image.composite(bg, Image.new('RGBA', (W_, H_), (6, 0, 14, 255)), vign)
    bg.convert('RGB').save(os.path.join(IMG, 'titleBG.png'))

    # ---- logo (animação "logo bumpin")
    LW, LH = 780, 470
    base = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    big = font(FONT_BOLD, 210)
    mid = font(FONT_BOLD, 64)
    small = font(FONT_BOLD, 54)
    # "B1-T" com extrusão 3D e degradê
    txt, pos = 'B1-T', (LW // 2 + 10, 215)
    ext = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    ed = ImageDraw.Draw(ext)
    depth = 16
    ed.text((pos[0] + depth, pos[1] + depth), txt, font=big, anchor='mm', fill=OUT, stroke_width=12, stroke_fill=OUT)
    for i in range(depth, 0, -1):
        ed.text((pos[0] + i, pos[1] + i), txt, font=big, anchor='mm', fill=(70, 26, 130))
    base = Image.alpha_composite(base, ext)
    st = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    ImageDraw.Draw(st).text(pos, txt, font=big, anchor='mm', fill=OUT, stroke_width=12, stroke_fill=OUT)
    base = Image.alpha_composite(base, st)
    mask = Image.new('L', (LW, LH), 0)
    ImageDraw.Draw(mask).text(pos, txt, font=big, anchor='mm', fill=255)
    bx0, by0, bx1, by1 = mask.getbbox()
    grad = Image.new('RGBA', (LW, LH), (255, 120, 40, 255))
    grad.paste(vgrad(LW, by1 - by0, (255, 250, 150), (255, 110, 40)).convert('RGBA'), (0, by0))
    gl = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    gl.paste(grad, (0, 0), mask)
    base = Image.alpha_composite(base, gl)
    shine = Image.new('L', (LW, LH), 0)
    ImageDraw.Draw(shine).rectangle([0, 0, LW, (by0 + by1) // 2 - 10], fill=80)
    hl = Image.new('RGBA', (LW, LH), (255, 255, 255, 0))
    hl.putalpha(ImageChops.multiply(mask, shine))
    base = Image.alpha_composite(base, hl)
    # "VS." em neon
    base = Image.alpha_composite(base, neon_text((LW, LH), 'VS.', 70, (0, 220, 255), (95, 70), 8))
    vs = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    ImageDraw.Draw(vs).text((95, 70), 'VS.', font=mid, anchor='mm', fill=(210, 255, 255), stroke_width=5,
                            stroke_fill=OUT)
    base = Image.alpha_composite(base, vs)
    # faixa "ARCADE SHOWDOWN"
    rib = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rib)
    y0 = 345
    rd.polygon([(40, y0 + 10), (LW - 40, y0 - 10), (LW - 30, y0 + 80), (30, y0 + 100)], fill=OUT)
    rd.polygon([(52, y0 + 20), (LW - 52, y0), (LW - 44, y0 + 70), (44, y0 + 88)], fill=(255, 60, 200))
    rd.polygon([(52, y0 + 20), (LW - 52, y0), (LW - 50, y0 + 22), (50, y0 + 42)], fill=(255, 130, 230))
    base = Image.alpha_composite(base, rib)
    tl = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    ImageDraw.Draw(tl).text((LW // 2, y0 + 46), 'ARCADE SHOWDOWN', font=small, anchor='mm', fill=(255, 255, 255),
                            stroke_width=5, stroke_fill=OUT)
    tl = tl.rotate(1.8, resample=Image.BICUBIC, center=(LW // 2, y0 + 46))
    base = Image.alpha_composite(base, tl)
    # moedinha
    coin = Image.new('RGBA', (LW, LH), (0, 0, 0, 0))
    cd = ImageDraw.Draw(coin)
    cx, cy, r = LW - 70, 70, 44
    cd.ellipse([cx - r - 6, cy - r - 6, cx + r + 6, cy + r + 6], fill=OUT)
    cd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 200, 40))
    cd.ellipse([cx - r + 10, cy - r + 10, cx + r - 10, cy + r - 10], outline=(200, 130, 0), width=5)
    cd.text((cx, cy + 2), '1', font=font(FONT_BOLD, 48), anchor='mm', fill=(160, 90, 0))
    coin = coin.rotate(-15, resample=Image.BICUBIC, center=(cx, cy))
    base = Image.alpha_composite(base, coin)

    frames = []
    pad = 40
    canvas_w, canvas_h = LW + pad * 2, LH + pad * 2
    for sc in (1.07, 1.05, 1.035, 1.02, 1.01, 1.004, 1.0, 1.0):
        f = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
        b = base.resize((int(LW * sc), int(LH * sc)), Image.LANCZOS)
        f.alpha_composite(b, ((canvas_w - b.width) // 2, (canvas_h - b.height) // 2))
        frames.append(f)
    save_atlas('logoBumpin', seq('logo bumpin', frames))

    # ---- B1-T dançando (substitui a GF na tela de título)
    lean = [1.5, 3.5, 5, 5.5, 5, 4, 3, 2]
    bob = [0.95, 0.97, 0.985, 1.0, 1.0, 1.0, 0.995, 0.99]
    dance = []
    for side in (1, -1):
        for i in range(8):
            over = dict(rot=lean[i] * side, sy=bob[i], eyes='happy', mouth='grin' if i < 4 else 'smile',
                        head=(0, int((1 - bob[i]) * 300)))
            if side == -1:
                over.update(fe=(-110, -70), fh=(-150, -190))
            dance.append(draw_robot('idle0', over=over, scale=0.72))
    save_atlas('gfDanceTitle', seq('B1T title dance', dance))

    # ---- "aperte enter" (branco: a engine colore o texto sozinha)
    tw, th = 1140, 110
    def enter(text, glow):
        im = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
        size = 58
        while ImageDraw.Draw(im).textlength(text, font=font(FONT_BOLD, size)) > tw - 60:
            size -= 2
        f = font(FONT_BOLD, size)
        if glow:
            g = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
            ImageDraw.Draw(g).text((tw // 2, th // 2), text, font=f, anchor='mm', fill=(255, 255, 255, 255),
                                   stroke_width=10, stroke_fill=(255, 255, 255))
            im = Image.alpha_composite(im, g.filter(ImageFilter.GaussianBlur(10)))
        ImageDraw.Draw(im).text((tw // 2, th // 2), text, font=f, anchor='mm', fill=(255, 255, 255),
                                stroke_width=6, stroke_fill=OUT)
        return im
    idle = enter('INSIRA UMA FICHA  -  APERTE ENTER', False)
    pressed = enter('INSIRA UMA FICHA  -  APERTE ENTER', True)
    go = enter('FICHA INSERIDA!', True)
    save_atlas('titleEnter', seq('ENTER IDLE', [idle]) + seq('ENTER PRESSED', [pressed, go]) +
               seq('ENTER FREEZE', [go]))
    print('tela de título ok')


def build_main_menu():
    rng = random.Random(77)
    W_, H_ = 1286, 730
    bg, horizon = synth_sky(W_, H_, rng, sun=False)
    bg = Image.alpha_composite(bg, cabinet_skyline(W_, H_, horizon, rng, scale=1.25))
    # placa de neon no alto
    bg = Image.alpha_composite(bg, neon_text((W_, H_), 'ARCADE', 96, (0, 220, 255), (W_ // 2, 120), 14))
    # B1-T acenando à direita (fora da coluna central dos botões)
    robo = draw_robot('hey1', scale=0.62)
    bg.alpha_composite(robo, (W_ - robo.width + 150, H_ - robo.height - 8))
    # moedas espalhadas pelo chão
    d = ImageDraw.Draw(bg)
    for i in range(10):
        x, y = rng.randint(140, W_ - 140), rng.randint(horizon + 60, H_ - 30)
        r = rng.randint(10, 18)
        d.ellipse([x - r - 3, y - r * 0.5 - 3, x + r + 3, y + r * 0.5 + 3], fill=OUT)
        d.ellipse([x - r, y - r * 0.5, x + r, y + r * 0.5], fill=(255, 200, 40))
    vign = Image.new('L', (W_, H_), 0)
    ImageDraw.Draw(vign).ellipse([-260, -220, W_ + 260, H_ + 220], fill=255)
    vign = vign.filter(ImageFilter.GaussianBlur(110))
    bg = Image.composite(bg, Image.new('RGBA', (W_, H_), (6, 0, 14, 255)), vign).convert('RGB')
    bg.save(os.path.join(IMG, 'menuBG.png'))
    # versão dessaturada (a engine pinta de rosa quando você confirma uma opção)
    from PIL import ImageOps, ImageEnhance
    g = ImageOps.autocontrast(ImageOps.grayscale(bg), cutoff=1)
    g = ImageEnhance.Brightness(g.convert('RGB')).enhance(1.45)
    g.save(os.path.join(IMG, 'menuDesat.png'))
    print('menu principal ok')



if __name__ == '__main__':
    import sys
    what = sys.argv[1:] or ['char', 'icons', 'menuchar', 'dialogue', 'stage', 'menus', 'title', 'mainmenu']
    if 'char' in what:
        build_character('normal')
        build_character('overdrive')
    if 'icons' in what:
        build_icons()
    if 'menuchar' in what:
        build_menu_character()
    if 'dialogue' in what:
        build_dialogue()
    if 'stage' in what:
        build_stage()
    if 'menus' in what:
        build_menus()
    if 'title' in what:
        build_title()
    if 'mainmenu' in what:
        build_main_menu()
