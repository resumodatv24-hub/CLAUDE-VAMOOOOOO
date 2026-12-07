"""Tela de morte da dupla (personagem 'dupla-corrompida'):

  firstDeath   - BF e Lumi levam um susto; a Escuridão atravessa a tela da esquerda para a
                 direita e, por onde passa, os dois ficam corrompidos (olhos brancos, gosma).
  deathLoop    - os dois corrompidos, tremendo com glitch (loop).
  deathConfirm - ao apertar para recomeçar, a lanterna da Lumi acende, um anel de luz se
                 espalha e os dois voltam ao normal (BF faz joinha, Lumi ergue a lanterna).
"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import arte_bf as B
import arte_lumi as L
from arte_base import CYAN, GOO, GOO_HI, MAGENTA, glitch_slices

W, H = 920, 660
LUMI_AT = (240, 618)      # pés da Lumi no canvas da dupla
BF_AT = (630, 626)        # pés do BF
ANCHOR = (470, 626)


def place(dst, im, ax, ay, at, scale=1.0):
    if scale != 1.0:
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        ax, ay = ax * scale, ay * scale
    dst.paste(im, (int(at[0] - ax), int(at[1] - ay)), im)


LUMI_SCALE = 1.14


def edge_fade(im, border=36):
    """Some com qualquer borda dura no limite do quadro (luz e onda chegam até a borda)."""
    a = np.array(im)
    yy, xx = np.mgrid[0:H, 0:W]
    dmin = np.minimum.reduce([xx, W - 1 - xx, yy, H - 1 - yy]).astype(np.float32)
    f = np.clip(dmin / border, 0, 1)
    a[..., 3] = (a[..., 3] * f).astype(np.uint8)
    return Image.fromarray(a)


def duo(bf_kw, lumi_kw):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lu = L.draw_lumi(**lumi_kw)
    lens = ((L.LAST['lens'][0] - L.AX) * LUMI_SCALE + LUMI_AT[0], (L.LAST['lens'][1] - L.AY) * LUMI_SCALE + LUMI_AT[1])
    place(img, lu, L.AX, L.AY, LUMI_AT, LUMI_SCALE)
    place(img, B.draw_bf(**bf_kw), B.AX, B.AY, BF_AT)
    return img, lens


def wave_wall(front, seed, height=(70, H - 6)):
    """A Escuridão: parede de gosma com franja de glitch ciano/magenta, centrada em x = front."""
    rng = np.random.default_rng(seed)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    y0, y1 = height
    # corpo da onda (atrás da frente) que se desfaz para a esquerda
    for k in range(16):
        x0 = front - 240 + k * 14
        d.rectangle([x0, y0, x0 + 14, y1], fill=(30, 14, 62, int(10 + 13 * k)))
    # borda irregular com tentáculos para a frente
    pts = [(front - 20, y0)]
    y = y0
    while y < y1:
        y += rng.integers(12, 30)
        reach = rng.integers(0, 50) if rng.random() < 0.4 else rng.integers(0, 14)
        pts.append((front + reach, min(y, y1)))
    pts += [(front - 20, y1)]
    d.polygon(pts, fill=(36, 16, 74, 235))
    d.rectangle([front - 22, y0, front - 18, y1], fill=(36, 16, 74, 235))
    # crista roxa brilhante
    for (x, yy), (x2, yy2) in zip(pts[1:-2], pts[2:-1]):
        d.line([(x, yy), (x2, yy2)], fill=(150, 110, 255, 230), width=4)
        d.line([(x - 8, yy), (x2 - 8, yy2)], fill=GOO_HI + (200,), width=3)
    # franja de glitch: riscos coloridos e estática na frente da onda
    for _ in range(26):
        yy = int(rng.integers(y0, y1))
        ln = int(rng.integers(10, 70))
        col = [CYAN, MAGENTA, (255, 255, 255)][int(rng.integers(0, 3))]
        x = front + int(rng.integers(-30, 40))
        d.rectangle([x, yy, x + ln, yy + int(rng.integers(2, 6))], fill=col + (int(rng.integers(120, 230)),))
    noise = rng.integers(0, 255, (y1 - y0, 40))
    st = Image.fromarray(np.stack([noise] * 3 + [(noise > 170) * 150], -1).astype(np.uint8))
    layer.alpha_composite(st, (max(0, min(W - 40, front + 6)), y0))
    # desbota em cima e embaixo
    a = np.array(layer)
    fade = np.ones(H)
    fade[y0:y0 + 60] = np.linspace(0, 1, 60)
    fade[y1 - 30:y1] = np.linspace(1, 0.3, 30)
    a[..., 3] = (a[..., 3] * fade[:, None]).astype(np.uint8)
    return Image.fromarray(a)


def mix_by_mask(a, b, mask):
    """Onde mask=255 usa b, senão a."""
    out = a.copy()
    out.paste(b, (0, 0), mask)
    return out


def light_ring(center, r, strength, seed):
    """Anel de luz da lanterna (amarelo-branco) + lavagem clara por dentro."""
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    for w, al in ((26, 120), (12, 220), (5, 255)):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 252, 220, int(al * strength)), width=w)
    rng = np.random.default_rng(seed)
    for _ in range(18):
        a = rng.uniform(0, 2 * math.pi)
        rr = r + rng.uniform(-20, 30)
        x, y = cx + math.cos(a) * rr, cy + math.sin(a) * rr
        s = rng.uniform(2, 6)
        d.ellipse([x - s, y - s, x + s, y + s], fill=(255, 255, 230, int(230 * strength)))
    return layer.filter(ImageFilter.GaussianBlur(3))


def lens_glow(center, amount):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    for r, al in ((90, 50), (55, 110), (28, 220)):
        rr = r * (0.5 + 0.5 * amount)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(255, 248, 200, int(al * amount)))
    return layer.filter(ImageFilter.GaussianBlur(8))


def shake(im, dx, dy):
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.paste(im, (dx, dy), im)
    return out


def build_frames():
    scared_bf = dict(pose='scared', eyes='wide', mouth='o')
    scared_lu = dict(pose='scared')
    normal, lens = duo(scared_bf, scared_lu)
    frames = {'first': [], 'loop': [], 'confirm': []}

    def corrupted(seed):
        im, _ = duo(dict(scared_bf, eyes='corrupt', mouth='corrupt', corrupt=1.0, seed=seed),
                    dict(scared_lu, eyes='corrupt', mouth='corrupt', corrupt=1.0, seed=seed + 50))
        return im

    corr = [corrupted(s) for s in range(1, 7)]
    # --- firstDeath: susto (tremendo), onda passando, assentando
    f = frames['first']
    s1, s2 = shake(normal, -4, 0), shake(normal, 4, 0)
    f += [normal, s1, s2, s1, normal]
    xs = np.linspace(-40, W + 60, 13)
    ramp = np.arange(W)[None, :].repeat(H, 0)
    for i, x in enumerate(xs):
        rng = np.random.default_rng(100 + i)
        # máscara com borda serrilhada (linhas de varredura atrasadas/adiantadas)
        edge = x + rng.integers(-24, 24, H)[:, None]
        mask = Image.fromarray(((ramp < edge) * 255).astype(np.uint8))
        im = mix_by_mask(normal if i < 12 else corr[0], corr[i % 6], mask)
        im = glitch_slices(im, 0.5, 200 + i, n=3)
        wall = wave_wall(int(x), 300 + i)
        im = Image.alpha_composite(im, wall)
        im = shake(im, int(rng.integers(-3, 4)), int(rng.integers(-2, 3)))
        f += [im, im]
    for k in range(6):
        im = glitch_slices(corr[k], 0.9, 400 + k, n=6)
        f += [im, im]
    # --- deathLoop: corrompidos tremendo
    lp = frames['loop']
    for k in range(6):
        im = glitch_slices(corr[(k * 2) % 6], 0.7, 500 + k, n=4)
        im = shake(im, [0, 2, -2, 1, -1, 0][k], [0, 1, 0, -1, 0, 1][k])
        lp += [im, im]
    # --- deathConfirm: lanterna acende, anel de luz, os dois voltam ao normal
    c = frames['confirm']
    for k, amt in enumerate((0.35, 0.7, 1.0)):
        im = Image.alpha_composite(corr[k], lens_glow(lens, amt))
        c += [im, im] if k < 2 else [im]
    happy, lens2 = duo(dict(pose='relief', eyes='normal', mouth='grin'), dict(pose='cheer'))
    reach = max(math.hypot(lens[0] - x, lens[1] - y) for x in (0, W) for y in (0, H))
    yy, xx = np.mgrid[0:H, 0:W]
    dist = np.hypot(xx - lens[0], yy - lens[1])
    for k in range(9):
        r = reach * (k + 1) / 9
        mask = Image.fromarray(((dist < r) * 255).astype(np.uint8))
        target = normal if k < 5 else happy
        im = mix_by_mask(corr[k % 6], target, mask)
        im = Image.alpha_composite(im, light_ring(lens, r, 1.0 - k * 0.06, 600 + k))
        im = Image.alpha_composite(im, lens_glow(lens if k < 5 else lens2, 1.0))
        c += [im]
    for k, amt in enumerate((0.8, 0.5, 0.25, 0.0)):
        im = Image.alpha_composite(happy, lens_glow(lens2, amt)) if amt else happy
        c += [im, im, im]
    for k in frames:
        cache = {}
        frames[k] = [cache.setdefault(id(im), edge_fade(im)) for im in frames[k]]
    return frames


def contact(frames, out):
    seq = frames['first'][::3] + frames['loop'][::4] + frames['confirm'][::2]
    cols = 6
    tw, th = W // 3, H // 3
    rows = (len(seq) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * th), (0, 0, 0))
    for i, im in enumerate(seq):
        t = im.resize((tw, th))
        sheet.paste(t, ((i % cols) * tw, (i // cols) * th), t)
    sheet.save(out)


if __name__ == '__main__':
    import sys
    fr = build_frames()
    contact(fr, sys.argv[1])
    print({k: len(v) for k, v in fr.items()})
