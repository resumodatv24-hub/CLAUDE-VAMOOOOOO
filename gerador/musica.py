"""Compositor + sintetizador das 3 músicas do mod (tudo gerado do zero com numpy/scipy).

Gera, para cada música:
  songs/<musica>/Inst.ogg, Voices-Player.ogg, Voices-Opponent.ogg
e um arquivo intermediário com as notas cantadas (usado pelo gerador de charts),
assim cada seta do chart corresponde exatamente a uma sílaba cantada.
"""
import json
import os
import subprocess
import tempfile

import numpy as np
from scipy import signal

SR = 44100
RAIZ = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.join(os.path.dirname(RAIZ), 'Arcade-Showdown')
CACHE = os.path.join(RAIZ, 'cache')

SCALES = {
    'major': [0, 2, 4, 5, 7, 9, 11],
    'minor': [0, 2, 3, 5, 7, 8, 10],
    'harmonic': [0, 2, 3, 5, 7, 8, 11],
}

# ---------------------------------------------------------------- utilidades


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def deg_to_midi(root, scale, deg):
    octv, idx = divmod(deg, 7)
    return root + 12 * octv + SCALES[scale][idx]


def sos_lp(fc, order=2):
    return signal.butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos')


def sos_hp(fc, order=2):
    return signal.butter(order, fc, 'high', fs=SR, output='sos')


def sos_bp(lo, hi, order=2):
    return signal.butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos')


def polyblep(t, dt):
    y = np.zeros_like(t)
    m = t < dt
    x = t[m] / dt[m]
    y[m] = x + x - x * x - 1.0
    m2 = t > 1.0 - dt
    x = (t[m2] - 1.0) / dt[m2]
    y[m2] = x * x + x + x + 1.0
    return y


def osc_saw(freq, n, phase0=0.0):
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    dt = f / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    return 2.0 * ph - 1.0 - polyblep(ph, dt)


def osc_square(freq, n, duty=0.5):
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    dt = f / SR
    ph = np.cumsum(dt) % 1.0
    ph2 = (ph + (1.0 - duty)) % 1.0
    s1 = 2.0 * ph - 1.0 - polyblep(ph, dt)
    s2 = 2.0 * ph2 - 1.0 - polyblep(ph2, dt)
    return (s1 - s2) * 0.5


def osc_tri(freq, n):
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    ph = np.cumsum(f / SR) % 1.0
    return 4.0 * np.abs(ph - 0.5) - 1.0


def env_adsr(n, a=0.005, d=0.08, s=0.7, r=0.05, gate=None):
    gate = n if gate is None else min(gate, n)
    e = np.zeros(n)
    na, nd, nr = int(a * SR) + 1, int(d * SR) + 1, int(r * SR) + 1
    t = np.arange(n)
    e = np.where(t < na, t / na, s + (1 - s) * np.exp(-(t - na) / nd))
    rel = t >= gate
    if rel.any():
        lvl = e[gate - 1] if gate > 0 else 0
        e[rel] = lvl * np.exp(-(t[rel] - gate) / nr)
    return e


def add(buf, start, sig, pan=0.0):
    """Mixa sinal mono num buffer estéreo com pan (-1..1)."""
    start = int(start)
    if start >= len(buf):
        return
    end = min(len(buf), start + len(sig))
    s = sig[: end - start]
    lg = np.cos((pan + 1) * np.pi / 4)
    rg = np.sin((pan + 1) * np.pi / 4)
    buf[start:end, 0] += s * lg * 1.4142
    buf[start:end, 1] += s * rg * 1.4142


def reverb(buf, seconds=1.4, mix=0.18, seed=1, damp=4000):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros_like(buf)
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 6.0 / seconds)
        ir = signal.sosfilt(sos_lp(damp), ir)
        ir[: int(0.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, ch] = signal.fftconvolve(buf[:, ch], ir)[: len(buf)]
    return buf * (1 - mix * 0.5) + out * mix


def echo(buf, delay_s, fb=0.3, mix=0.25, pingpong=True):
    d = int(delay_s * SR)
    out = np.zeros_like(buf)
    tap = buf.copy()
    g = 1.0
    for i in range(1, 5):
        g *= fb if i > 1 else 1.0
        if i * d >= len(buf):
            break
        sh = np.zeros_like(buf)
        sh[i * d:] = tap[: len(buf) - i * d]
        if pingpong and i % 2 == 1:
            sh = sh[:, ::-1]
        out += sh * g
    return buf + out * mix


def save_ogg(path, buf, peak=0.9):
    """peak=None grava o buffer como está (usado nas vozes, que dividem a mesma escala)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if peak is None:
        data = buf
    else:
        data = buf / (np.max(np.abs(buf)) + 1e-9) * peak
    pcm = (np.clip(data, -1, 1) * 32767).astype('<i2')
    with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as f:
        f.write(pcm.tobytes())
        raw = f.name
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2',
                    '-i', raw, '-c:a', 'libvorbis', '-q:a', '5', path], check=True)
    os.remove(raw)


def limiter(buf, drive=1.3):
    m = np.max(np.abs(buf)) + 1e-9
    x = buf / m * drive
    return np.tanh(x) / np.tanh(drive)

# ---------------------------------------------------------------- bateria


def kick(heavy=False):
    n = int(0.42 * SR)
    t = np.arange(n) / SR
    f = 48 + (170 if heavy else 130) * np.exp(-t / 0.035)
    ph = np.cumsum(f) / SR
    s = np.sin(2 * np.pi * ph) * np.exp(-t / (0.22 if heavy else 0.16))
    click = np.random.default_rng(3).standard_normal(n) * np.exp(-t / 0.003) * 0.5
    s = s + signal.sosfilt(sos_hp(1500), click)
    if heavy:
        s = np.tanh(s * 2.2) / np.tanh(2.2)
    return s * 0.95


def snare():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(5)
    nz = signal.sosfilt(sos_bp(1000, 6500), rng.standard_normal(n)) * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * (185 * t + 30 * np.exp(-t / 0.02))) * np.exp(-t / 0.05)
    return (nz * 0.9 + body * 0.7) * 0.5


def clap():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(9)
    env = np.zeros(n)
    for o in (0, 0.011, 0.022):
        k = t >= o
        env[k] += np.exp(-(t[k] - o) / (0.012 if o < 0.02 else 0.09))
    return signal.sosfilt(sos_bp(900, 5000), rng.standard_normal(n)) * env * 0.5


def hat(open_=False):
    n = int((0.32 if open_ else 0.06) * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(7 if open_ else 8)
    nz = signal.sosfilt(sos_hp(7000, 4), rng.standard_normal(n))
    return nz * np.exp(-t / (0.11 if open_ else 0.018)) * 0.33


def crash():
    n = int(1.8 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(11)
    nz = signal.sosfilt(sos_hp(4000, 2), rng.standard_normal(n))
    return nz * np.exp(-t / 0.55) * 0.35


def tom(f0):
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    ph = np.cumsum(f0 * (1 + 0.5 * np.exp(-t / 0.03))) / SR
    return np.sin(2 * np.pi * ph) * np.exp(-t / 0.12) * 0.6


def riser(seconds):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(13)
    nz = rng.standard_normal(n)
    out = np.zeros(n)
    # filtro varrendo pra cima em blocos
    blocks = 32
    for b in range(blocks):
        a, z = b * n // blocks, (b + 1) * n // blocks
        fc = 300 * (40 ** (b / blocks))
        out[a:z] = signal.sosfilt(sos_bp(fc * 0.7, fc * 1.6 + 200), nz[a:z])
    return out * (t / seconds) ** 2 * 0.4

# ---------------------------------------------------------------- vozes

FORMANTS = {
    'a': [(800, 80, 1.0), (1200, 90, 0.5), (2500, 120, 0.25)],
    'e': [(500, 70, 1.0), (1900, 100, 0.45), (2600, 120, 0.25)],
    'i': [(300, 60, 1.0), (2300, 100, 0.4), (3000, 140, 0.25)],
    'o': [(500, 70, 1.0), (900, 80, 0.55), (2400, 120, 0.2)],
    'u': [(350, 60, 1.0), (800, 80, 0.45), (2300, 120, 0.15)],
}

SYL_BF = [('b', 'i'), ('b', 'a'), ('b', 'o'), ('sk', 'i'), ('d', 'a'), ('b', 'e'), ('b', 'u')]
SYL_ROBO = [('d', 'i'), ('d', 'u'), ('b', 'i'), ('b', 'o'), ('z', 'a'), ('t', 'e')]


def formant_filter(src, vowel, shift):
    out = np.zeros_like(src)
    for f, bw, g in FORMANTS[vowel]:
        fc = f * shift
        out += signal.sosfilt(sos_bp(max(60, fc - bw * shift), fc + bw * shift), src) * g
    return out


def voice_note(midi, dur, syl, kind, rng, glide=0.0):
    n = int((dur + 0.12) * SR)
    t = np.arange(n) / SR
    cons, vowel = syl
    semis = -0.7 * np.exp(-t / 0.035) + glide * np.exp(-t / 0.05)
    vib_amt = np.clip((t - 0.2) / 0.2, 0, 1) * (0.22 if kind == 'bf' else 0.08)
    semis = semis + vib_amt * np.sin(2 * np.pi * 5.6 * t)
    f = mtof(midi) * 2 ** (semis / 12)
    if kind == 'bf':
        src = osc_saw(f, n) * 0.7 + osc_square(f, n, 0.42) * 0.3
        shift = 1.18
    else:
        # voz robótica: pulso fino + sub-oitava e quantização de pitch dura
        f = mtof(midi) * 2 ** ((-0.25 * np.exp(-t / 0.015)) / 12)
        src = osc_square(f, n, 0.3) * 0.65 + osc_saw(f, n) * 0.35
        src += osc_square(f / 2, n, 0.5) * 0.35
        shift = 0.98
    gate = int(max(dur * 0.92, 0.06) * SR)
    env = env_adsr(n, a=0.012, d=0.12, s=0.8, r=0.06, gate=gate)
    v = formant_filter(src, vowel, shift)
    # transição de vogal pra dar "boca" (b-ah -> ah)
    if cons in ('b', 'd', 't'):
        k = int(0.025 * SR)
        dip = np.ones(n)
        dip[:k] = np.linspace(0.15, 1, k)
        v *= dip
    noise = np.zeros(n)
    if cons in ('sk', 'z', 't', 'd'):
        ln = int((0.05 if cons == 'sk' else 0.025) * SR)
        nz = rng.standard_normal(ln)
        nz = signal.sosfilt(sos_hp(4500 if cons != 'd' else 2500), nz) * np.hanning(ln * 2)[:ln][::-1] ** 0.5
        noise[:ln] = nz * (0.35 if cons == 'sk' else 0.2)
    out = (v + noise) * env
    if kind == 'robot':
        # comb metálico + bitcrush leve
        d = int(SR / 380)
        comb = out.copy()
        comb[d:] += out[:-d] * 0.6
        out = comb
        step = 1 / 48
        out = np.round(out / (np.max(np.abs(out)) + 1e-9) / step) * step * np.max(np.abs(out))
        out = signal.sosfilt(sos_lp(7000), out)
    return out

# ---------------------------------------------------------------- instrumentos


def bass_note(midi, dur, style):
    n = int((dur + 0.05) * SR)
    f = mtof(midi)
    if style == 'chip':
        s = osc_tri(f, n) * 0.8 + osc_square(f, n, 0.5) * 0.15
    elif style == 'saw':
        s = signal.sosfilt(sos_lp(900), osc_saw(f, n) + osc_square(f * 0.5, n) * 0.6)
    else:  # dist
        s = osc_saw(f, n) + osc_saw(f * 1.005, n)
        s = np.tanh(signal.sosfilt(sos_lp(1400), s) * 3.0) * 0.6
    env = env_adsr(n, a=0.003, d=0.15, s=0.75, r=0.03, gate=int(dur * SR * 0.9))
    return s * env * 0.55


def pad_chord(midis, dur, bright=1800):
    n = int((dur + 0.3) * SR)
    s = np.zeros(n)
    for m in midis:
        for det in (-0.08, 0.0, 0.09):
            s += osc_saw(mtof(m + det), n, phase0=np.random.rand())
    s = signal.sosfilt(sos_lp(bright), s / (len(midis) * 3))
    env = env_adsr(n, a=0.12, d=0.4, s=0.85, r=0.25, gate=int(dur * SR))
    return s * env * 0.5


def stab(midis, dur, duty=0.25):
    n = int((dur + 0.05) * SR)
    s = np.zeros(n)
    for m in midis:
        s += osc_square(mtof(m), n, duty)
    env = env_adsr(n, a=0.002, d=0.07, s=0.25, r=0.04, gate=int(dur * SR))
    return signal.sosfilt(sos_lp(5000), s / len(midis)) * env * 0.38


def pluck(midi, dur, duty=0.125):
    n = int((dur + 0.08) * SR)
    s = osc_square(mtof(midi), n, duty)
    env = env_adsr(n, a=0.001, d=0.06, s=0.2, r=0.05, gate=int(dur * SR))
    return s * env * 0.22


def lead(midi, dur):
    n = int((dur + 0.1) * SR)
    t = np.arange(n) / SR
    f = mtof(midi) * 2 ** (np.clip((t - 0.15) / 0.2, 0, 1) * 0.15 * np.sin(2 * np.pi * 6 * t) / 12)
    s = osc_square(f, n, 0.5) * 0.6 + osc_square(f * 1.003, n, 0.25) * 0.4
    env = env_adsr(n, a=0.005, d=0.1, s=0.7, r=0.08, gate=int(dur * SR * 0.95))
    return signal.sosfilt(sos_lp(4500), s) * env * 0.2


def siren(dur, base):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(base) * 2 ** ((6 * (0.5 + 0.5 * np.sin(2 * np.pi * t / dur * 2))) / 12)
    s = osc_square(f, n, 0.5)
    return signal.sosfilt(sos_lp(3000), s) * np.sin(np.pi * t / dur) * 0.12


def glitch_burst(dur, rng):
    n = int(dur * SR)
    out = np.zeros(n)
    pos = 0
    while pos < n:
        ln = int(rng.uniform(0.01, 0.05) * SR)
        kind = rng.integers(0, 3)
        tt = np.arange(ln) / SR
        if kind == 0:
            seg = rng.standard_normal(ln) * 0.3
        elif kind == 1:
            seg = osc_square(rng.uniform(200, 2000), ln, 0.5) * 0.2
        else:
            seg = np.sin(2 * np.pi * rng.uniform(50, 120) * tt) * 0.4
        out[pos:pos + ln] = seg[: n - pos]
        pos += ln + int(rng.uniform(0, 0.02) * SR)
    return out

# ---------------------------------------------------------------- composição
# Motivos de 2 compassos: (posição em 16 avos, duração em 16 avos, grau da escala)

SONGS = {
    'insert-coin': {
        'title': 'Insert Coin', 'bpm': 120, 'root': 60, 'scale': 'major',
        'prog': [[0, 2, 4], [4, 6, 8], [5, 7, 9], [3, 5, 7]],
        'bass': 'chip', 'heavy': False,
        'motifs': {
            'A': [(0, 2, 4), (2, 2, 4), (4, 4, 7), (8, 2, 6), (10, 2, 4), (12, 4, 2),
                  (16, 2, 4), (18, 2, 6), (20, 4, 8), (24, 2, 6), (26, 2, 4), (28, 4, 1)],
            'B': [(0, 2, 5), (2, 2, 7), (4, 4, 9), (8, 2, 7), (10, 2, 5), (12, 4, 4),
                  (16, 4, 3), (20, 2, 5), (22, 2, 7), (24, 8, 5)],
            'C': [(0, 3, 7), (3, 3, 7), (6, 2, 6), (8, 4, 4), (12, 2, 2), (14, 2, 4),
                  (16, 3, 8), (19, 3, 8), (22, 2, 7), (24, 4, 6), (28, 4, 4)],
            'D': [(0, 3, 9), (3, 3, 9), (6, 2, 8), (8, 4, 7), (12, 4, 5),
                  (16, 2, 3), (18, 2, 5), (20, 2, 7), (22, 2, 8), (24, 8, 7)],
        },
        # (tipo, quem, motivos, variação)  tipo define bateria/arranjo
        'form': [
            ('intro', None, 4, 0),
            ('verse', 'opp', 'AB', 0), ('verse', 'bf', 'AB', 0),
            ('verse', 'opp', 'AB', 1), ('verse', 'bf', 'AB', 1),
            ('chorus', 'opp', 'CD', 0), ('chorus', 'bf', 'CD', 0),
            ('chorus', 'opp', 'CD', 1), ('chorus', 'bf', 'CD', 1),
            ('break', None, 4, 0),
            ('verse', 'opp', 'AB', 1), ('verse', 'bf', 'AB', 1),
            ('chorus', 'opp', 'CD', 1), ('chorus', 'bf', 'CD', 2),
            ('outro', None, 4, 0),
        ],
    },
    'power-up': {
        'title': 'Power Up', 'bpm': 150, 'root': 57, 'scale': 'minor',
        'prog': [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]],
        'bass': 'saw', 'heavy': False,
        'motifs': {
            'A': [(0, 2, 7), (2, 2, 7), (4, 2, 9), (6, 2, 7), (8, 2, 11), (10, 2, 9), (12, 4, 7),
                  (16, 2, 5), (18, 2, 7), (20, 2, 9), (22, 2, 7), (24, 2, 9), (26, 2, 7), (28, 4, 5)],
            'B': [(0, 2, 9), (2, 1, 8), (3, 1, 9), (4, 2, 11), (6, 2, 9), (8, 4, 6), (12, 2, 4), (14, 2, 6),
                  (16, 2, 8), (18, 2, 10), (20, 4, 8), (24, 2, 6), (26, 2, 8), (28, 4, 10)],
            'C': [(0, 4, 11), (4, 2, 10), (6, 2, 9), (8, 2, 10), (10, 2, 9), (12, 4, 7),
                  (16, 2, 7), (18, 2, 9), (20, 2, 12), (22, 2, 11), (24, 8, 9)],
            'D': [(0, 2, 9), (2, 2, 11), (4, 4, 11), (8, 2, 9), (10, 2, 8), (12, 4, 6),
                  (16, 2, 6), (18, 2, 8), (20, 2, 10), (22, 2, 11), (24, 8, 8)],
        },
        'form': [
            ('intro', None, 8, 0),
            ('verse', 'opp', 'AB', 0), ('verse', 'bf', 'AB', 0),
            ('verse', 'opp', 'AB', 1), ('verse', 'bf', 'AB', 1),
            ('chorus', 'opp', 'CD', 0), ('chorus', 'bf', 'CD', 0),
            ('chorus', 'opp', 'CD', 1), ('chorus', 'bf', 'CD', 1),
            ('break', None, 4, 0),
            ('chorus', 'opp', 'C', 1), ('chorus', 'bf', 'D', 1),
            ('chorus', 'opp', 'C', 0), ('chorus', 'bf', 'D', 2),
            ('chorus', 'opp', 'CD', 1), ('chorus', 'bf', 'CD', 2),
            ('outro', None, 4, 0),
        ],
    },
    'final-boss': {
        'title': 'Final Boss', 'bpm': 175, 'root': 62, 'scale': 'harmonic',
        'prog': [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        'bass': 'dist', 'heavy': True,
        'motifs': {
            'A': [(0, 2, 0), (2, 2, 0), (4, 2, 2), (6, 2, 4), (8, 2, 7), (10, 2, 6), (12, 4, 4),
                  (16, 2, 5), (18, 2, 4), (20, 2, 2), (22, 2, 4), (24, 4, 5), (28, 4, 7)],
            'B': [(0, 2, 3), (2, 2, 5), (4, 2, 7), (6, 2, 5), (8, 4, 3), (12, 2, 2), (14, 2, 3),
                  (16, 2, 4), (18, 2, 6), (20, 4, 8), (24, 2, 6), (26, 2, 4), (28, 4, 1)],
            'C': [(0, 1, 7), (1, 1, 7), (2, 2, 6), (4, 1, 7), (5, 1, 7), (6, 2, 9), (8, 2, 7), (10, 2, 6),
                  (12, 2, 4), (14, 2, 6), (16, 4, 5), (20, 2, 7), (22, 2, 9), (24, 4, 9), (28, 4, 7)],
            'D': [(0, 2, 7), (2, 2, 5), (4, 2, 3), (6, 2, 5), (8, 2, 7), (10, 2, 7), (12, 4, 5),
                  (16, 2, 4), (18, 2, 4), (20, 2, 6), (22, 2, 8), (24, 8, 6)],
        },
        'form': [
            ('intro', None, 8, 0),
            ('verse', 'opp', 'AB', 0), ('verse', 'bf', 'AB', 0),
            ('verse', 'opp', 'AB', 1), ('verse', 'bf', 'AB', 1),
            ('chorus', 'opp', 'CD', 0), ('chorus', 'bf', 'CD', 0),
            ('transform', None, 4, 0),
            ('overdrive', 'opp', 'CD', 1), ('overdrive', 'bf', 'CD', 1),
            ('overdrive', 'opp', 'C', 1), ('overdrive', 'bf', 'D', 1),
            ('overdrive', 'opp', 'C', 0), ('overdrive', 'bf', 'D', 2),
            ('verse2', 'opp', 'AB', 1), ('verse2', 'bf', 'AB', 1),
            ('overdrive', 'opp', 'CD', 1), ('overdrive', 'bf', 'CD', 2),
            ('outro', None, 4, 0),
        ],
    },
}


def vary(motif, var, last_of_turn):
    """Variações: 0 = original, 1 = ornamentada (divide notas longas), 2 = final resolvendo na tônica."""
    notes = list(motif)
    if var >= 1:
        out = []
        for i, (p, l, d) in enumerate(notes):
            nxt = notes[i + 1][2] if i + 1 < len(notes) else d
            if l == 4 and i + 1 < len(notes):
                step = 1 if nxt > d else -1
                out += [(p, 2, d), (p + 2, 2, d + step)]
            else:
                out.append((p, l, d))
        notes = out
    if var == 2 and last_of_turn:
        p, l, d = notes[-1]
        notes[-1] = (p, l, 7)
    return notes


def build_timeline(cfg):
    """Expande a forma em compassos, notas cantadas e eventos."""
    bars = []   # [{'type':..., 'who':...}]
    vocal = []  # notas cantadas
    for sec_type, who, arg, var in cfg['form']:
        if who is None:
            for _ in range(arg):
                bars.append({'type': sec_type, 'who': None})
            continue
        for mi, name in enumerate(arg):
            start_bar = len(bars)
            last = mi == len(arg) - 1
            for (p, l, d) in vary(cfg['motifs'][name], var, last):
                vocal.append({'who': who, 'bar': start_bar, 'pos': p, 'len': l, 'deg': d,
                              'motif': name, 'type': sec_type, 'phrase': f'{start_bar}{name}'})
            bars.append({'type': sec_type, 'who': who})
            bars.append({'type': sec_type, 'who': who})
    return bars, vocal


def render_song(key):
    cfg = SONGS[key]
    bpm, root, scale = cfg['bpm'], cfg['root'], cfg['scale']
    step = 60.0 / bpm / 4.0           # um 16 avo em segundos
    bar_s = step * 16
    bars, vocal = build_timeline(cfg)
    total = len(bars) * bar_s + 3.0
    n = int(total * SR)
    rng = np.random.default_rng(sum(map(ord, key)))

    drums = np.zeros((n, 2))
    bass = np.zeros((n, 2))
    harm = np.zeros((n, 2))
    arp = np.zeros((n, 2))
    fx = np.zeros((n, 2))
    v_opp = np.zeros((n, 2))
    v_bf = np.zeros((n, 2))

    K, S, C, H, HO, CR = kick(cfg['heavy']), snare(), clap(), hat(), hat(True), crash()
    T1, T2, T3 = tom(180), tom(140), tom(100)

    def at(bar, pos16):
        return int((bar * 16 + pos16) * step * SR)

    def chord_midis(bar, octave_shift=0, base_oct=-12):
        degs = cfg['prog'][bar % 4]
        return [deg_to_midi(root, scale, d) + base_oct + octave_shift for d in degs]

    prev_type = None
    for b, info in enumerate(bars):
        typ = info['type']
        nxt = bars[b + 1]['type'] if b + 1 < len(bars) else None
        first = typ != prev_type
        prev_type = typ
        degs = cfg['prog'][b % 4]
        rootm = deg_to_midi(root, scale, degs[0]) - 24
        if rootm < 33:
            rootm += 12
        cm = chord_midis(b)

        # ---- bateria
        if typ == 'intro':
            idx = b
            if idx >= 2 or len([x for x in bars if x['type'] == 'intro']) <= 4:
                for q in (0, 8):
                    add(drums, at(b, q), K)
            for q in range(0, 16, 2):
                add(drums, at(b, q), H * 0.7, 0.3)
            if idx % 2 == 1:
                add(drums, at(b, 12), S * 0.8)
        elif typ in ('verse', 'verse2'):
            kpat = [0, 8, 10] if b % 2 == 0 else [0, 6, 8]
            for q in kpat:
                add(drums, at(b, q), K)
            for q in (4, 12):
                add(drums, at(b, q), S)
            for q in range(0, 16, 2):
                add(drums, at(b, q), H * (0.8 if q % 4 else 0.5), 0.3)
        elif typ in ('chorus', 'overdrive'):
            for q in (0, 4, 8, 12):
                add(drums, at(b, q), K)
            for q in (4, 12):
                add(drums, at(b, q), S)
                add(drums, at(b, q), C * 0.6, -0.2)
            for q in range(16):
                if q % 4 == 2:
                    add(drums, at(b, q), HO * 0.6, 0.3)
                elif typ == 'overdrive' or q % 2 == 0:
                    add(drums, at(b, q), H * (0.5 + 0.3 * (q % 2 == 0)), 0.3)
            if first:
                add(drums, at(b, 0), CR, -0.3)
        elif typ in ('break', 'transform'):
            if nxt not in ('break', 'transform'):
                # virada de caixa
                for q in range(0, 16, 1 if typ == 'transform' else 2):
                    add(drums, at(b, q), S * (0.3 + 0.7 * q / 16))
            elif typ == 'break':
                add(drums, at(b, 0), K * 0.7)
        elif typ == 'outro':
            ob = sum(1 for x in bars[:b] if x['type'] == 'outro')
            if ob == 0:
                add(drums, at(b, 0), CR, -0.3)
            if ob < 3:
                for q in (0, 8):
                    add(drums, at(b, q), K)
                add(drums, at(b, 4), S * 0.7)
                add(drums, at(b, 12), S * 0.7)
            elif ob == 3:
                add(drums, at(b, 0), K)
                add(drums, at(b, 0), CR, 0.3)
        if (nxt in ('chorus', 'overdrive') and typ in ('verse', 'verse2')) or (nxt == 'outro' and typ != 'outro'):
            for i, q in enumerate((12, 13, 14, 15)):
                add(drums, at(b, q), [T1, T1, T2, T3][i])

        # ---- baixo
        if typ in ('verse', 'verse2', 'chorus', 'overdrive', 'intro') or (typ == 'outro' and b < len(bars) - 1):
            if typ == 'intro' and b < 2 and cfg['heavy']:
                pass
            elif typ in ('chorus', 'overdrive'):
                pat = [(0, 3, 0), (3, 3, 12), (6, 2, 0), (8, 2, 0), (10, 2, 12), (12, 2, 0), (14, 2, 7)]
                for p, l, o in pat:
                    add(bass, at(b, p), bass_note(rootm + o, l * step, cfg['bass']))
            else:
                for p in range(0, 16, 2):
                    o = 12 if p % 4 == 2 else 0
                    add(bass, at(b, p), bass_note(rootm + o, 2 * step, cfg['bass']))
        elif typ == 'outro' and b == len(bars) - 1:
            add(bass, at(b, 0), bass_note(rootm, 8 * step, cfg['bass']))

        # ---- harmonia
        if typ in ('break', 'transform', 'intro', 'verse', 'verse2'):
            add(harm, at(b, 0), pad_chord(cm, bar_s, 1400 if typ != 'break' else 2200), 0)
        if typ in ('chorus', 'overdrive'):
            add(harm, at(b, 0), pad_chord(cm, bar_s, 2600) * 0.7)
            for q in (2, 6, 10, 14):
                add(harm, at(b, q), stab([m + 12 for m in cm], step * 1.5), 0.25 if q % 4 == 2 else -0.25)
        if typ == 'outro':
            ob = sum(1 for x in bars[:b] if x['type'] == 'outro')
            add(harm, at(b, 0), pad_chord(cm if ob < 3 else chord_midis(0), bar_s * (1 if ob < 3 else 2), 1800))

        # ---- arpejo chiptune
        if typ not in ('outro',) or b < len(bars) - 1:
            arp_notes = [m + 24 for m in cm] + [cm[0] + 36]
            rate = 1 if typ in ('chorus', 'overdrive', 'break') else 2
            if typ == 'intro' and b < 2:
                rate = 4
            for i, q in enumerate(range(0, 16, rate)):
                m = arp_notes[i % len(arp_notes)] if typ != 'overdrive' else arp_notes[(i * 3) % len(arp_notes)]
                add(arp, at(b, q), pluck(m, step * rate * 0.9, 0.125 if typ != 'overdrive' else 0.25),
                    0.5 if i % 2 else -0.5)

        # ---- efeitos / leads
        if typ == 'intro' and b == 0:
            # "moeda inserida"
            add(fx, 0, np.concatenate([pluck(deg_to_midi(root, scale, 7) + 12, 0.07, 0.5),
                                       pluck(deg_to_midi(root, scale, 11) + 12, 0.25, 0.5)]) * 2.0)
        if typ in ('break', 'transform') and nxt not in ('break', 'transform'):
            add(fx, at(b, 0), riser(bar_s))
        if typ == 'transform':
            tb = sum(1 for x in bars[:b] if x['type'] == 'transform')
            add(fx, at(b, 0), glitch_burst(bar_s * (0.25 + 0.2 * tb), rng) * 0.8)
            add(fx, at(b, 8), siren(bar_s / 2, root + 12))
        if typ == 'overdrive' and first:
            add(fx, at(b, 0), siren(bar_s * 2, root + 12) * 0.8)
        if typ == 'break' and cfg['heavy'] is False:
            # melodia de "tela de pause" na pausa
            mot = cfg['motifs']['A'] if b % 4 < 2 else cfg['motifs']['B']
            off = 0 if b % 2 == 0 else 16
            for p, l, d in mot:
                if off <= p < off + 16:
                    add(fx, at(b, p - off), lead(deg_to_midi(root, scale, d) + 12, l * step), 0.15)
        if typ == 'intro' and b >= len([x for x in bars if x['type'] == 'intro']) - 4:
            ib = b - (len([x for x in bars if x['type'] == 'intro']) - 4)
            mot = cfg['motifs']['C']
            off = 0 if ib % 2 == 0 else 16
            for p, l, d in mot:
                if off <= p < off + 16:
                    add(fx, at(b, p - off), lead(deg_to_midi(root, scale, d), l * step) * 0.9, -0.15)

    # ---- vozes
    last_midi = {}
    for nt in vocal:
        midi = deg_to_midi(root, scale, nt['deg'])
        t0 = at(nt['bar'], nt['pos'])
        dur = nt['len'] * step
        kind = 'bf' if nt['who'] == 'bf' else 'robot'
        syl = (SYL_BF if kind == 'bf' else SYL_ROBO)[rng.integers(0, 6)]
        prev = last_midi.get(nt['who'])
        glide = 0.0
        if prev is not None and nt['len'] >= 4 and abs(prev - midi) <= 4:
            glide = (prev - midi) * 0.5
        last_midi[nt['who']] = midi
        sig = voice_note(midi + (0 if kind == 'bf' else -12 if key == 'final-boss' and nt['type'] == 'overdrive' else 0),
                         dur, syl, kind, rng, glide)
        if kind == 'robot' and nt['type'] == 'overdrive':
            sig = np.tanh(sig * 6) * 0.25 + voice_note(midi, dur, syl, kind, rng) * 0.6
        add(v_bf if kind == 'bf' else v_opp, t0, sig, 0.0)
        nt['time'] = (nt['bar'] * 16 + nt['pos']) * step * 1000.0
        nt['ms'] = dur * 1000.0
        nt['midi'] = midi

    # ---- mix
    drums = signal.sosfilt(sos_hp(30), drums, axis=0)
    inst = drums * 1.0 + bass * 0.9 + reverb(harm, 1.6, 0.35, 2) * 0.55 + echo(arp, step * 3, 0.35, 0.3) * 0.6 \
        + reverb(fx, 1.2, 0.3, 3) * 0.8
    inst = limiter(inst, 1.6)
    vg = []
    for vbuf in (v_opp, v_bf):
        vb = signal.sosfilt(sos_hp(120), vbuf, axis=0)
        vb = echo(vb, step * 3, 0.25, 0.12)
        vb = reverb(vb, 1.3, 0.22, 4)
        vg.append(vb)
    # nivela as duas vozes pelo RMS das partes cantadas e comprime os picos
    def active_rms(x):
        e = np.abs(x).mean(axis=1)
        return np.sqrt(np.mean(x[e > 0.02 * e.max()] ** 2))
    inst_rms = np.sqrt(np.mean(inst ** 2)) / np.max(np.abs(inst)) * 0.72
    v_opp_n, v_bf_n = [np.tanh(v / active_rms(v) * inst_rms * 1.15 / 0.55) * 0.55 for v in vg]

    sd = os.path.join(MOD, 'songs', key)
    save_ogg(os.path.join(sd, 'Inst.ogg'), inst, 0.72)
    save_ogg(os.path.join(sd, 'Voices-Opponent.ogg'), v_opp_n, None)
    save_ogg(os.path.join(sd, 'Voices-Player.ogg'), v_bf_n, None)

    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, key + '.json'), 'w') as f:
        json.dump({'key': key, 'title': cfg['title'], 'bpm': bpm, 'bars': bars, 'vocal': vocal,
                   'length_s': total}, f, indent=1)
    print(f'{key}: {len(bars)} compassos, {len(vocal)} notas cantadas, {total:.1f}s')

# ---------------------------------------------------------------- música de menu/diálogo


def render_lobby():
    bpm = 100
    step = 60 / bpm / 4
    root = 60
    prog = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]]
    bars = 8
    n = int((bars * 16 * step) * SR)
    buf = np.zeros((n + SR, 2))
    for b in range(bars):
        degs = prog[b % 4]
        cm = [deg_to_midi(root, 'major', d) - 12 for d in degs]
        add(buf, int(b * 16 * step * SR), pad_chord(cm, 16 * step, 1200) * 0.6)
        add(buf, int(b * 16 * step * SR), bass_note(cm[0] - 12, 6 * step, 'chip'))
        add(buf, int((b * 16 + 8) * step * SR), bass_note(cm[0] - 12, 6 * step, 'chip'))
        notes = [m + 24 for m in cm]
        for i, q in enumerate(range(0, 16, 2)):
            add(buf, int((b * 16 + q) * step * SR), pluck(notes[(i * 2) % 3], step * 1.8, 0.25) * 0.8,
                0.4 if i % 2 else -0.4)
        for q in range(0, 16, 4):
            add(buf, int((b * 16 + q) * step * SR), hat() * 0.5, 0.3)
    # junta o rabo do reverb no começo pra fazer loop sem emenda
    buf = reverb(buf, 1.2, 0.3, 7)
    loop = buf[:n].copy()
    loop[:SR] += buf[n:n + SR]
    save_ogg(os.path.join(MOD, 'music', 'arcade-lobby.ogg'), limiter(loop, 1.2), 0.6)
    print('arcade-lobby: ok')


def render_sfx():
    rng = np.random.default_rng(99)
    # "voz" do B1-T nas caixas de diálogo
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    blip = osc_square(880 * 2 ** (np.round(t * 60) / 12), n, 0.25) * np.exp(-t / 0.025)
    buf = np.zeros((n, 2))
    add(buf, 0, blip)
    save_ogg(os.path.join(MOD, 'sounds', 'b1t-blip.ogg'), buf, 0.5)
    # estática da Glitch Note
    g = glitch_burst(0.45, rng)
    g *= np.linspace(1, 0, len(g)) ** 0.5
    buf = np.zeros((len(g), 2))
    add(buf, 0, g)
    save_ogg(os.path.join(MOD, 'sounds', 'arcade-glitch.ogg'), buf, 0.8)
    print('efeitos ok')


def render_title():
    """Tema do menu (freakyMenu): 110 BPM, loop de 20 compassos.
    Compassos 0-3 = intro (textos da abertura); a bateria entra no compasso 4 = batida 16,
    exatamente quando a Psych mostra o logo."""
    cfg = SONGS['insert-coin']
    bpm, root, scale = 110, 60, 'major'
    step = 60 / bpm / 4
    bars = 20
    n = int(bars * 16 * step * SR)
    buf = np.zeros((n + 2 * SR, 2))
    drums = np.zeros_like(buf)
    K, S, H, HO, CR = kick(), snare(), hat(), hat(True), crash()
    prog = cfg['prog']

    def at(b, q):
        return int((b * 16 + q) * step * SR)

    melody = ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D']
    for b in range(bars):
        cm = [deg_to_midi(root, scale, d) - 12 for d in prog[b % 4]]
        rootm = cm[0] - 12 if cm[0] - 12 >= 40 else cm[0]
        add(buf, at(b, 0), pad_chord(cm, 16 * step, 1500 if b < 4 else 2200) * 0.7)
        rate = 4 if b < 2 else 2 if b < 4 else 1
        arp = [m + 24 for m in cm] + [cm[0] + 36]
        for i, q in enumerate(range(0, 16, rate)):
            add(buf, at(b, q), pluck(arp[i % 4], step * rate * 0.9, 0.125) * 0.8, 0.5 if i % 2 else -0.5)
        if b >= 2:
            for p in range(0, 16, 2):
                add(buf, at(b, p), bass_note(rootm + (12 if p % 4 == 2 else 0), 2 * step, 'chip') * (0.6 if b < 4 else 1))
        if b == 3:
            for q in range(8, 16):
                add(drums, at(b, q), S * (0.3 + 0.07 * (q - 8)))
        if b >= 4:
            for q in (0, 8, 10) if b % 2 else (0, 6, 8):
                add(drums, at(b, q), K)
            for q in (4, 12):
                add(drums, at(b, q), S)
            for q in range(0, 16, 2):
                add(drums, at(b, q), (HO * 0.5 if q % 4 == 2 else H * 0.6), 0.3)
            if b in (4, 12):
                add(drums, at(b, 0), CR, -0.3)
            # melodia: os motivos das músicas do mod tocados no "lead" chiptune
            mb = b - 4
            mot = cfg['motifs'][melody[(mb // 2) % len(melody)]]
            off = 0 if mb % 2 == 0 else 16
            for p, l, d in mot:
                if off <= p < off + 16:
                    add(buf, at(b, p - off), lead(deg_to_midi(root, scale, d) + 12, l * step) * 1.3, 0.1)
    mix = reverb(buf, 1.4, 0.28, 11) + drums
    loop = mix[:n].copy()
    loop[:2 * SR] += mix[n:n + 2 * SR]   # rabo do reverb volta pro início: loop sem emenda
    save_ogg(os.path.join(MOD, 'music', 'freakyMenu.ogg'), limiter(loop, 1.4), 0.75)
    print('freakyMenu: ok')


if __name__ == '__main__':
    import sys
    keys = sys.argv[1:] or list(SONGS) + ['lobby', 'sfx', 'title']
    for k in keys:
        if k == 'lobby':
            render_lobby()
        elif k == 'sfx':
            render_sfx()
        elif k == 'title':
            render_title()
        else:
            render_song(k)
