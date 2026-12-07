"""Músicas do mod "Vs. Rolo: Episódio Perdido" (Psych Engine 1.0.4).

Clima de desenho animado perdido dos anos 30: piano "stride" desafinado, caixa de música,
vassourinhas na bateria, chiado de vinil e fita que oscila — e que vai se desfazendo em
ruído a cada música. Reaproveita os helpers do synth.py da skill fnf-psych-mod e grava o
mesmo arquivo de notas que o make_charts.py lê.

Uso: python musica.py [rua-sem-fim|fita-velha|quadro-final|menu|lobby|sfx|all]
"""
import json
import os
import sys

import numpy as np
from scipy import signal

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.join(REPO, 'skills', 'fnf-psych-mod', 'scripts'))
from synth import (SR, FORMANTS, SYL_BF, add, build_timeline, deg_to_midi, echo, env_adsr,  # noqa: E402
                   formant_filter, kick, limiter, mtof, osc_saw, osc_square, osc_tri, reverb, save_ogg,
                   sos_bp, sos_hp, sos_lp, voice_note)

MOD = os.path.join(REPO, 'Episodio-Perdido')
BUILD = os.path.join(REPO, '.fnf-build')

# ---------------------------------------------------------------- instrumentos


def piano(midi, dur, vel=1.0, honky=9.0, bright=1.0, rng=None):
    """Piano por síntese aditiva: 2 cordas desafinadas (honky-tonk), parciais inarmônicos."""
    f0 = mtof(midi)
    tail = 0.55 + 0.35 * (midi < 52)
    n = int((dur + tail) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    B = 0.00035
    nparts = 9 if f0 < 900 else 5
    for k in range(1, nparts + 1):
        fk = k * f0 * np.sqrt(1 + B * k * k)
        if fk > 9000:
            break
        amp = (1.0 / k ** 1.15) * (bright ** (k - 1) if bright < 1 else 1.0)
        tau = (1.6 if midi < 60 else 1.0) / (1 + 0.45 * k)
        dec = np.exp(-t / tau)
        for cents in (-honky / 2, honky / 2):
            ph = (rng.random() if rng is not None else 0.0) * 2 * np.pi
            out += amp * dec * np.sin(2 * np.pi * fk * 2 ** (cents / 1200) * t + ph) * 0.5
    # martelo
    h = int(0.012 * SR)
    hn = (rng.standard_normal(h) if rng is not None else np.random.standard_normal(h)) * np.linspace(1, 0, h) ** 2
    out[:h] += signal.sosfilt(sos_bp(min(f0 * 3, 6000) * 0.6, min(f0 * 3, 6000) * 1.6), hn) * 0.25
    # abafador ao soltar a tecla
    g = int(dur * SR)
    rel = np.ones(n)
    if g < n:
        rel[g:] = np.exp(-(np.arange(n - g) / SR) / 0.09)
    atk = np.minimum(1, np.arange(n) / (0.002 * SR))
    return out * rel * atk * vel * 0.22


def music_box(midi, dur):
    f = mtof(midi)
    n = int((dur + 1.2) * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.9)
    s += 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.35)
    s += 0.22 * np.sin(2 * np.pi * f * 4.07 * t) * np.exp(-t / 0.12)
    s += 0.08 * np.sin(2 * np.pi * f * 6.9 * t) * np.exp(-t / 0.05)
    return s * np.minimum(1, np.arange(n) / (0.001 * SR)) * 0.18


def pizz_bass(midi, dur):
    f = mtof(midi)
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    s = osc_tri(f, n) * 0.8 + np.sin(2 * np.pi * f * 2 * t) * 0.15
    env = np.exp(-t / 0.28) * np.minimum(1, np.arange(n) / (0.004 * SR))
    thump = np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.05) * 0.3
    return signal.sosfilt(sos_lp(1200), s * env + thump) * 0.5


def tuba(midi, dur):
    f = mtof(midi)
    n = int((dur + 0.08) * SR)
    s = osc_saw(f, n) * 0.6 + osc_square(f, n, 0.5) * 0.4
    env = env_adsr(n, a=0.02, d=0.1, s=0.75, r=0.06, gate=int(dur * 0.85 * SR))
    s = signal.sosfilt(sos_lp(650), s) * env
    return np.tanh(s * 1.4) * 0.45


def brush(rng, length=0.18, amp=1.0):
    n = int(length * SR)
    t = np.arange(n) / SR
    nz = signal.sosfilt(sos_bp(1800, 7500), rng.standard_normal(n))
    env = np.minimum(1, t / 0.03) * np.exp(-t / 0.07)
    return nz * env * 0.22 * amp


def rim(rng):
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 1650 * t) * np.exp(-t / 0.012) + signal.sosfilt(sos_bp(2500, 6000), rng.standard_normal(n)) * np.exp(-t / 0.006) * 0.5
    return s * 0.35


def soft_kick():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    f = 95 * np.exp(-t / 0.05) + 48
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11) * 0.75


def body_snare(rng):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04) * 0.5
    s += signal.sosfilt(sos_bp(1500, 8000), rng.standard_normal(n)) * np.exp(-t / 0.09) * 0.5
    return s * 0.6


def ride(rng):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    s = signal.sosfilt(sos_hp(5000), rng.standard_normal(n)) * np.exp(-t / 0.16)
    s += sum(np.sin(2 * np.pi * f * t) for f in (3150, 4270, 5610)) * np.exp(-t / 0.3) * 0.04
    return s * 0.12


def footstep(rng, high):
    """'toc' de sapato de desenho (bloco de madeira)."""
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    f = 720 if high else 540
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.018) + np.sin(2 * np.pi * f * 2.6 * t) * np.exp(-t / 0.008) * 0.3
    s += signal.sosfilt(sos_bp(900, 3000), rng.standard_normal(n)) * np.exp(-t / 0.004) * 0.3
    return s * 0.45


def heartbeat():
    k = soft_kick() * 1.2
    out = np.zeros(int(0.5 * SR))
    out[:len(k)] += k
    out[int(0.17 * SR):int(0.17 * SR) + len(k)] += k * 0.7
    return signal.sosfilt(sos_lp(400), out)


def drone(dur, midi, rng, grit=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    s = np.zeros(n)
    for det in (-0.13, 0.0, 0.11):
        s += np.sin(2 * np.pi * f * 2 ** (det / 12) * t + rng.random() * 6.28)
        s += 0.3 * np.sin(2 * np.pi * 2 * f * 2 ** (det / 12) * t)
    nz = signal.sosfilt(sos_bp(f * 2, f * 6), rng.standard_normal(n)) * 0.6
    swell = 0.5 + 0.5 * np.sin(2 * np.pi * t / max(dur, 1) - np.pi / 2)
    s = (s * 0.3 + nz * (0.3 + grit)) * swell
    if grit:
        s = np.tanh(s * (1 + grit * 4)) * 0.7
    return s * 0.35


def static_burst(dur, rng, amp=1.0):
    n = int(dur * SR)
    s = rng.standard_normal(n)
    hold = rng.integers(2, 9)
    s = np.repeat(s[::hold], hold)[:n]
    s = signal.sosfilt(sos_hp(700), s)
    gate = (rng.random(n // 400 + 1) > 0.25).repeat(400)[:n]
    env = np.minimum(1, np.arange(n) / (0.01 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.02 * SR))
    return s * gate * env * 0.2 * amp


def reverse_swell(midis, dur, rng):
    """Acorde de piano tocado ao contrário (sobe até o próximo compasso)."""
    n = int(dur * SR)
    s = np.zeros(n)
    for m in midis:
        p = piano(m, dur, 0.8, rng=rng)[:n]
        s[:len(p)] += p
    s = s[::-1]
    return reverb(np.stack([s, s], 1), 1.5, 0.5, 9)[:n, 0] * 1.4


# ---------------------------------------------------------------- fita / vinil


def wow_curve(n, depth_cents, flutter_cents, rng, wobbles=None):
    """Atraso (em amostras) que faz a fita oscilar. wobbles: lista de (t0, t1, extra_cents)."""
    t = np.arange(n) / SR
    k = 1200 / np.log(2)
    fw, ff = 0.55, 6.3
    d = (depth_cents / k) / (2 * np.pi * fw) * np.sin(2 * np.pi * fw * t)
    d += (flutter_cents / k) / (2 * np.pi * ff) * np.sin(2 * np.pi * ff * t + 1.3)
    if wobbles:
        for t0, t1, extra in wobbles:
            m = (t >= t0) & (t < t1)
            ft = 1.7
            d[m] += (extra / k) / (2 * np.pi * ft) * np.sin(2 * np.pi * ft * (t[m] - t0)) * np.sin(np.pi * (t[m] - t0) / (t1 - t0))
    return (d - d.min() + 0.0005) * SR


def apply_wow(buf, delay):
    n = len(buf)
    idx = np.arange(n) - delay
    out = np.zeros_like(buf)
    for c in range(buf.shape[1]):
        out[:, c] = np.interp(idx, np.arange(n), buf[:, c], left=0, right=0)
    return out


def crackle(n, rng, density=6.0, amp=1.0):
    out = np.zeros(n)
    k = int(n / SR * density)
    pos = rng.integers(0, n - 200, k)
    for p in pos:
        ln = rng.integers(20, 160)
        out[p:p + ln] += rng.standard_normal(ln) * np.exp(-np.arange(ln) / (ln / 4)) * rng.random() ** 2
    out = signal.sosfilt(sos_hp(900), out)
    hiss = signal.sosfilt(sos_bp(2500, 9000), rng.standard_normal(n)) * 0.012
    return (out * 0.5 + hiss) * amp


def crush(x, bits=5, hold=3):
    y = np.repeat(x[::hold], hold, axis=0)[:len(x)]
    q = 2 ** (bits - 1)
    return np.round(y * q) / q


def tape_stop(seg, rng):
    """A fita para: a velocidade cai até zero na primeira metade do trecho."""
    n = len(seg)
    half = n // 2
    rate = np.ones(n)
    rate[:half] = np.linspace(1, 0, half) ** 1.5
    rate[half:] = 0
    pos = np.cumsum(rate)
    out = np.zeros_like(seg)
    for c in range(seg.shape[1]):
        out[:, c] = np.interp(pos, np.arange(n), seg[:, c])
    out[half:] = 0
    return out

# ---------------------------------------------------------------- vozes


SYL_ROLO = [('l', 'a'), ('d', 'u'), ('h', 'i'), ('l', 'o'), ('n', 'a'), ('h', 'e')]


def rolo_voice(midi, dur, syl, rng, dark=0.0):
    """Voz do Rolo: falsete fino de desenho antigo, vibrato largo e 'nasal'.
    dark > 0 dobra a voz uma oitava abaixo, distorcida (forma distorcida)."""
    n = int((dur + 0.15) * SR)
    t = np.arange(n) / SR
    cons, vowel = syl
    semis = -1.6 * np.exp(-t / 0.04)
    vib = np.clip((t - 0.12) / 0.15, 0, 1) * 0.38 * np.sin(2 * np.pi * 6.4 * t)
    semis = semis + vib
    f = mtof(midi) * 2 ** (semis / 12)
    src = osc_saw(f, n) * 0.75 + osc_square(f, n, 0.18) * 0.25
    src += rng.standard_normal(n) * 0.04
    v = formant_filter(src, vowel, 1.5)
    v += signal.sosfilt(sos_bp(1600, 2300), src) * 0.35   # nasal
    gate = int(max(dur * 0.9, 0.06) * SR)
    env = env_adsr(n, a=0.015, d=0.1, s=0.85, r=0.07, gate=gate)
    if cons in ('d', 'l', 'n'):
        k = int(0.03 * SR)
        v[:k] *= np.linspace(0.2, 1, k)
    if cons == 'h':
        ln = int(0.05 * SR)
        v[:ln] += signal.sosfilt(sos_bp(1500, 6000), rng.standard_normal(ln)) * np.linspace(0.3, 0, ln)
    out = v * env
    if dark > 0:
        f2 = f / 2 * 2 ** (rng.uniform(-0.15, 0.15) / 12)
        src2 = osc_saw(f2, n) + osc_saw(f2 * 1.012, n)
        low = formant_filter(src2, vowel, 0.78) * env
        low = np.tanh(low * (3 + 6 * dark)) * 0.35
        ring = np.sin(2 * np.pi * 47 * t)
        out = out * (1 - 0.45 * dark) + out * ring * 0.35 * dark + low * dark
        # gagueira de fita: repete pedacinhos
        if rng.random() < 0.35 * dark and n > SR * 0.2:
            ch = int(0.035 * SR)
            st = int(0.02 * SR)
            piece = out[st:st + ch].copy()
            for r in range(1, 4):
                a = st + r * ch
                if a + ch < n:
                    out[a:a + ch] = piece * (0.9 ** r)
    return out


def bf_voice(midi, dur, rng, glide=0.0):
    syl = SYL_BF[rng.integers(0, len(SYL_BF))]
    return voice_note(midi, dur, syl, 'bf', rng, glide)

# ---------------------------------------------------------------- as músicas


SONGS = {
    'rua-sem-fim': {
        'title': 'Rua Sem Fim', 'bpm': 118, 'root': 57, 'scale': 'harmonic',
        'prog': [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        'grit': 0.0, 'wow': (4, 3), 'crackle': 1.0, 'rolo_dark': 0.0,
        'motifs': {
            'A': [[0, 2, 4], [2, 2, 4], [4, 2, 2], [6, 2, 0], [8, 4, 1], [12, 4, 2], [16, 2, 5], [18, 2, 4],
                  [20, 2, 2], [22, 2, 0], [24, 8, 2]],
            'B': [[0, 2, 3], [2, 2, 5], [4, 2, 7], [6, 2, 5], [8, 4, 3], [12, 4, 2], [16, 2, 1], [18, 2, 2],
                  [20, 2, 1], [22, 2, -1], [24, 8, 1]],
            'C': [[0, 2, 7], [2, 2, 7], [4, 2, 9], [6, 2, 7], [8, 2, 4], [10, 2, 5], [12, 4, 4], [16, 2, 5],
                  [18, 2, 5], [20, 2, 7], [22, 2, 9], [24, 4, 8], [28, 4, 7]],
            'D': [[0, 2, 10], [2, 2, 9], [4, 2, 7], [6, 2, 5], [8, 2, 7], [10, 2, 5], [12, 4, 3], [16, 2, 4],
                  [18, 2, 6], [20, 2, 8], [22, 2, 6], [24, 8, 4]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['break', None, 4, 0],
                 ['chorus', 'opp', 'CD', 1], ['chorus', 'bf', 'CD', 2],
                 ['chorus', 'opp', 'C', 1], ['chorus', 'bf', 'D', 2],
                 ['outro', None, 4, 0]],
    },
    'fita-velha': {
        'title': 'Fita Velha', 'bpm': 145, 'root': 59, 'scale': 'minor',
        'prog': [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]],
        'grit': 0.35, 'wow': (9, 5), 'crackle': 1.5, 'rolo_dark': 0.15,
        'motifs': {
            'A': [[0, 2, 4], [2, 2, 4], [4, 1, 5], [5, 1, 4], [6, 2, 2], [8, 2, 4], [10, 2, 7], [12, 4, 6],
                  [16, 2, 5], [18, 2, 4], [20, 2, 2], [22, 2, 4], [24, 4, 0], [28, 4, 2]],
            'B': [[0, 2, 6], [2, 2, 4], [4, 2, 2], [6, 2, 4], [8, 2, 6], [10, 2, 7], [12, 4, 8], [16, 2, 8],
                  [18, 1, 7], [19, 1, 8], [20, 2, 10], [22, 2, 8], [24, 8, 6]],
            'C': [[0, 2, 7], [2, 2, 9], [4, 2, 7], [6, 2, 4], [8, 1, 7], [9, 1, 7], [10, 2, 9], [12, 4, 11],
                  [16, 2, 9], [18, 2, 7], [20, 2, 5], [22, 2, 7], [24, 4, 9], [28, 4, 7]],
            'D': [[0, 2, 9], [2, 2, 8], [4, 2, 6], [6, 2, 4], [8, 2, 6], [10, 2, 8], [12, 4, 9], [16, 2, 10],
                  [18, 2, 8], [20, 2, 6], [22, 2, 8], [24, 8, 6]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['break', None, 4, 0],
                 ['chorus', 'opp', 'CD', 1], ['chorus', 'bf', 'CD', 2],
                 ['chorus', 'opp', 'C', 1], ['chorus', 'bf', 'D', 1],
                 ['chorus', 'opp', 'C', 2], ['chorus', 'bf', 'D', 2],
                 ['outro', None, 4, 0]],
    },
    'quadro-final': {
        'title': 'Quadro Final', 'bpm': 172, 'root': 60, 'scale': 'harmonic',
        'prog': [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        'grit': 0.7, 'wow': (12, 7), 'crackle': 2.0, 'rolo_dark': 0.3,
        'motifs': {
            'A': [[0, 2, 4], [2, 1, 4], [3, 1, 5], [4, 2, 4], [6, 2, 2], [8, 2, 0], [10, 2, 2], [12, 2, 4],
                  [14, 2, 7], [16, 4, 5], [20, 2, 4], [22, 2, 2], [24, 2, 0], [26, 2, 2], [28, 4, 0]],
            'B': [[0, 2, 3], [2, 2, 5], [4, 2, 7], [6, 2, 5], [8, 2, 3], [10, 2, 2], [12, 4, 0], [16, 2, 6],
                  [18, 1, 6], [19, 1, 7], [20, 2, 8], [22, 2, 6], [24, 8, 4]],
            'C': [[0, 2, 7], [2, 2, 7], [4, 1, 9], [5, 1, 8], [6, 2, 7], [8, 2, 4], [10, 2, 7], [12, 4, 9],
                  [16, 2, 9], [18, 1, 8], [19, 1, 7], [20, 2, 5], [22, 2, 7], [24, 4, 9], [28, 2, 7], [30, 2, 5]],
            'D': [[0, 2, 10], [2, 2, 9], [4, 2, 7], [6, 2, 5], [8, 1, 7], [9, 1, 9], [10, 2, 10], [12, 4, 7],
                  [16, 2, 6], [18, 2, 8], [20, 2, 6], [22, 2, 4], [24, 8, 4]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['transform', None, 4, 0],
                 ['overdrive', 'opp', 'CD', 1], ['overdrive', 'bf', 'CD', 2],
                 ['overdrive', 'opp', 'C', 1], ['overdrive', 'bf', 'D', 1],
                 ['overdrive', 'opp', 'C', 2], ['overdrive', 'bf', 'D', 2],
                 ['break', None, 4, 0],
                 ['overdrive', 'opp', 'AB', 1], ['overdrive', 'bf', 'AB', 2],
                 ['outro', None, 4, 0]],
    },
}


def render_song(key):
    cfg = json.loads(json.dumps(SONGS[key]))
    cfg['key'] = key
    cfg['form'] = [tuple(x) for x in cfg['form']]
    cfg['motifs'] = {k: [tuple(n) for n in v] for k, v in cfg['motifs'].items()}
    bpm, root, scale, grit = cfg['bpm'], cfg['root'], cfg['scale'], cfg['grit']
    step = 60.0 / bpm / 4.0
    bar_s = step * 16
    bars, vocal = build_timeline(cfg)
    total = len(bars) * bar_s + 3.0
    n = int(total * SR)
    rng = np.random.default_rng(sum(map(ord, key)) * 7)

    stems = {k: np.zeros((n, 2)) for k in ('drums', 'piano', 'bass', 'box', 'fx', 'dirty', 'v_opp', 'v_bf')}

    def at(b, q):
        return int((b * 16 + q) * step * SR)

    def chord(b, base=-12):
        return [deg_to_midi(root, scale, d) + base for d in cfg['prog'][b % 4]]

    n_intro = sum(1 for x in bars if x['type'] == 'intro')
    K = soft_kick()
    HK = kick(True)
    prev = None
    for b, info in enumerate(bars):
        typ = info['type']
        nxt = bars[b + 1]['type'] if b + 1 < len(bars) else None
        first = typ != prev
        prev = typ
        cm = chord(b)
        rootm = deg_to_midi(root, scale, cfg['prog'][b % 4][0]) - 24
        while rootm < 36:
            rootm += 12
        fifth = rootm + 7
        dr, pn, bs, bx, fx, dt = (stems[k] for k in ('drums', 'piano', 'bass', 'box', 'fx', 'dirty'))

        # ---------------- intro: a caminhada
        if typ == 'intro':
            for q in (0, 4, 8, 12):
                add(dr, at(b, q), footstep(rng, q % 8 == 0), -0.3 if q % 8 == 0 else 0.3)
            if key == 'quadro-final':
                add(fx, at(b, 0), heartbeat() * 0.9)
                add(fx, at(b, 8), heartbeat() * 0.7)
                if b == 0:
                    add(dt, 0, drone(bar_s * n_intro, rootm + 12, rng, grit) * 0.8)
            if b >= 2 or key != 'quadro-final':
                for q, mm in ((0, cm), (8, cm)):
                    add(pn, at(b, q), sum_notes([piano(m + 12, step * 7, 0.55, rng=rng) for m in mm]), 0.1)
            # caixa de música anuncia o refrão nas últimas 4
            if b >= n_intro - 4:
                ib = b - (n_intro - 4)
                mot = cfg['motifs']['C']
                off = 0 if ib % 2 == 0 else 16
                for p, l, d in mot:
                    if off <= p < off + 16:
                        add(bx, at(b, p - off), music_box(deg_to_midi(root, scale, d) + 12, l * step), 0.2)

        # ---------------- estrofes: piano stride + vassourinhas
        if typ in ('verse', 'verse2'):
            for q in (0, 8):
                add(dr, at(b, q), K * 0.8)
                add(pn, at(b, q), piano(rootm if q == 0 else fifth, step * 3, 0.9, rng=rng), -0.15)
                add(bs, at(b, q), pizz_bass(rootm if q == 0 else fifth, step * 4))
            for q in (4, 12):
                add(dr, at(b, q), brush(rng, amp=1.1), 0.1)
                add(pn, at(b, q), sum_notes([piano(m + 12, step * 2.5, 0.6, rng=rng) for m in cm]), 0.15)
            for q in range(2, 16, 4):
                add(dr, at(b, q), brush(rng, 0.1, 0.45), -0.25)
            if typ == 'verse2':
                for q in range(0, 16, 2):
                    add(dr, at(b, q), rim(rng) * (0.5 if q % 4 else 0.3), 0.35)
                if b % 2 == 1:
                    add(bx, at(b, 12), music_box(cm[0] + 36, step * 3), 0.3)
                    add(bx, at(b, 14), music_box(cm[2] + 24, step * 2), -0.3)

        # ---------------- refrão: tudo junto
        if typ in ('chorus', 'overdrive'):
            heavy = typ == 'overdrive'
            for q in (0, 4, 8, 12):
                add(dr, at(b, q), (HK * 0.9 if heavy else K))
            for q in (4, 12):
                add(dr, at(b, q), body_snare(rng) * (1.2 if heavy else 0.9), 0.05)
                add(dr, at(b, q), brush(rng, amp=0.8), -0.1)
            for q in range(0, 16, 2):
                add(dr, at(b, q), ride(rng) * (1.0 if q % 4 else 0.7), 0.4)
            if heavy:
                for q in range(1, 16, 2):
                    add(dt, at(b, q), static_burst(step * 0.6, rng, 0.45 + 0.3 * (q % 4 == 3)), rng.uniform(-0.6, 0.6))
            # tuba oom-pah + piano
            for q, m in ((0, rootm), (4, fifth), (8, rootm), (12, fifth - 12 if fifth - 12 >= 33 else fifth)):
                add(bs, at(b, q), tuba(m, step * 3))
                add(pn, at(b, q), piano(m, step * 2, 0.9, rng=rng), -0.15)
            for q in (2, 6, 10, 14):
                add(pn, at(b, q), sum_notes([piano(m + 12, step * 1.5, 0.55, rng=rng) for m in cm]), 0.2)
            for q in (4, 12):
                add(pn, at(b, q), sum_notes([piano(m + 24, step * 1.2, 0.35, rng=rng) for m in cm]), 0.3)
            if first:
                add(dr, at(b, 0), ride(rng) * 3.0, -0.3)
                if heavy:
                    add(fx, at(b, 0), static_burst(bar_s * 0.5, rng, 1.2))
            if heavy and b % 4 == 0:
                add(dt, at(b, 0), drone(bar_s * 4, rootm + 12, rng, grit))

        # ---------------- pausa: só caixa de música e chiado
        if typ == 'break':
            mot = cfg['motifs']['A'] if b % 4 < 2 else cfg['motifs']['B']
            off = 0 if b % 2 == 0 else 16
            for p, l, d in mot:
                if off <= p < off + 16:
                    add(bx, at(b, p - off), music_box(deg_to_midi(root, scale, d) + 12, l * step), 0.15)
            add(pn, at(b, 0), sum_notes([piano(m, bar_s * 0.9, 0.45, bright=0.6, rng=rng) for m in cm]), 0)
            if nxt != 'break':
                add(fx, at(b, 0), reverse_swell(chord(b + 1, 0), bar_s, rng) * 0.9)
                for q in range(8, 16):
                    add(dr, at(b, q), brush(rng, 0.12, 0.3 + q / 16), 0)
            if key == 'quadro-final':
                add(fx, at(b, 0), heartbeat() * 0.8)
                add(fx, at(b, 8), heartbeat() * 0.6)

        # ---------------- transformação (fita para, ruído)
        if typ == 'transform':
            tb = sum(1 for x in bars[:b] if x['type'] == 'transform')
            add(fx, at(b, 0), static_burst(bar_s * (0.3 + 0.2 * tb), rng, 0.9 + 0.3 * tb))
            add(fx, at(b, 4), heartbeat() * (0.8 + 0.2 * tb))
            add(fx, at(b, 12), heartbeat() * (0.8 + 0.2 * tb))
            add(dt, at(b, 0), drone(bar_s, rootm + 12 - tb, rng, 0.4 + 0.2 * tb))
            if tb == 0:
                for q in range(0, 16, 2):
                    add(pn, at(b, q), piano(cm[q // 2 % 3] + 12, step * 2, 0.8, rng=rng), 0)
            if nxt != 'transform':
                for q in range(0, 16):
                    add(dr, at(b, q), body_snare(rng) * (0.2 + 0.8 * q / 16))
                add(fx, at(b, 0), reverse_swell(chord(b + 1, 0), bar_s, rng))

        # ---------------- final
        if typ == 'outro':
            ob = sum(1 for x in bars[:b] if x['type'] == 'outro')
            if ob < 2:
                for q in (0, 8):
                    add(dr, at(b, q), K * 0.8)
                    add(pn, at(b, q), piano(rootm if q == 0 else fifth, step * 3, 0.8, rng=rng))
                for q in (4, 12):
                    add(dr, at(b, q), brush(rng), 0.1)
                    add(pn, at(b, q), sum_notes([piano(m + 12, step * 2.5, 0.5, rng=rng) for m in cm]))
            elif ob == 2:
                fin = chord(0)
                add(pn, at(b, 0), sum_notes([piano(m, bar_s * 1.5, 0.8, rng=rng) for m in [fin[0] - 12] + fin]))
                add(bx, at(b, 4), music_box(deg_to_midi(root, scale, 7) + 12, bar_s), 0)
            if ob == 3:
                for q in (0, 6, 12):
                    add(dr, at(b, q), footstep(rng, q == 6) * 0.7, 0)
                if key == 'quadro-final':
                    add(fx, at(b, 8), static_burst(bar_s * 0.5, rng, 1.0))

        # passos de fundo nas estrofes da primeira música (ele nunca para de andar)
        if key == 'rua-sem-fim' and typ in ('verse', 'verse2', 'break'):
            for q in (0, 4, 8, 12):
                add(dr, at(b, q), footstep(rng, q % 8 == 0) * 0.35, -0.5 if q % 8 == 0 else 0.5)

    # ---------------- vozes
    last = {}
    for nt in vocal:
        midi = deg_to_midi(root, scale, nt['deg'])
        t0 = at(nt['bar'], nt['pos'])
        dur = nt['len'] * step
        if nt['who'] == 'bf':
            prv = last.get('bf')
            glide = (prv - midi) * 0.5 if prv is not None and nt['len'] >= 4 and abs(prv - midi) <= 4 else 0.0
            sig = bf_voice(midi, dur, rng, glide)
            add(stems['v_bf'], t0, sig, 0)
        else:
            dark = cfg['rolo_dark']
            if nt['type'] in ('overdrive',):
                dark = 1.0
            elif nt['type'] in ('chorus',):
                dark = min(1.0, dark * 1.5)
            sig = rolo_voice(midi, dur, SYL_ROLO[rng.integers(0, len(SYL_ROLO))], rng, dark)
            add(stems['v_opp'], t0, sig, 0)
        last[nt['who']] = midi
        nt['time'] = (nt['bar'] * 16 + nt['pos']) * step * 1000.0
        nt['ms'] = dur * 1000.0
        nt['midi'] = midi

    # ---------------- mix
    S = stems
    piano_bus = reverb(S['piano'], 1.3, 0.22, 5)
    if grit:
        # o piano vai se corroendo
        piano_bus = piano_bus * (1 - grit * 0.4) + crush(piano_bus, 6, 2) * grit * 0.4
    dirty = S['dirty']
    dirty = np.tanh(crush(dirty, 5, 3) * 2.0) * 0.6
    inst = (signal.sosfilt(sos_hp(30), S['drums'], axis=0) * 1.0 + piano_bus * 1.25 + S['bass'] * 0.9
            + reverb(S['box'], 2.2, 0.45, 6) * 1.1 + reverb(S['fx'], 1.6, 0.3, 7) * 0.9 + dirty * 0.8)
    # som de rádio/vitrola: corta graves e agudos de leve
    inst = signal.sosfilt(sos_bp(45, 9000), inst, axis=0)
    cr = crackle(n, rng, 5 + 4 * grit, cfg['crackle'])
    inst += np.stack([cr, np.roll(cr, 37)], 1)

    # oscilação da fita (mesma curva para Inst e vozes, assim tudo continua afinado)
    wobbles = []
    for b, info in enumerate(bars):
        if info['type'] in ('transform', 'overdrive') and (b == 0 or bars[b - 1]['type'] != info['type']):
            wobbles.append((b * bar_s, (b + 2) * bar_s, 40 if info['type'] == 'transform' else 18))
    dly = wow_curve(n, cfg['wow'][0], cfg['wow'][1], rng, wobbles)
    inst = apply_wow(inst, dly)
    # a fita para na transformação
    for b, info in enumerate(bars):
        if info['type'] == 'transform' and (b == 0 or bars[b - 1]['type'] != 'transform'):
            a, z = at(b, 0), at(b, 8)
            inst[a:z] = tape_stop(inst[a:z], rng) + inst[a:z] * 0.15
    inst = limiter(inst, 1.5)

    vg = []
    for vb in (S['v_opp'], S['v_bf']):
        vb = signal.sosfilt(sos_hp(130), vb, axis=0)
        vb = signal.sosfilt(sos_lp(8500), vb, axis=0)
        vb = echo(vb, step * 3, 0.2, 0.1)
        vb = reverb(vb, 1.4, 0.24, 8)
        vg.append(apply_wow(vb, dly))

    def active_rms(x):
        e = np.abs(x).mean(axis=1)
        return np.sqrt(np.mean(x[e > 0.02 * e.max()] ** 2))
    inst_rms = np.sqrt(np.mean(inst ** 2)) / np.max(np.abs(inst)) * 0.72
    v_opp, v_bf = [np.tanh(v / active_rms(v) * inst_rms * 1.15 / 0.55) * 0.55 for v in vg]

    sd = os.path.join(MOD, 'songs', key)
    os.makedirs(sd, exist_ok=True)
    save_ogg(os.path.join(sd, 'Inst.ogg'), inst, 0.62)
    save_ogg(os.path.join(sd, 'Voices-Opponent.ogg'), v_opp, None)
    save_ogg(os.path.join(sd, 'Voices-Player.ogg'), v_bf, None)
    os.makedirs(BUILD, exist_ok=True)
    out = os.path.join(BUILD, key + '.notes.json')
    json.dump({'key': key, 'title': cfg['title'], 'bpm': bpm, 'bars': bars, 'vocal': vocal, 'length_s': total},
              open(out, 'w'), indent=1)
    print(f'{key}: {len(bars)} compassos, {len(vocal)} notas cantadas, {total:.1f}s')


def sum_notes(sigs):
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for s in sigs:
        out[:len(s)] += s
    return out / max(1, len(sigs)) ** 0.5

# ---------------------------------------------------------------- menu / diálogo / efeitos


def render_menu():
    """freakyMenu: valsa de caixa de música (102 BPM, 4/4 p/ o título), em loop."""
    bpm, root = 102, 57
    step = 60 / bpm / 4
    bars = 16
    n = int(bars * 16 * step * SR)
    rng = np.random.default_rng(11)
    buf = np.zeros((n + SR * 3, 2))
    prog = [[0, 2, 4], [3, 5, 7], [5, 7, 9], [4, 6, 8]]
    mel = [7, 9, 8, 7, 4, 5, 4, 2, 3, 5, 7, 5, 4, 2, 1, -1]
    for b in range(bars):
        cm = [deg_to_midi(root, 'harmonic', d) for d in prog[(b // 2) % 4]]
        t0 = int(b * 16 * step * SR)
        add(buf, t0, piano(cm[0] - 12, step * 6, 0.7, rng=rng), -0.2)
        for q in (4, 8, 12):
            add(buf, t0 + int(q * step * SR), sum_notes([piano(m, step * 3, 0.4, rng=rng) for m in cm]), 0.2)
        for i in range(2):
            d = mel[(b * 2 + i) % len(mel)]
            add(buf, t0 + int(i * 8 * step * SR), music_box(deg_to_midi(root, 'harmonic', d) + 12, step * 7) * 1.3, 0)
        for q in (0, 8):
            add(buf, t0 + int(q * step * SR), footstep(rng, q == 0) * 0.25, 0)
    buf = reverb(buf, 2.0, 0.35, 3)
    # emenda o rabo do reverb no começo para o loop não estalar
    tail = buf[n:]
    buf = buf[:n].copy()
    buf[:len(tail)] += tail
    cr = crackle(n, rng, 5, 1.2)
    buf += np.stack([cr, cr], 1)
    buf = apply_wow(buf, wow_curve(n, 6, 4, rng))
    os.makedirs(os.path.join(MOD, 'music'), exist_ok=True)
    save_ogg(os.path.join(MOD, 'music', 'freakyMenu.ogg'), limiter(buf, 1.2), 0.7)
    print('menu ok', bpm)


def render_lobby():
    """Loop calmo e estranho para diálogos e pause: piano sozinho + chiado."""
    bpm, root = 80, 57
    step = 60 / bpm / 4
    bars = 8
    n = int(bars * 16 * step * SR)
    rng = np.random.default_rng(5)
    buf = np.zeros((n + SR * 3, 2))
    prog = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]]
    for b in range(bars):
        cm = [deg_to_midi(root, 'harmonic', d) for d in prog[b % 4]]
        t0 = int(b * 16 * step * SR)
        for i, q in enumerate((0, 4, 8, 12)):
            m = [cm[0] - 12, cm[1], cm[2], cm[1]][i]
            add(buf, t0 + int(q * step * SR), piano(m, step * 4, 0.5, honky=14, rng=rng), -0.3 + 0.2 * i)
        if b % 2 == 1:
            add(buf, t0 + int(8 * step * SR), music_box(cm[2] + 12, step * 8) * 0.8, 0.3)
    buf = reverb(buf, 2.4, 0.4, 4)
    tail = buf[n:]
    buf = buf[:n].copy()
    buf[:len(tail)] += tail
    cr = crackle(n, rng, 7, 1.4)
    buf += np.stack([cr, cr], 1)
    buf = apply_wow(buf, wow_curve(n, 10, 5, rng))
    save_ogg(os.path.join(MOD, 'music', 'rolo-fita.ogg'), limiter(buf, 1.2), 0.6)
    print('lobby ok')


def render_sfx():
    rng = np.random.default_rng(3)
    d = os.path.join(MOD, 'sounds')
    os.makedirs(d, exist_ok=True)
    # "blip" do diálogo do Rolo: guinchinho
    s = rolo_voice(84, 0.05, ('h', 'i'), rng)[:int(0.09 * SR)]
    save_ogg(os.path.join(d, 'rolo-blip.ogg'), np.stack([s, s], 1), 0.5)
    # estática (nota Estática e transformação)
    s = static_burst(0.45, rng, 2.0)
    save_ogg(os.path.join(d, 'estatica.ogg'), np.stack([s, np.roll(s, 50)], 1), 0.6)
    # projetor de filme (rodando e parando)
    n = int(1.6 * SR)
    out = np.zeros(n)
    t = 0.0
    rate = 24.0
    while t < 1.5:
        i = int(t * SR)
        clk = footstep(rng, True)[:int(0.02 * SR)] * 0.6
        out[i:i + len(clk)] += clk[:max(0, min(len(clk), n - i))]
        rate *= 0.985
        t += 1 / rate
    out += crackle(n, rng, 20, 2)
    save_ogg(os.path.join(d, 'projetor.ogg'), np.stack([out, out], 1), 0.6)
    print('sfx ok')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in SONGS:
        render_song(what)
    elif what == 'menu':
        render_menu()
    elif what == 'lobby':
        render_lobby()
    elif what == 'sfx':
        render_sfx()
    else:
        for k in SONGS:
            render_song(k)
        render_menu()
        render_lobby()
        render_sfx()
