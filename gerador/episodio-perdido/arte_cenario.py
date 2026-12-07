"""Cenário (rua P&B que se repete), efeitos de filme, menus, tela de título e ícones.

Tudo em tons de cinza, como um desenho de 1930: contorno grosso, cores chapadas,
hachuras e grão de filme.
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.join(REPO, 'skills', 'fnf-psych-mod', 'scripts'))
sys.path.insert(0, AQUI)
import sparrow  # noqa: E402
import arte_rolo as R  # noqa: E402

MOD = os.path.join(REPO, 'Episodio-Perdido')
IMG = os.path.join(MOD, 'images')
OUT = (16, 16, 16)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
FONT_SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SS = 2


def font(size, path=FONT):
    return ImageFont.truetype(path, size)


def g(v, a=255):
    return (v, v, v, a)


def vgrad(w, h, top, bottom):
    a = np.linspace(top, bottom, h)[:, None].repeat(w, 1)
    a = np.stack([a, a, a, np.full_like(a, 255)], -1)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def grain(img, amount=10, seed=0):
    a = np.array(img).astype(np.int16)
    rng = np.random.default_rng(seed)
    n = rng.integers(-amount, amount + 1, a.shape[:2])
    for c in range(3):
        a[..., c] = np.clip(a[..., c] + n, 0, 255)
    return Image.fromarray(a.astype(np.uint8))


def hatch(img, box, step=14, width=2, color=(0, 0, 0, 70)):
    """Hachura diagonal só dentro da caixa."""
    x0, y0, x1, y1 = [int(v) for v in box]
    lay = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    for x in range(-(y1 - y0), x1 - x0, step):
        d.line([(x, y1 - y0), (x + (y1 - y0) // 3, 0)], fill=color, width=width)
    img.alpha_composite(lay, (x0, y0))


def rect(d, box, fill, ow=6):
    x0, y0, x1, y1 = box
    d.rectangle([x0 - ow, y0 - ow, x1 + ow, y1 + ow], fill=OUT)
    d.rectangle(box, fill=fill)


def fit_text(text, max_w, size, path=FONT):
    while size > 10:
        f = font(size, path)
        if ImageDraw.Draw(Image.new('L', (1, 1))).textlength(text, font=f) <= max_w:
            return f
        size -= 2
    return font(size, path)


def outlined_text(d, xy, text, f, fill, stroke=6, anchor='mm', stroke_fill=OUT):
    d.text(xy, text, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill)

# ---------------------------------------------------------------- cenário


def building_strip(w=1800, h=1000, seed=4):
    """Faixa de prédios que emenda perfeitamente nas laterais (a rua se repete)."""
    rng = np.random.default_rng(seed)
    S = SS
    img = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x = 30
    names = ['CINEMA', 'HOTEL', 'BARBEARIA', 'PADARIA', 'ARMAZÉM', 'TEATRO']
    k = 0
    while x < w - 120:
        bw = int(rng.integers(230, 360))
        if x + bw > w - 30:
            bw = w - 30 - x
        if bw < 150:
            break
        bh = int(rng.integers(520, 900))
        top = h - bh
        tone = int(rng.choice([96, 112, 128, 144]))
        box = (x * S, top * S, (x + bw) * S, h * S)
        rect(d, box, g(tone), 6 * S)
        # cornija
        rect(d, ((x - 10) * S, top * S, (x + bw + 10) * S, (top + 26) * S), g(tone - 30), 5 * S)
        # tijolinhos sugeridos
        for yy in range(top + 50, h - 160, 36):
            for xx in range(x + 10 + (18 if (yy // 36) % 2 else 0), x + bw - 40, 70):
                if rng.random() < 0.25:
                    d.rectangle([xx * S, yy * S, (xx + 30) * S, (yy + 14) * S], fill=g(tone - 14))
        # janelas
        cols = max(2, bw // 90)
        wx_step = bw / cols
        for row, yy in enumerate(range(top + 70, h - 260, 130)):
            for c in range(cols):
                wx = int(x + wx_step * c + wx_step / 2 - 26)
                lit = rng.random() < 0.3
                wfill = g(210 if lit else 34)
                rect(d, (wx * S, yy * S, (wx + 52) * S, (yy + 78) * S), wfill, 4 * S)
                d.line([((wx + 26) * S, yy * S), ((wx + 26) * S, (yy + 78) * S)], fill=OUT, width=3 * S)
                d.line([(wx * S, (yy + 38) * S), ((wx + 52) * S, (yy + 38) * S)], fill=OUT, width=3 * S)
                if not lit and rng.random() < 0.15:
                    # alguém olhando da janela (dois pontinhos brancos)
                    d.ellipse([(wx + 14) * S, (yy + 16) * S, (wx + 20) * S, (yy + 22) * S], fill=g(230))
                    d.ellipse([(wx + 30) * S, (yy + 16) * S, (wx + 36) * S, (yy + 22) * S], fill=g(230))
        # porta + toldo + placa
        dx = x + bw // 2 - 40
        rect(d, (dx * S, (h - 200) * S, (dx + 80) * S, h * S), g(40), 5 * S)
        d.ellipse([(dx + 60) * S, (h - 104) * S, (dx + 68) * S, (h - 96) * S], fill=g(200))
        aw = [(x + 14, h - 250), (x + bw - 14, h - 250), (x + bw + 6, h - 205), (x - 6, h - 205)]
        d.polygon([(p[0] * S, p[1] * S) for p in aw], fill=OUT)
        d.polygon([((p[0] + (4 if i in (0, 3) else -4)) * S, (p[1] + (4 if i < 2 else -4)) * S) for i, p in enumerate(aw)],
                  fill=g(170))
        for sx in range(x + 14, x + bw - 14, 36):
            d.polygon([(sx * S, (h - 246) * S), ((sx + 18) * S, (h - 246) * S), ((sx + 26) * S, (h - 209) * S),
                       ((sx + 8) * S, (h - 209) * S)], fill=g(90))
        name = names[k % len(names)]
        k += 1
        f = fit_text(name, bw - 60, 40)
        sy = h - 300
        rect(d, ((x + 24) * S, (sy - 30) * S, (x + bw - 24) * S, (sy + 26) * S), g(226), 5 * S)
        d.text(((x + bw / 2) * S, sy * S), name, font=font(f.size * S), fill=OUT, anchor='mm')
        hatch(img, (x * S, (top + 26) * S, (x + 34) * S, (h - 250) * S), 12 * S, 2 * S)
        d = ImageDraw.Draw(img)
        x += bw + int(rng.integers(30, 70))
    im = img.resize((w, h), Image.LANCZOS)
    return grain(im, 8, seed)


def lamp_strip(w=2000, h=1100):
    S = SS
    img = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for lx in (420, 1420):
        # poste de ferro com lampião
        rect(d, ((lx - 14) * S, 260 * S, (lx + 14) * S, (h - 20) * S), g(40), 5 * S)
        rect(d, ((lx - 40) * S, (h - 70) * S, (lx + 40) * S, (h - 10) * S), g(52), 5 * S)
        d.arc([(lx - 70) * S, 180 * S, (lx + 10) * S, 300 * S], 180, 360, fill=OUT, width=14 * S)
        lamp = [(lx - 100, 230), (lx - 40, 230), (lx - 52, 300), (lx - 88, 300)]
        d.polygon([(p[0] * S, p[1] * S) for p in lamp], fill=OUT)
        d.polygon([((lx - 94) * S, 238 * S), ((lx - 46) * S, 238 * S), ((lx - 56) * S, 292 * S), ((lx - 84) * S, 292 * S)],
                  fill=g(236))
        d.polygon([((lx - 112) * S, 230 * S), ((lx - 28) * S, 230 * S), ((lx - 70) * S, 200 * S)], fill=OUT)
    return img.resize((w, h), Image.LANCZOS)


def sidewalk(w=3600, h=760):
    img = vgrad(w, h, 150, 118)
    d = ImageDraw.Draw(img)
    # junta do meio-fio e linhas em perspectiva
    hor = 0
    for i in range(-40, 41):
        x_far = w / 2 + i * 90
        x_near = w / 2 + i * 260
        d.line([(x_far, hor), (x_near, h)], fill=(70, 70, 70, 255), width=3)
    y = 0.0
    k = 1
    while y < h:
        d.line([(0, y), (w, y)], fill=(80, 80, 80, 255), width=3)
        y += 22 * k
        k *= 1.35
    d.rectangle([0, 0, w, 14], fill=OUT)
    d.rectangle([0, 14, w, 30], fill=g(190))
    # sombra do meio-fio
    d.rectangle([0, h - 90, w, h], fill=g(70))
    d.rectangle([0, h - 96, w, h - 86], fill=OUT)
    return grain(img, 10, 7)


def sky(w=2800, h=1200):
    img = vgrad(w, h, 40, 150)
    d = ImageDraw.Draw(img)
    rng = np.random.default_rng(9)
    # lua pálida
    d.ellipse([2000, 120, 2240, 360], fill=OUT)
    d.ellipse([2008, 128, 2232, 352], fill=g(226))
    for _ in range(9):
        cx, cy, r = rng.integers(2040, 2200), rng.integers(160, 320), rng.integers(8, 26)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=g(200))
    # nuvens de desenho
    for cx, cy, s in ((420, 260, 1.0), (1180, 180, 0.8), (1700, 420, 0.7), (2550, 300, 0.9)):
        for dx, dy, r in ((-90, 20, 60), (-20, -10, 80), (70, 10, 66), (140, 30, 48)):
            d.ellipse([cx + (dx - r) * s - 5, cy + (dy - r) * s - 5, cx + (dx + r) * s + 5, cy + (dy + r) * s + 5], fill=OUT)
        for dx, dy, r in ((-90, 20, 60), (-20, -10, 80), (70, 10, 66), (140, 30, 48)):
            d.ellipse([cx + (dx - r) * s, cy + (dy - r) * s, cx + (dx + r) * s, cy + (dy + r) * s], fill=g(176))
    return grain(img, 12, 3)


def vignette(w=2000, h=1200):
    y, x = np.mgrid[0:h, 0:w]
    nx, ny = (x - w / 2) / (w / 2), (y - h / 2) / (h / 2)
    r = np.sqrt((nx * 0.95) ** 2 + (ny * 1.05) ** 2)
    a = np.clip((r - 0.62) / 0.5, 0, 1) ** 1.6 * 235
    out = np.zeros((h, w, 4), np.uint8)
    out[..., 3] = a.astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def grain_frames(n=8, w=640, h=360, seed=1):
    rng = np.random.default_rng(seed)
    frames = []
    for i in range(n):
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for _ in range(rng.integers(40, 80)):
            x, y = rng.integers(0, w), rng.integers(0, h)
            r = rng.choice([1, 1, 1, 2])
            c = 240 if rng.random() < 0.5 else 10
            d.ellipse([x - r, y - r, x + r, y + r], fill=(c, c, c, int(rng.integers(120, 230))))
        for _ in range(rng.integers(0, 3)):
            x = rng.integers(10, w - 10)
            d.line([(x, 0), (x + rng.integers(-6, 7), h)], fill=(230, 230, 230, 110), width=1)
        if rng.random() < 0.35:
            x, y = rng.integers(40, w - 40), rng.integers(40, h - 40)
            pts = [(x + k * 6, y + 10 * math.sin(k / 2 + i)) for k in range(rng.integers(5, 12))]
            d.line(pts, fill=(20, 20, 20, 160), width=1)
        frames.append(im)
    return frames


def static_frames(n=4, w=640, h=360, seed=2):
    rng = np.random.default_rng(seed)
    out = []
    for _ in range(n):
        a = rng.integers(0, 256, (h // 2, w // 2)).astype(np.uint8)
        a = np.kron(a, np.ones((2, 2), np.uint8))
        lines = (rng.random(h) < 0.12)
        a[lines] = 255 - a[lines] // 3
        im = Image.fromarray(np.stack([a, a, a, np.full_like(a, 255)], -1), 'RGBA')
        out.append(im)
    return out


def build_stage():
    d = os.path.join(IMG, 'rua')
    os.makedirs(d, exist_ok=True)
    sky().save(os.path.join(d, 'ceu.png'))
    building_strip().save(os.path.join(d, 'predios.png'))
    lamp_strip().save(os.path.join(d, 'postes.png'))
    sidewalk().save(os.path.join(d, 'calcada.png'))
    vignette().save(os.path.join(d, 'vinheta.png'))
    sparrow.save_atlas(sparrow.seq('grao', grain_frames()), os.path.join(d, 'grao'), warn_edges=False)
    sparrow.save_atlas(sparrow.seq('estatica', static_frames()), os.path.join(d, 'estatica'), warn_edges=False)
    # "FIM" que aparece no fim da última música
    im = Image.new('RGBA', (1280, 720), (0, 0, 0, 0))
    dd = ImageDraw.Draw(im)
    dd.ellipse([340, 60, 940, 660], fill=g(20))
    dd.ellipse([356, 76, 924, 644], fill=g(230))
    outlined_text(dd, (640, 330), 'FIM?', font(170), g(20), 0)
    outlined_text(dd, (640, 470), 'ROLO  •  1931', font(36), g(60), 0)
    grain(im, 14, 5).save(os.path.join(d, 'fim.png'))

# ---------------------------------------------------------------- menus


def build_story_title():
    d = os.path.join(IMG, 'storymenu')
    os.makedirs(d, exist_ok=True)
    im = Image.new('RGBA', (560, 100), (0, 0, 0, 0))
    dd = ImageDraw.Draw(im)
    f = fit_text('EPISÓDIO PERDIDO', 530, 64)
    outlined_text(dd, (280, 52), 'EPISÓDIO PERDIDO', f, (255, 255, 255, 255), 6)
    im.save(os.path.join(d, 'episodio-perdido.png'))


def build_menu_banner():
    """menubackgrounds/menu_rua.png 1280x386: a rua vista de longe."""
    d = os.path.join(IMG, 'menubackgrounds')
    os.makedirs(d, exist_ok=True)
    w, h = 1280, 386
    base = sky(w, h)
    strip = building_strip(1800, 1000).resize((900, 500))
    base.alpha_composite(strip, (-20, h - 330))
    base.alpha_composite(strip, (880, h - 330))
    walk = sidewalk(w, 120)
    base.alpha_composite(walk, (0, h - 80))
    v = vignette(w, h)
    base.alpha_composite(v)
    grain(base, 10, 2).save(os.path.join(d, 'menu_rua.png'))


def build_title():
    # fundo
    bg = sky(1280, 720)
    strip = building_strip(1800, 1000)
    bg.alpha_composite(strip.resize((1080, 600)), (-140, 230))
    bg.alpha_composite(strip.resize((1080, 600)), (940, 230))
    bg.alpha_composite(vignette(1280, 720))
    grain(bg, 12, 4).save(os.path.join(IMG, 'titleBG.png'))
    # logo: cartão de título de desenho antigo, com raios
    S = 2
    lw, lh = 760, 520
    frames = []
    base = Image.new('RGBA', (lw * S, lh * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    cx, cy = lw * S // 2, lh * S // 2
    for i in range(24):
        a0, a1 = i * 15, i * 15 + 7.5
        r = 280 * S
        p = [(cx, cy)] + [(cx + r * math.cos(math.radians(a)), cy + r * 0.7 * math.sin(math.radians(a))) for a in (a0, a1)]
        d.polygon(p, fill=g(60 if i % 2 else 200))
    mask = Image.new('L', base.size, 0)
    ImageDraw.Draw(mask).ellipse([cx - 280 * S, cy - 196 * S, cx + 280 * S, cy + 196 * S], fill=255)
    rays = Image.new('RGBA', base.size, (0, 0, 0, 0))
    rays.paste(base, (0, 0), mask)
    base = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    d.ellipse([cx - 292 * S, cy - 208 * S, cx + 292 * S, cy + 208 * S], fill=OUT)
    base.alpha_composite(rays)
    d = ImageDraw.Draw(base)
    # faixas de texto
    for text, y, size, fill in (('VS. ROLO', cy - 92 * S, 110, (245, 245, 240, 255)),
                                ('EPISÓDIO', cy + 26 * S, 84, (230, 230, 226, 255)),
                                ('PERDIDO', cy + 116 * S, 84, (230, 230, 226, 255))):
        f = fit_text(text, 640 * S, size * S)
        for k in range(10, 0, -1):          # extrusão 3D
            d.text((cx + k * S, y + k * S), text, font=f, fill=g(30), anchor='mm', stroke_width=7 * S, stroke_fill=g(30))
        outlined_text(d, (cx, y), text, f, fill, 7 * S)
    outlined_text(d, (cx + 200 * S, cy - 170 * S), '.avi', font(40 * S, FONT_SANS), (220, 40, 40, 255), 5 * S)
    logo = base.resize((lw, lh), Image.LANCZOS)
    for i in range(8):
        s = 1.07 - 0.07 * i / 7
        fr = Image.new('RGBA', (int(lw * 1.08), int(lh * 1.08)), (0, 0, 0, 0))
        sc = logo.resize((int(lw * s), int(lh * s)), Image.LANCZOS)
        fr.alpha_composite(sc, ((fr.width - sc.width) // 2, (fr.height - sc.height) // 2))
        frames.append(fr)
    sparrow.save_atlas(sparrow.seq('logo bumpin', frames), os.path.join(IMG, 'logoBumpin'), warn_edges=False)
    # "aperte enter" branco
    ent = []
    for prefix, txt, n in (('ENTER IDLE', 'APERTE ENTER PARA ASSISTIR', 3), ('ENTER PRESSED', 'APERTE ENTER PARA ASSISTIR', 2),
                           ('ENTER FREEZE', 'APERTE ENTER PARA ASSISTIR', 1)):
        for i in range(n):
            im = Image.new('RGBA', (1180, 110), (0, 0, 0, 0))
            dd = ImageDraw.Draw(im)
            f = fit_text(txt, 1100, 64, FONT_SANS)
            col = (255, 255, 255, 255) if prefix != 'ENTER PRESSED' or i == 0 else (200, 200, 200, 255)
            outlined_text(dd, (590, 55), txt, f, col, 4, stroke_fill=(20, 20, 20, 255))
            ent.append((prefix, im))
    fr = []
    cnt = {}
    for p, im in ent:
        fr.append((f'{p}{cnt.get(p, 0):04d}', im))
        cnt[p] = cnt.get(p, 0) + 1
    sparrow.save_atlas(fr, os.path.join(IMG, 'titleEnter'), warn_edges=False)
    # dançarino: o Rolo balançando de um lado para o outro
    dance = []
    for side in (1, -1):
        for i in range(8):
            ph = i / 7
            pose = 'idle0' if i < 2 else ('idle1' if i < 5 else 'idle2')
            im = R.draw_rolo(pose)
            im = sparrow.lean(im, side * (5 * math.sin(math.pi * ph)), R.ANCHOR)
            im = im.resize((660, 660), Image.LANCZOS)
            dance.append(im)
    sparrow.save_atlas(sparrow.seq('rolo title dance', dance), os.path.join(IMG, 'gfDanceTitle'))


def build_main_menu():
    w, h = 1286, 730
    bg = sky(w, h)
    strip = building_strip(1800, 1000)
    bg.alpha_composite(strip.resize((1100, 611)), (-200, 220))
    bg.alpha_composite(strip.resize((1100, 611)), (900, 220))
    bg.alpha_composite(sidewalk(w, 120), (0, h - 110))
    # o Rolo à direita, olhando para o menu
    rolo = R.draw_rolo('idle0').resize((560, 560), Image.LANCZOS)
    bg.alpha_composite(rolo, (w - 560 + 10, h - 560 + 20))
    bg.alpha_composite(vignette(w, h))
    bg = grain(bg, 12, 8)
    bg.save(os.path.join(IMG, 'menuBG.png'))
    # versão clara em cinza (o jogo tinge ao confirmar)
    a = np.array(bg).astype(np.float32)
    lum = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = 110 + lum * 0.55
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(os.path.join(IMG, 'menuDesat.png'))


def build_misc():
    # conquistas 150x150
    d = os.path.join(IMG, 'achievements')
    os.makedirs(d, exist_ok=True)
    heads = {
        'rolo_primeiro_passo': R.head_icon('normal', 'normal', 'smile'),
        'rolo_sem_estatica': R.head_icon('dist', 'hollow', 'grin', False, 0.5, 4),
        'rolo_fim_da_fita': R.head_icon('normal', 'closed', 'smile'),
    }
    for name, head in heads.items():
        im = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
        dd = ImageDraw.Draw(im)
        dd.rounded_rectangle([2, 2, 147, 147], 18, fill=g(36), outline=g(230), width=4)
        hd = head.resize((128, 128), Image.LANCZOS)
        im.alpha_composite(hd, (11, 14))
        im.save(os.path.join(d, name + '.png'))
    # créditos
    d = os.path.join(IMG, 'credits')
    os.makedirs(d, exist_ok=True)
    R.head_icon('normal', 'normal', 'smile').save(os.path.join(d, 'rolo.png'))
    cl = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    dd = ImageDraw.Draw(cl)
    dd.ellipse([6, 6, 144, 144], fill=(217, 119, 87, 255), outline=OUT, width=5)
    for i in range(8):
        a = math.radians(i * 45)
        dd.line([(75, 75), (75 + 50 * math.cos(a), 75 + 50 * math.sin(a))], fill=(255, 245, 235, 255), width=10)
    cl.save(os.path.join(d, 'claude.png'))
    # ícone do mod (pack.png 150x150)
    pk = Image.new('RGBA', (150, 150), (0, 0, 0, 0))
    dd = ImageDraw.Draw(pk)
    dd.rounded_rectangle([2, 2, 147, 147], 20, fill=g(28), outline=g(220), width=4)
    pk.alpha_composite(R.head_icon('normal', 'normal', 'smile').resize((120, 120), Image.LANCZOS), (15, 8))
    outlined_text(dd, (75, 132), '.avi', font(22, FONT_SANS), (220, 40, 40, 255), 3)
    pk.save(os.path.join(MOD, 'pack.png'))


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('all', 'stage'):
        build_stage()
    if what in ('all', 'menus'):
        build_story_title()
        build_menu_banner()
        build_main_menu()
        build_misc()
    if what in ('all', 'title'):
        build_title()
