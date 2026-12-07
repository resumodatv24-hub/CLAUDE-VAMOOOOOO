"""Ferramentas de desenho comuns do mod "Última Luz".

Pen desenha com supersampling (SS) e contorno preto grosso; corrupt()/glitch_slices()
aplicam a Escuridão (gosma preta, olhos brancos, fatias de glitch com RGB separado).
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.join(REPO, 'skills', 'fnf-psych-mod', 'scripts'))
import sparrow  # noqa: E402,F401

MOD = os.path.join(REPO, 'Ultima-Luz')
IMG = os.path.join(MOD, 'images')
SS = 3
OUT = (18, 14, 24)
OW = 4

GOO = (14, 10, 22)
GOO_HI = (70, 56, 130)
GLOW = (235, 250, 255)
CYAN = (0, 240, 255)
MAGENTA = (255, 40, 200)


def bezier(pts, steps=24):
    if len(pts) == 2:
        return list(pts)
    out = []
    for i in range(steps + 1):
        t = i / steps
        q = list(pts)
        while len(q) > 1:
            q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out


class Pen:
    """Coordenadas no tamanho final; desenha num canvas SS vezes maior."""

    def __init__(self, img, ow=OW):
        self.img = img
        self.d = ImageDraw.Draw(img)
        self.ow = ow

    def p(self, x, y):
        return (x * SS, y * SS)

    def ellipse(self, cx, cy, rx, ry, fill, ow=None, outline=OUT):
        ow = self.ow if ow is None else ow
        x0, y0 = self.p(cx - rx, cy - ry)
        x1, y1 = self.p(cx + rx, cy + ry)
        if ow:
            self.d.ellipse([x0 - ow * SS, y0 - ow * SS, x1 + ow * SS, y1 + ow * SS], fill=outline)
        self.d.ellipse([x0, y0, x1, y1], fill=fill)

    def rot_ellipse(self, cx, cy, rx, ry, ang, fill, ow=None, outline=OUT):
        """Elipse girada (ang em graus) — vira polígono."""
        pts = []
        a = math.radians(ang)
        for i in range(48):
            t = 2 * math.pi * i / 48
            x, y = rx * math.cos(t), ry * math.sin(t)
            pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
        self.poly(pts, fill, ow, outline)

    def poly(self, pts, fill, ow=None, outline=OUT):
        ow = self.ow if ow is None else ow
        pp = [self.p(*q) for q in pts]
        if ow:
            self.d.polygon(pp, fill=outline)
            self.d.line(pp + [pp[0]], fill=outline, width=int(ow * 2 * SS), joint='curve')
            for q in pp:
                self.d.ellipse([q[0] - ow * SS, q[1] - ow * SS, q[0] + ow * SS, q[1] + ow * SS], fill=outline)
        self.d.polygon(pp, fill=fill)

    def smooth_poly(self, ctrl, fill, ow=None, outline=OUT, steps=10):
        """Polígono com lados curvos: ctrl é uma lista fechada de trechos bezier [(p0,c,p1), ...]."""
        pts = []
        for seg in ctrl:
            pts += bezier(seg, steps)[:-1]
        self.poly(pts, fill, ow, outline)

    def hose(self, pts, width, fill, ow=None, outline=OUT):
        """Membro: curva grossa com contorno e pontas redondas."""
        ow = self.ow if ow is None else ow
        pp = [self.p(*q) for q in bezier(pts)]
        w = width * SS
        if ow:
            self.d.line(pp, fill=outline, width=int(w + ow * 2 * SS), joint='curve')
            for q in pp:
                r = (w + ow * 2 * SS) / 2
                self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=outline)
        self.d.line(pp, fill=fill, width=int(w), joint='curve')
        for q in pp:
            r = w / 2
            self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=fill)

    def line(self, pts, width, fill=OUT):
        pp = [self.p(*q) for q in pts]
        self.d.line(pp, fill=fill, width=max(1, int(width * SS)), joint='curve')
        r = width * SS / 2
        for q in (pp[0], pp[-1]):
            self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=fill)

    def curve(self, pts, width, fill=OUT):
        self.line(bezier(pts), width, fill)

    def rect(self, x0, y0, x1, y1, fill, ow=None, outline=OUT):
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], fill, ow, outline)


def canvas(w, h):
    return Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0))


def finish(img):
    """Reduz do supersampling para o tamanho final."""
    return img.resize((img.width // SS, img.height // SS), Image.LANCZOS)


def paste_rot(dst, layer, pivot_layer, pivot_dst, ang, scale=1.0):
    """Gira 'layer' (canvas SS) em torno de pivot_layer e cola com esse ponto em pivot_dst (coord. finais)."""
    if scale != 1.0:
        layer = layer.resize((int(layer.width * scale), int(layer.height * scale)), Image.LANCZOS)
        pivot_layer = (pivot_layer[0] * scale, pivot_layer[1] * scale)
    if ang:
        layer = layer.rotate(ang, resample=Image.BICUBIC, center=(pivot_layer[0] * SS, pivot_layer[1] * SS))
    dst.alpha_composite(layer, (int((pivot_dst[0] - pivot_layer[0]) * SS), int((pivot_dst[1] - pivot_layer[1]) * SS)))


def polar(x, y, ang, r):
    a = math.radians(ang)
    return x + math.cos(a) * r, y + math.sin(a) * r

# ---------------------------------------------------------------- Escuridão


def goo_blob(pen, cx, cy, r, rng, drips=2, drip_len=(20, 60), hi=True):
    """Mancha de gosma: círculo irregular + escorridos."""
    pts = []
    k = 14
    for i in range(k):
        a = 2 * math.pi * i / k
        rr = r * rng.uniform(0.75, 1.15)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.9))
    pen.poly(pts, GOO, ow=0)
    for _ in range(drips):
        x = cx + rng.uniform(-r * 0.7, r * 0.7)
        ln = rng.uniform(*drip_len)
        w = rng.uniform(5, 10)
        pen.hose([(x, cy), (x + rng.uniform(-3, 3), cy + r * 0.5 + ln)], w, GOO, ow=0)
        pen.ellipse(x, cy + r * 0.5 + ln, w * 0.75, w * 0.9, GOO, ow=0)
    if hi:
        pen.curve([(cx - r * 0.5, cy - r * 0.35), (cx - r * 0.2, cy - r * 0.65), (cx + r * 0.2, cy - r * 0.6)], 2.2, GOO_HI)


def glitch_slices(im, amount, seed, n=None, max_shift=18, split=4, keep_rows=None):
    """Fatias horizontais deslocadas com RGB separado (só onde há personagem)."""
    if amount <= 0:
        return im
    rng = np.random.default_rng(seed)
    a = np.array(im).astype(np.int16)
    h, w = a.shape[:2]
    rows = np.where(a[..., 3].max(axis=1) > 0)[0]
    if len(rows) == 0:
        return im
    top, bot = rows.min(), rows.max()
    n = n if n is not None else int(2 + 6 * amount)
    for _ in range(n):
        y0 = int(rng.integers(top, max(top + 1, bot - 10)))
        if keep_rows is not None and y0 >= keep_rows:
            continue
        hh = int(rng.integers(3, 6 + int(14 * amount)))
        sh = int(rng.integers(-max_shift, max_shift + 1) * amount)
        band = a[y0:y0 + hh].copy()
        band = np.roll(band, sh, axis=1)
        sp = int(split * amount) + 1
        band[..., 0] = np.roll(band[..., 0], sp, axis=1)
        band[..., 2] = np.roll(band[..., 2], -sp, axis=1)
        a[y0:y0 + hh] = band
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def glitch_blocks(im, amount, seed, size=(6, 18)):
    """Quadradinhos de cor pura (ciano/magenta/branco/preto) dentro do personagem."""
    if amount <= 0:
        return im
    rng = np.random.default_rng(seed + 7)
    im = im.copy()
    a = np.array(im)
    ys, xs = np.where(a[..., 3] > 200)
    if len(xs) == 0:
        return im
    d = ImageDraw.Draw(im)
    for _ in range(int(4 + 14 * amount)):
        i = int(rng.integers(0, len(xs)))
        x, y = int(xs[i]), int(ys[i])
        s = int(rng.integers(*size))
        col = [CYAN, MAGENTA, (255, 255, 255), GOO][int(rng.integers(0, 4))]
        d.rectangle([x, y, x + s * rng.uniform(1, 3), y + s * 0.6], fill=col + (255,))
    return im


def corrupt_colors(im, amount):
    """Escurece e puxa para roxo-acinzentado (sem mexer no contorno nem no branco dos olhos)."""
    if amount <= 0:
        return im
    a = np.array(im).astype(np.float32)
    rgb = a[..., :3]
    gray = rgb.mean(axis=2, keepdims=True)
    target = gray * 0.5 + np.array([46, 30, 96], dtype=np.float32)
    bright = (rgb.min(axis=2) > 252)[..., None]          # brilho dos olhos corrompidos fica
    mix = rgb * (1 - amount) + target * amount
    a[..., :3] = np.where(bright, rgb, mix)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def eye_glow(im, amount=1.0):
    """Brilho em volta dos pixels quase brancos (olhos da Escuridão)."""
    a = np.array(im)
    m = (a[..., :3].min(axis=2) > 252) & (a[..., 3] > 200)
    if not m.any():
        return im
    mask = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))
    glow = Image.new('RGBA', im.size, (170, 240, 255, 0))
    glow.putalpha(mask.point(lambda v: int(min(200, v * 1.3 * amount))))
    return Image.alpha_composite(im, glow)
