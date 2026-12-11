# Fundo roxo animado, ciclo perfeito de T segundos (loop sem emenda).
# Uso: python3 bg.py frame <t> <out.png>     -> um quadro de teste
#      python3 bg.py raw                      -> quadros rgb24 1920x1080 no stdout (T*fps quadros)
import sys, numpy as np
from PIL import Image

W, H, FPS, T = 1920, 1080, 30, 24.0
w, h = 320, 180                       # campo calculado em baixa resolução (é suave) e ampliado
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
xx /= w; yy /= h

# paleta: posição 0..1 -> cor
stops = np.array([0.0, 0.35, 0.65, 0.88, 1.0])
cols = np.array([[0x10, 0x07, 0x00], [0x2A, 0x14, 0x00], [0x66, 0x36, 0x00],
                 [0xC0, 0x7A, 0x00], [0xFF, 0xC4, 0x18]], np.float32)
lut_x = np.linspace(0, 1, 1024)
lut = np.stack([np.interp(lut_x, stops, cols[:, c]) for c in range(3)], 1).astype(np.float32)

# manchas: centro, amplitude, frequências inteiras (garantem o loop), fase, raio, peso
rng = np.random.default_rng(11)
blobs = []
for i in range(6):
    blobs.append(dict(cx=rng.uniform(0.15, 0.85), cy=rng.uniform(0.2, 0.8),
                      ax=rng.uniform(0.18, 0.32), ay=rng.uniform(0.15, 0.28),
                      kx=int(rng.integers(1, 3)), ky=int(rng.integers(1, 3)),
                      px=rng.uniform(0, 6.28), py=rng.uniform(0, 6.28),
                      r=rng.uniform(0.22, 0.34), wgt=rng.uniform(0.5, 0.9),
                      kw=int(rng.integers(1, 3)), pw=rng.uniform(0, 6.28)))

# vinheta + faixa escura translúcida atrás da letra (y ~ 520..860 em 1080)
vx = (xx - 0.5) * 1.0; vy = (yy - 0.5) * 1.25
vign = np.clip(1.0 - 0.85 * (vx ** 2 + vy ** 2) ** 1.1, 0.25, 1.0)
band = 1.0 - 0.38 * np.exp(-((yy - 0.635) / 0.17) ** 4)
center = 1.0 - 0.15 * np.exp(-((xx - 0.5) ** 2 / 0.08 + (yy - 0.6) ** 2 / 0.05))
shade = (vign * band * center).astype(np.float32)

def field(t):
    ph = 2 * np.pi * t / T
    f = np.zeros((h, w), np.float32)
    for b in blobs:
        x = b['cx'] + b['ax'] * np.sin(b['kx'] * ph + b['px'])
        y = b['cy'] + b['ay'] * np.sin(b['ky'] * ph + b['py'])
        a = b['wgt'] * (0.75 + 0.25 * np.sin(b['kw'] * ph + b['pw']))
        d2 = ((xx - x) * 1.78) ** 2 + (yy - y) ** 2
        f += a * np.exp(-d2 / (2 * b['r'] ** 2))
    # onda lenta diagonal pra dar "fluxo"
    f += 0.18 * np.sin(2 * np.pi * (xx * 1.3 + yy * 0.7) + ph)
    return f

def frame(t, seed):
    f = field(t)
    v = np.clip(0.40 + 0.40 * f, 0, 1) * (0.30 + 0.70 * shade)
    rgb = lut[(v * 1023).astype(np.int32)].copy()
    rgb *= (0.70 + 0.30 * shade)[..., None]
    small = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    # amplia em float pra não "degrau": resize em 16 bits por canal
    big = np.stack([np.asarray(Image.fromarray(rgb[..., c]).resize((W, H), Image.BICUBIC))
                    for c in range(3)], -1)
    g = np.random.default_rng(seed).normal(0, 1.6, (H, W, 1)).astype(np.float32)  # granulado anti-banding
    return np.clip(big + g, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    if sys.argv[1] == 'frame':
        Image.fromarray(frame(float(sys.argv[2]), 1)).save(sys.argv[3])
    else:
        out = sys.stdout.buffer
        for n in range(int(T * FPS)):
            out.write(frame(n / FPS, n).tobytes())
