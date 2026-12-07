"""Músicas do mod "Última Luz" (Psych Engine 1.0.4).

Trilha de desenho animado alegre (marimba, piano de brinquedo, baixo saltitante, metais de
desenho, apito de escorrega) que vai sendo engolida pela Escuridão: cortes de sinal,
gagueira digital, bitcrush e um baixo pesado e sujo. A Lumi canta nas pausas, com sinos e
um coral suave: a "luz" da trilha.

Também gera a música do menu, a música do pause, os sons dos diálogos e os três áudios da
tela de morte (a Escuridão passando, o loop corrompido e a luz voltando).

Uso: python musica.py [sinal-fraco|desbotado|fim-da-transmissao|menu|pausa|morte|sfx|all]
"""
import importlib.util
import json
import os
import sys

import numpy as np
from scipy import signal

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(AQUI))
sys.path.insert(0, os.path.join(REPO, 'skills', 'fnf-psych-mod', 'scripts'))
from synth import (SR, SYL_BF, add, build_timeline, clap, deg_to_midi, echo, env_adsr,  # noqa: E402
                   formant_filter, hat, kick, limiter, mtof, osc_saw, osc_square, osc_tri, pad_chord,
                   reverb, riser, save_ogg, snare, sos_bp, sos_hp, sos_lp, voice_note)

# instrumentos já prontos do mod anterior (piano, caixa de música, estática...)
_spec = importlib.util.spec_from_file_location(
    'ep_musica', os.path.join(REPO, 'gerador', 'episodio-perdido', 'musica.py'))
ep = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ep)
piano, music_box, static_burst, reverse_swell, sum_notes, crush = (
    ep.piano, ep.music_box, ep.static_burst, ep.reverse_swell, ep.sum_notes, ep.crush)

MOD = os.path.join(REPO, 'Ultima-Luz')
BUILD = os.path.join(REPO, '.fnf-build')

# ---------------------------------------------------------------- instrumentos de desenho


def marimba(midi, dur, vel=1.0):
    f = mtof(midi)
    n = int((min(dur, 0.6) + 0.35) * SR)
    t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.32)
         + 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.06)
         + 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.015))
    s[:int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return s * vel * 0.3


def toy_piano(midi, dur, vel=1.0):
    """Piano de brinquedo: barras metálicas + o piano 'honky' do mod anterior, bem agudo."""
    f = mtof(midi)
    n = int((dur + 0.5) * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.1)
    s += 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.03)
    s *= np.exp(-t / 0.45)
    return s * vel * 0.18


def bouncy_bass(midi, dur):
    """Baixo 'boing': senoide com queda de altura no ataque e um pouco de quadrada."""
    n = int((dur + 0.06) * SR)
    t = np.arange(n) / SR
    f = mtof(midi) * 2 ** ((5 * np.exp(-t / 0.02)) / 12)
    ph = np.cumsum(f) / SR
    s = np.sin(2 * np.pi * ph) * 0.85 + osc_square(f, n, 0.5) * 0.12
    env = env_adsr(n, a=0.002, d=0.12, s=0.55, r=0.04, gate=int(dur * SR * 0.8))
    return signal.sosfilt(sos_lp(1800), s) * env * 0.6


def horn_stab(midis, dur, bright=2600):
    """Metais de desenho: serras desafinadas com filtro que abre e fecha (bwaaap)."""
    n = int((dur + 0.08) * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for m in midis:
        for det in (-0.06, 0.05):
            s += osc_saw(mtof(m + det), n)
    s /= len(midis) * 2
    fenv = 400 + bright * np.exp(-t / 0.09)
    out = np.zeros(n)
    blocks = 24
    for b in range(blocks):
        a, z = b * n // blocks, (b + 1) * n // blocks
        out[a:z] = signal.sosfilt(sos_lp(float(np.mean(fenv[a:z]))), s[a:z])
    env = env_adsr(n, a=0.01, d=0.08, s=0.6, r=0.05, gate=int(dur * SR * 0.85))
    return out * env * 0.45


def slide_whistle(m0, m1, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    m = m0 + (m1 - m0) * (t / dur) ** 0.8
    f = mtof(m) * 2 ** (0.25 * np.sin(2 * np.pi * 7 * t) / 12)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    s += np.random.default_rng(4).standard_normal(n) * 0.04
    return s * np.sin(np.pi * t / dur) ** 0.5 * 0.16


def bell(midi, dur, vel=1.0):
    """Sino de luz: parciais de sino + brilho longo (tema da Lumi)."""
    f = mtof(midi)
    n = int((dur + 1.6) * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for k, a, tau in ((1, 1, 1.4), (2.0, 0.5, 0.9), (3.01, 0.3, 0.5), (4.16, 0.22, 0.3), (5.43, 0.12, 0.2)):
        s += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / tau)
    return s * vel * 0.12


def choir(midis, dur):
    """'Aaah' suave: serras com filtro de vogal a, vibrato lento."""
    n = int((dur + 0.5) * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for m in midis:
        for det in (-0.1, 0.0, 0.11):
            f = mtof(m + det) * 2 ** (0.12 * np.sin(2 * np.pi * 4.8 * t + m) / 12)
            s += osc_saw(f, n)
    s = formant_filter(s / (len(midis) * 3), 'a', 1.35)
    env = env_adsr(n, a=0.25, d=0.3, s=0.9, r=0.4, gate=int(dur * SR))
    return s * env * 0.6


def dark_bass(midi, dur, rng, wob=4.0):
    """Baixo da Escuridão: serras desafinadas, distorção e filtro 'wobble'."""
    n = int((dur + 0.05) * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    s = osc_saw(f, n) + osc_saw(f * 1.009, n) + osc_square(f / 2, n, 0.5) * 0.8
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * wob * t)
    out = np.zeros(n)
    blocks = max(8, int(dur * 60))
    for b in range(blocks):
        a, z = b * n // blocks, (b + 1) * n // blocks
        out[a:z] = signal.sosfilt(sos_lp(200 + 1800 * float(np.mean(lfo[a:z]))), s[a:z])
    out = np.tanh(out * 2.6)
    env = env_adsr(n, a=0.004, d=0.1, s=0.9, r=0.03, gate=int(dur * SR * 0.95))
    return out * env * 0.42


def sub_drop(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 90 * (0.33 ** (t / dur))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * 0.7)) * 0.8


def glitch_chirp(rng, dur=0.12):
    """Bip digital quebrado (pedaços de quadrada em alturas aleatórias)."""
    n = int(dur * SR)
    out = np.zeros(n)
    pos = 0
    while pos < n:
        ln = int(rng.uniform(0.008, 0.03) * SR)
        f = rng.choice([110, 220, 440, 880, 1760, 3520]) * rng.uniform(0.97, 1.03)
        seg = osc_square(f, ln, rng.uniform(0.1, 0.5)) * 0.25
        out[pos:pos + ln] = seg[: n - pos]
        pos += ln
    return out


def dark_whoosh(dur, rng, up=False):
    """Varredura de ruído (a Escuridão passando)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    out = np.zeros(n)
    blocks = 40
    for b in range(blocks):
        a, z = b * n // blocks, (b + 1) * n // blocks
        x = b / blocks
        fc = 200 * (25 ** (x if up else 1 - x))
        out[a:z] = signal.sosfilt(sos_bp(fc * 0.6, fc * 1.8 + 100), nz[a:z])
    return out * np.sin(np.pi * t / dur) ** 1.5 * 0.7


def stutter(buf, a, chunk, reps, rng, bits=6):
    """Gagueira digital: repete um pedacinho do próprio áudio, esmagado."""
    if a + chunk * reps >= len(buf) or a < 0:
        return
    piece = buf[a:a + chunk].copy()
    piece = crush(piece, bits, int(rng.integers(2, 5)))
    fade = np.ones(chunk)
    k = max(1, chunk // 30)
    fade[:k] = np.linspace(0, 1, k)
    fade[-k:] = np.linspace(1, 0, k)
    for r in range(reps):
        buf[a + r * chunk:a + (r + 1) * chunk] = piece * fade[:, None] * (0.95 ** r)


def signal_drop(buf, a, z):
    """Queda de sinal: abafa e corta o áudio num trecho (fica só um zumbido)."""
    if z <= a:
        return
    seg = buf[a:z]
    hum = np.sin(2 * np.pi * 60 * np.arange(z - a) / SR) * 0.05
    buf[a:z] = signal.sosfilt(sos_bp(500, 2200), seg, axis=0) * 0.25 + hum[:, None]

# ---------------------------------------------------------------- vozes


SYL_POMPOM = [('b', 'o'), ('p', 'a'), ('h', 'i'), ('b', 'u'), ('l', 'a'), ('p', 'i')]
SYL_LUMI = [('l', 'a'), ('h', 'a'), ('n', 'o'), ('l', 'u'), ('h', 'e'), ('m', 'i')]


def pompom_voice(midi, dur, syl, rng, glitch=0.0):
    """Voz do Pompom: coelho de desenho, 'boing' no começo de cada nota e vibrato rápido.
    glitch > 0 corrompe: dobra uma oitava abaixo distorcida, saltos de altura, gagueira e bitcrush."""
    n = int((dur + 0.12) * SR)
    t = np.arange(n) / SR
    cons, vowel = syl
    semis = -2.4 * np.exp(-t / 0.03)
    semis = semis + np.clip((t - 0.1) / 0.12, 0, 1) * 0.3 * np.sin(2 * np.pi * 7.2 * t)
    if glitch > 0 and rng.random() < 0.35 * glitch and n > SR * 0.18:
        # salto de altura no meio da nota (sinal pulando)
        a = int(rng.uniform(0.3, 0.6) * n)
        semis[a:a + int(0.07 * SR)] += rng.choice([-12, 7, 12])
    f = mtof(midi) * 2 ** (semis / 12)
    src = osc_saw(f, n) * 0.6 + osc_square(f, n, 0.3) * 0.4
    v = formant_filter(src, vowel, 1.34)
    gate = int(max(dur * 0.88, 0.06) * SR)
    env = env_adsr(n, a=0.01, d=0.09, s=0.85, r=0.06, gate=gate)
    if cons in ('b', 'p'):
        k = int(0.02 * SR)
        v[:k] *= np.linspace(0.1, 1, k)
    if cons == 'h':
        ln = int(0.04 * SR)
        v[:ln] += signal.sosfilt(sos_bp(1500, 6000), rng.standard_normal(ln)) * np.linspace(0.25, 0, ln)
    out = v * env
    if glitch > 0:
        f2 = f / 2
        low = formant_filter(osc_saw(f2, n) + osc_saw(f2 * 1.015, n), vowel, 0.8) * env
        low = np.tanh(low * (3 + 8 * glitch)) * 0.3
        out = out * (1 - 0.35 * glitch) + low * glitch
        out = out * (1 - 0.5 * glitch) + crush(out, 6, 3) * 0.5 * glitch
        if rng.random() < 0.4 * glitch and n > SR * 0.22:
            ch = int(0.03 * SR)
            st = int(0.03 * SR)
            piece = out[st:st + ch].copy()
            for r in range(1, 4):
                a = st + r * ch
                if a + ch < n:
                    out[a:a + ch] = piece * 0.92 ** r
    return out


def lumi_voice(midi, dur, rng):
    """Voz da Lumi: clara e doce, ataque suave, respiro e vibrato calmo."""
    syl = SYL_LUMI[rng.integers(0, len(SYL_LUMI))]
    n = int((dur + 0.14) * SR)
    t = np.arange(n) / SR
    semis = -0.5 * np.exp(-t / 0.04) + np.clip((t - 0.15) / 0.2, 0, 1) * 0.28 * np.sin(2 * np.pi * 5.3 * t)
    f = mtof(midi) * 2 ** (semis / 12)
    src = osc_saw(f, n) * 0.45 + osc_tri(f, n) * 0.55 + rng.standard_normal(n) * 0.035
    v = formant_filter(src, syl[1], 1.48)
    gate = int(max(dur * 0.92, 0.06) * SR)
    env = env_adsr(n, a=0.03, d=0.12, s=0.85, r=0.09, gate=gate)
    if syl[0] in ('l', 'n', 'm'):
        k = int(0.035 * SR)
        v[:k] *= np.linspace(0.2, 1, k)
    if syl[0] == 'h':
        ln = int(0.05 * SR)
        v[:ln] += signal.sosfilt(sos_bp(1800, 7000), rng.standard_normal(ln)) * np.linspace(0.2, 0, ln)
    return v * env * 1.1


def bf_voice(midi, dur, rng, glide=0.0):
    syl = SYL_BF[rng.integers(0, len(SYL_BF))]
    return voice_note(midi, dur, syl, 'bf', rng, glide)

# ---------------------------------------------------------------- as músicas


SONGS = {
    'sinal-fraco': {
        'title': 'Sinal Fraco', 'bpm': 128, 'root': 62, 'scale': 'major',
        'prog': [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        'glitch': 0.15, 'dark_chorus': False,
        'motifs': {
            'A': [[0, 2, 4], [2, 2, 4], [4, 2, 5], [6, 2, 4], [8, 2, 2], [10, 2, 0], [12, 4, 2], [16, 2, 4],
                  [18, 2, 7], [20, 2, 5], [22, 2, 4], [24, 8, 2]],
            'B': [[0, 2, 2], [2, 2, 3], [4, 2, 4], [6, 2, 5], [8, 4, 4], [12, 4, 2], [16, 2, 1], [18, 2, 2],
                  [20, 2, 3], [22, 2, 1], [24, 8, 0]],
            'C': [[0, 2, 7], [2, 1, 7], [3, 1, 8], [4, 2, 9], [6, 2, 7], [8, 2, 5], [10, 2, 4], [12, 4, 5],
                  [16, 2, 4], [18, 2, 5], [20, 2, 7], [22, 2, 4], [24, 4, 2], [28, 4, 4]],
            'D': [[0, 2, 5], [2, 2, 4], [4, 2, 2], [6, 2, 4], [8, 2, 5], [10, 2, 7], [12, 4, 9], [16, 2, 8],
                  [18, 2, 7], [20, 2, 5], [22, 2, 4], [24, 8, 0]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['break', None, 4, 0],
                 ['chorus', 'opp', 'CD', 1], ['chorus', 'bf', 'CD', 2],
                 ['outro', None, 4, 0]],
    },
    'desbotado': {
        'title': 'Desbotado', 'bpm': 150, 'root': 57, 'scale': 'minor',
        'prog': [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]],
        'glitch': 0.45, 'dark_chorus': True,
        'motifs': {
            'A': [[0, 2, 0], [2, 2, 2], [4, 2, 4], [6, 2, 2], [8, 2, 4], [10, 2, 5], [12, 4, 4], [16, 2, 2],
                  [18, 2, 4], [20, 1, 5], [21, 1, 4], [22, 2, 2], [24, 4, 0], [28, 4, -1]],
            'B': [[0, 2, 2], [2, 2, 4], [4, 2, 6], [6, 2, 4], [8, 2, 5], [10, 2, 4], [12, 4, 2], [16, 2, 4],
                  [18, 2, 2], [20, 2, 1], [22, 2, 2], [24, 8, 0]],
            'C': [[0, 2, 7], [2, 2, 6], [4, 2, 7], [6, 2, 9], [8, 4, 7], [12, 2, 4], [14, 2, 5], [16, 2, 6],
                  [18, 2, 7], [20, 2, 6], [22, 2, 4], [24, 4, 5], [28, 4, 4]],
            'D': [[0, 2, 4], [2, 2, 5], [4, 2, 7], [6, 2, 5], [8, 2, 4], [10, 2, 2], [12, 4, 4], [16, 2, 5],
                  [18, 1, 4], [19, 1, 5], [20, 2, 7], [22, 2, 9], [24, 8, 7]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['break', 'bf', 'AB', 0],
                 ['chorus', 'opp', 'CD', 1], ['chorus', 'bf', 'CD', 2],
                 ['chorus', 'opp', 'C', 1], ['chorus', 'bf', 'D', 2],
                 ['outro', None, 4, 0]],
    },
    'fim-da-transmissao': {
        'title': 'Fim da Transmissao', 'bpm': 172, 'root': 60, 'scale': 'harmonic',
        'prog': [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        'glitch': 0.75, 'dark_chorus': True,
        'motifs': {
            'A': [[0, 2, 4], [2, 1, 4], [3, 1, 5], [4, 2, 6], [6, 2, 4], [8, 2, 2], [10, 2, 4], [12, 4, 0],
                  [16, 2, 2], [18, 2, 4], [20, 2, 5], [22, 2, 4], [24, 4, 2], [28, 4, -1]],
            'B': [[0, 2, 0], [2, 2, 2], [4, 2, 4], [6, 2, 6], [8, 2, 7], [10, 2, 6], [12, 4, 4], [16, 2, 5],
                  [18, 1, 4], [19, 1, 5], [20, 2, 6], [22, 2, 4], [24, 8, 2]],
            'C': [[0, 2, 7], [2, 1, 7], [3, 1, 6], [4, 2, 7], [6, 2, 9], [8, 2, 10], [10, 2, 9], [12, 4, 7],
                  [16, 2, 6], [18, 1, 7], [19, 1, 6], [20, 2, 4], [22, 2, 6], [24, 4, 7], [28, 4, 4]],
            'D': [[0, 2, 9], [2, 2, 10], [4, 2, 9], [6, 2, 7], [8, 1, 6], [9, 1, 7], [10, 2, 9], [12, 4, 11],
                  [16, 2, 10], [18, 2, 9], [20, 2, 7], [22, 2, 6], [24, 8, 7]],
        },
        'form': [['intro', None, 8, 0],
                 ['verse', 'opp', 'AB', 0], ['verse', 'bf', 'AB', 0],
                 ['verse2', 'opp', 'AB', 1], ['verse2', 'bf', 'AB', 2],
                 ['chorus', 'opp', 'CD', 0], ['chorus', 'bf', 'CD', 0],
                 ['transform', None, 4, 0],
                 ['overdrive', 'opp', 'CD', 1], ['overdrive', 'bf', 'CD', 2],
                 ['overdrive', 'opp', 'C', 1], ['overdrive', 'bf', 'D', 1],
                 ['break', 'bf', 'CD', 0],
                 ['overdrive', 'opp', 'AB', 1], ['overdrive', 'bf', 'AB', 2],
                 ['outro', None, 4, 0]],
    },
}


def render_song(key):
    cfg = json.loads(json.dumps(SONGS[key]))
    cfg['key'] = key
    cfg['form'] = [tuple(x) for x in cfg['form']]
    cfg['motifs'] = {k: [tuple(n) for n in v] for k, v in cfg['motifs'].items()}
    bpm, root, scale, glitch = cfg['bpm'], cfg['root'], cfg['scale'], cfg['glitch']
    step = 60.0 / bpm / 4.0
    bar_s = step * 16
    bars, vocal = build_timeline(cfg)
    total = len(bars) * bar_s + 3.0
    n = int(total * SR)
    rng = np.random.default_rng(sum(map(ord, key)) * 13)

    stems = {k: np.zeros((n, 2)) for k in ('drums', 'keys', 'bass', 'horn', 'light', 'fx', 'dark', 'v_opp', 'v_bf')}
    dr, ky, bs, hn, lt, fx, dk = (stems[k] for k in ('drums', 'keys', 'bass', 'horn', 'light', 'fx', 'dark'))

    def at(b, q):
        return int((b * 16 + q) * step * SR)

    def chord(b, base=0):
        return [deg_to_midi(root, scale, d) + base for d in cfg['prog'][b % 4]]

    def mel(name, b, base=12):
        """Notas do motivo 'name' que caem no compasso b (motivos têm 2 compassos)."""
        mot = cfg['motifs'][name]
        off = 0 if b % 2 == 0 else 16
        return [(p - off, l, deg_to_midi(root, scale, d) + base) for p, l, d in mot if off <= p < off + 16]

    K, KH, S, C, H, HO = kick(False), kick(True), snare(), clap(), hat(), hat(True)
    n_intro = sum(1 for x in bars if x['type'] == 'intro')
    prev = None
    glitch_bars = []
    for b, info in enumerate(bars):
        typ = info['type']
        nxt = bars[b + 1]['type'] if b + 1 < len(bars) else None
        first = typ != prev
        prev = typ
        cm = chord(b)
        rootm = deg_to_midi(root, scale, cfg['prog'][b % 4][0]) - 24
        while rootm < 34:
            rootm += 12
        fifth = rootm + 7

        # ---------------- intro: vinheta de desenho
        if typ == 'intro':
            dark_intro = key == 'fim-da-transmissao'
            if dark_intro:
                if b == 0:
                    add(dk, 0, ep.drone(bar_s * n_intro, rootm + 12, rng, 0.6) * 0.7)
                if b % 2 == 0:
                    add(fx, at(b, 0), sub_drop(bar_s) * 0.7)
                if b >= 4:
                    for q in (0, 6, 10):
                        add(dr, at(b, q), KH * 0.7)
            # vinheta (marimba com o refrão); a partir da metade entram palmas e baixo
            for p, l, m in mel('C', b):
                v = marimba(m, l * step, 0.9)
                if dark_intro:
                    v = crush(v, 5, 4) * 0.8
                add(ky, at(b, p), v, 0.2)
            if b >= n_intro // 2:
                for q in (0, 8):
                    add(bs, at(b, q), bouncy_bass(rootm if q == 0 else fifth, step * 3))
                for q in (4, 12):
                    add(dr, at(b, q), C * 0.8, 0.05)
                if not dark_intro:
                    for q in range(0, 16, 4):
                        add(dr, at(b, q + 2), H * 0.7, 0.3)
            for q in (0, 8):
                add(ky, at(b, q), sum_notes([toy_piano(m + 12, step * 4, 0.6) for m in cm]), -0.2)
            if b == n_intro // 2 - 1 and not dark_intro:
                add(fx, at(b, 8), slide_whistle(72, 91, step * 8), 0.3)
            if b == n_intro - 1:
                glitch_bars.append((b, 12, 4 if key == 'sinal-fraco' else 8))

        # ---------------- estrofes: groove saltitante
        if typ in ('verse', 'verse2'):
            for q in (0, 6, 8):
                add(dr, at(b, q), K * (0.9 if q != 6 else 0.6))
            for q in (4, 12):
                add(dr, at(b, q), C, 0.05)
                if glitch > 0.4:
                    add(dr, at(b, q), S * 0.5, -0.05)
            for q in range(0, 16, 2):
                add(dr, at(b, q), H * (0.8 if q % 4 else 0.5), 0.3)
            if typ == 'verse2':
                for q in range(1, 16, 2):
                    add(dr, at(b, q), H * 0.35, -0.3)
            for q, m in ((0, rootm), (3, rootm), (6, fifth), (8, rootm + 12), (10, rootm), (14, fifth)):
                add(bs, at(b, q), bouncy_bass(m, step * 1.6))
            for q in (2, 6, 10, 14):
                add(ky, at(b, q), sum_notes([toy_piano(m + 12, step * 1.2, 0.5) for m in cm]), 0.15)
            if typ == 'verse2' and b % 2 == 0:
                add(hn, at(b, 0), horn_stab([m for m in cm], step * 2), -0.1)
            if b % 2 == 1:
                for q, m in ((12, cm[2] + 24), (14, cm[1] + 24)):
                    add(ky, at(b, q), marimba(m, step * 2, 0.6), -0.3)
            if rng.random() < glitch * 0.5:
                glitch_bars.append((b, 14, 4))

        # ---------------- refrão: metais e marimba dobrando a melodia
        if typ in ('chorus', 'overdrive'):
            heavy = typ == 'overdrive'
            dark = heavy or (cfg['dark_chorus'] and b % 4 >= 2)
            for q in (0, 4, 8, 12):
                add(dr, at(b, q), KH if heavy else K)
            for q in (4, 12):
                add(dr, at(b, q), S * (1.1 if heavy else 0.8), 0.05)
                add(dr, at(b, q), C * 0.7, -0.05)
            for q in (2, 6, 10, 14):
                add(dr, at(b, q), HO * 0.6, 0.35)
            if heavy:
                for q in range(0, 16):
                    add(dr, at(b, q), H * (0.5 if q % 2 else 0.25), -0.35)
            # baixo: saltitante no refrão normal, Escuridão no pesado
            if dark:
                add(dk, at(b, 0), dark_bass(rootm, bar_s * 0.98, rng, wob=bpm / 60 * (2 if heavy else 1)))
            else:
                for q in range(0, 16, 2):
                    add(bs, at(b, q), bouncy_bass(rootm + (12 if q % 4 == 2 else 0), step * 1.5))
            for q, ln in ((0, 3), (3, 3), (6, 2), (10, 2), (12, 4)):
                st = horn_stab(cm, step * ln * 0.8, 3200 if not heavy else 1800)
                if heavy:
                    st = crush(st, 6, 2)
                add(hn, at(b, q), st, 0.1)
            # quem não está cantando ganha a marimba com o motivo do refrão
            name = 'C' if b % 4 < 2 else 'D'
            for p, l, m in mel(name, b, 24):
                v = marimba(m, l * step, 0.35)
                add(ky, at(b, p), crush(v, 6, 3) if heavy else v, -0.25)
            if first:
                add(fx, at(b, 0), static_burst(bar_s * 0.25, rng, 0.8) if heavy else
                    slide_whistle(84, 96, step * 3) * 0.8)
            if heavy and rng.random() < 0.7:
                add(fx, at(b, int(rng.integers(0, 4)) * 4 + 2), glitch_chirp(rng), rng.uniform(-0.7, 0.7))
            if rng.random() < glitch * (0.9 if heavy else 0.5):
                glitch_bars.append((b, 12 if rng.random() < 0.5 else 14, 4 if not heavy else 8))

        # ---------------- pausa: a luz da Lumi (sinos e coral)
        if typ == 'break':
            add(lt, at(b, 0), choir([m + 12 for m in cm], bar_s), 0)
            for q in (0, 4, 8, 12):
                add(lt, at(b, q), bell(cm[(q // 4) % 3] + 24, step * 4, 0.8), -0.4 + 0.25 * (q // 4))
            add(bs, at(b, 0), bouncy_bass(rootm, step * 6) * 0.7)
            add(dr, at(b, 0), K * 0.6)
            if info['who'] is not None:   # a Lumi está cantando: palmas leves
                for q in (4, 12):
                    add(dr, at(b, q), C * 0.45, 0.1)
            if nxt != 'break':
                add(fx, at(b, 0), reverse_swell(chord(b + 1, 0), bar_s, rng) * 0.8)
                add(fx, at(b, 8), riser(step * 8) * 0.8)

        # ---------------- transformação: o sinal cai
        if typ == 'transform':
            tb = sum(1 for x in bars[:b] if x['type'] == 'transform')
            add(fx, at(b, 0), static_burst(bar_s * (0.3 + 0.2 * tb), rng, 1.0 + 0.3 * tb))
            add(fx, at(b, 0), sub_drop(bar_s) * (0.8 + 0.1 * tb))
            add(dk, at(b, 0), ep.drone(bar_s, rootm + 12 - tb, rng, 0.5 + 0.2 * tb))
            add(fx, at(b, 8), dark_whoosh(step * 8, rng, up=True) * 0.8, 0)
            for q in range(0, 16, 4):
                add(fx, at(b, q + 2), glitch_chirp(rng, 0.08), rng.uniform(-0.6, 0.6))
            if tb == 0:
                for p, l, m in mel('C', b):
                    add(ky, at(b, p), crush(marimba(m, l * step, 0.9), 4, 6), 0)
            if nxt != 'transform':
                for q in range(0, 16):
                    add(dr, at(b, q), S * (0.2 + 0.8 * q / 16))

        # ---------------- final
        if typ == 'outro':
            ob = sum(1 for x in bars[:b] if x['type'] == 'outro')
            fin = chord(0)
            if ob == 0:
                for q in (0, 8):
                    add(dr, at(b, q), K * 0.8)
                    add(bs, at(b, q), bouncy_bass(rootm if q == 0 else fifth, step * 3))
                for q in (4, 12):
                    add(dr, at(b, q), C * 0.8)
                add(ky, at(b, 0), sum_notes([toy_piano(m + 12, step * 6, 0.6) for m in fin]))
            elif ob == 1:
                if key == 'fim-da-transmissao':
                    # a luz vence: acorde maior brilhante
                    maj = [root, root + 4, root + 7]
                    add(lt, at(b, 0), choir([m + 12 for m in maj], bar_s * 2), 0)
                    for i, m in enumerate(maj + [root + 12]):
                        add(lt, at(b, i * 2), bell(m + 24, step * 8), -0.3 + 0.2 * i)
                else:
                    # "tá-dá!" de desenho: V - I nos metais
                    five = chord(3)
                    add(hn, at(b, 0), horn_stab(five, step * 2), 0)
                    add(hn, at(b, 4), horn_stab([fin[0] + 12] + fin, step * 8), 0)
                    add(dr, at(b, 4), K)
                    add(dr, at(b, 4), C)
            elif ob == 2:
                if key != 'sinal-fraco':
                    add(fx, at(b, 4), static_burst(step * 6, rng, 0.6))
                add(fx, at(b, 8), slide_whistle(91, 70, step * 6) * (1 if key == 'sinal-fraco' else 0.5), 0.3)

    # ---------------- vozes
    last = {}
    for nt in vocal:
        midi = deg_to_midi(root, scale, nt['deg'])
        t0 = at(nt['bar'], nt['pos'])
        dur = nt['len'] * step
        if nt['who'] == 'bf':
            if nt['type'] == 'break':
                sig = lumi_voice(midi, dur, rng)        # na pausa quem canta é a Lumi (gfSection)
            else:
                prv = last.get('bf')
                glide = (prv - midi) * 0.5 if prv is not None and nt['len'] >= 4 and abs(prv - midi) <= 4 else 0.0
                sig = bf_voice(midi, dur, rng, glide)
            add(stems['v_bf'], t0, sig, 0)
        else:
            g = glitch
            if nt['type'] == 'overdrive':
                g = 1.0
            elif nt['type'] == 'chorus':
                g = min(1.0, glitch * 1.4)
            sig = pompom_voice(midi, dur, SYL_POMPOM[rng.integers(0, len(SYL_POMPOM))], rng, g)
            add(stems['v_opp'], t0, sig, 0)
        last[nt['who']] = midi
        nt['time'] = (nt['bar'] * 16 + nt['pos']) * step * 1000.0
        nt['ms'] = dur * 1000.0
        nt['midi'] = midi

    # ---------------- mix
    S_ = stems
    inst = (signal.sosfilt(sos_hp(28), S_['drums'], axis=0) * 1.0 + reverb(S_['keys'], 1.0, 0.2, 5) * 1.1
            + S_['bass'] * 1.0 + reverb(S_['horn'], 0.9, 0.18, 6) * 0.9 + reverb(S_['light'], 2.6, 0.5, 9) * 1.2
            + reverb(S_['fx'], 1.4, 0.3, 7) * 0.8 + np.tanh(S_['dark'] * 1.5) * 0.9)
    # gagueiras digitais (sempre na grade, assim o chart continua no tempo)
    # (b, q, div): do 16 avo q até o fim do compasso, repetindo pedaços de 1/16 (div 4) ou 1/32 (div 8)
    for b, q, div in glitch_bars:
        chunk = int(step * SR * 4 / div)          # div 4 = 1/16, div 8 = 1/32
        reps = int((16 - q) * step * SR // chunk)
        stutter(inst, at(b, q), chunk, reps, rng)
    # quedas de sinal curtinhas nas músicas mais corrompidas
    if glitch >= 0.4:
        for b, info in enumerate(bars):
            if info['type'] in ('verse2', 'chorus') and rng.random() < glitch * 0.25:
                a = at(b, 15)
                signal_drop(inst, a, a + int(step * SR))
    inst = limiter(inst, 1.4)

    vg = []
    for vb in (S_['v_opp'], S_['v_bf']):
        vb = signal.sosfilt(sos_hp(130), vb, axis=0)
        vb = signal.sosfilt(sos_lp(9000), vb, axis=0)
        vb = echo(vb, step * 3, 0.2, 0.1)
        vg.append(reverb(vb, 1.2, 0.2, 8))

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

# ---------------------------------------------------------------- menu, pause, morte, efeitos


def wrap_tail(buf, n):
    """Emenda o rabo do reverb no começo para o loop não estalar."""
    tail = buf[n:]
    out = buf[:n].copy()
    out[:len(tail)] += tail
    return out


def render_menu():
    """freakyMenu: tema de abertura de desenho (115 BPM) com uns tropeços de sinal."""
    bpm, root, scale = 115, 62, 'major'
    step = 60 / bpm / 4
    bars = 16
    n = int(bars * 16 * step * SR)
    rng = np.random.default_rng(21)
    buf = np.zeros((n + SR * 3, 2))
    prog = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]]
    mot = SONGS['sinal-fraco']['motifs']
    K, C, H = kick(), clap(), hat()
    for b in range(bars):
        cm = [deg_to_midi(root, scale, d) for d in prog[(b // 2) % 4]]
        r = cm[0] - 24
        t0 = int(b * 16 * step * SR)

        def at(q):
            return t0 + int(q * step * SR)
        name = 'CD'[(b // 2) % 2] if b >= 8 else 'AB'[(b // 2) % 2]
        off = 0 if b % 2 == 0 else 16
        for p, l, d in mot[name]:
            if off <= p < off + 16:
                add(buf, at(p - off), marimba(deg_to_midi(root, scale, d) + 12, l * step), 0.15)
        for q, m in ((0, r), (6, r + 7), (8, r + 12), (12, r + 7)):
            add(buf, at(q), bouncy_bass(m, step * 2))
        for q in (2, 6, 10, 14):
            add(buf, at(q), sum_notes([toy_piano(m + 12, step, 0.5) for m in cm]), -0.2)
        if b >= 4:
            for q in (0, 8):
                add(buf, at(q), K * 0.8)
            for q in (4, 12):
                add(buf, at(q), C * 0.7)
            for q in range(2, 16, 4):
                add(buf, at(q), H * 0.6, 0.3)
        if b in (7, 15):
            add(buf, at(8), slide_whistle(74, 93, step * 7), 0.3)
    buf = reverb(buf, 1.4, 0.2, 3)
    buf = wrap_tail(buf, n)
    # dois tropeços de sinal no meio do tema
    stutter(buf, int((5 * 16 + 14) * step * SR), int(step * SR / 2), 4, rng)
    stutter(buf, int((13 * 16 + 12) * step * SR), int(step * SR / 2), 8, rng)
    os.makedirs(os.path.join(MOD, 'music'), exist_ok=True)
    save_ogg(os.path.join(MOD, 'music', 'freakyMenu.ogg'), limiter(buf, 1.2), 0.7)
    print('menu ok', bpm)


def render_pausa():
    """Loop do pause e dos diálogos: sinos da Lumi + coral baixinho + zumbido."""
    bpm, root, scale = 84, 62, 'major'
    step = 60 / bpm / 4
    bars = 8
    n = int(bars * 16 * step * SR)
    rng = np.random.default_rng(8)
    buf = np.zeros((n + SR * 4, 2))
    prog = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]]
    for b in range(bars):
        cm = [deg_to_midi(root, scale, d) for d in prog[b % 4]]
        t0 = int(b * 16 * step * SR)
        add(buf, t0, choir(cm, 16 * step) * 0.5, 0)
        for i, q in enumerate((0, 6, 8, 12)):
            add(buf, t0 + int(q * step * SR), bell([cm[0], cm[2], cm[1], cm[2]][i] + 24, step * 4, 0.6),
                -0.3 + 0.2 * i)
        add(buf, t0, bouncy_bass(cm[0] - 24, step * 8) * 0.6)
    buf = reverb(buf, 2.6, 0.45, 4)
    buf = wrap_tail(buf, n)
    hum = np.sin(2 * np.pi * 60 * np.arange(n) / SR) * 0.01
    buf += hum[:, None]
    save_ogg(os.path.join(MOD, 'music', 'luz-pausa.ogg'), limiter(buf, 1.1), 0.55)
    print('pausa ok')


def render_morte():
    """Três áudios da tela de morte:
    sounds/escuridao-passa.ogg  - toca no firstDeath (a onda preta atravessa os dois)
    music/escuridao-loop.ogg    - loop enquanto os dois estão corrompidos
    music/luz-volta.ogg         - ao recomeçar: clique da lanterna e a luz voltando"""
    rng = np.random.default_rng(66)
    # --- a Escuridão passando (2.6 s): pancada, onda de ruído da esquerda p/ direita, chiados
    dur = 2.8
    n = int(dur * SR)
    buf = np.zeros((n, 2))
    hit = kick(True) * 1.2
    add(buf, 0, hit, 0)
    add(buf, 0, static_burst(0.35, rng, 1.6), 0)
    wv = dark_whoosh(1.4, rng)
    seg = int(1.4 * SR)
    pan = np.linspace(-1, 1, seg)
    a0 = int(0.25 * SR)
    buf[a0:a0 + seg, 0] += wv * np.cos((pan + 1) * np.pi / 4) * 1.4
    buf[a0:a0 + seg, 1] += wv * np.sin((pan + 1) * np.pi / 4) * 1.4
    for i, tt in enumerate((0.5, 0.75, 0.95, 1.2, 1.35)):
        add(buf, int(tt * SR), glitch_chirp(rng, 0.1 + 0.03 * i) * 1.2, -0.8 + 0.4 * i)
    add(buf, int(0.6 * SR), sub_drop(1.6) * 1.1, 0)
    add(buf, int(1.0 * SR), ep.drone(1.8, 38, rng, 0.8) * 0.6, 0)
    gl = crush(buf[int(1.5 * SR):int(1.62 * SR)].copy(), 4, 6)
    for r in range(5):
        a = int(1.62 * SR) + r * len(gl)
        if a + len(gl) < n:
            buf[a:a + len(gl)] += gl * 0.7 ** r
    buf = reverb(buf, 1.5, 0.3, 2)
    buf *= np.minimum(1, (n - np.arange(n)) / (0.3 * SR))[:, None]
    os.makedirs(os.path.join(MOD, 'sounds'), exist_ok=True)
    save_ogg(os.path.join(MOD, 'sounds', 'escuridao-passa.ogg'), limiter(buf, 1.3), 0.85)

    # --- loop corrompido (8 compassos a 100 BPM): drone, coração lento, caixinha do tema derretida
    bpm, root, scale = 100, 50, 'minor'
    step = 60 / bpm / 4
    bars = 8
    n = int(bars * 16 * step * SR)
    buf = np.zeros((n + SR * 3, 2))
    mel = [4, 2, 4, 5, 4, 2, 0, -1, 0, 2, 4, 2, 0, -1, -3, -1]
    for b in range(bars):
        t0 = int(b * 16 * step * SR)
        cm = [deg_to_midi(root, scale, d) for d in ([0, 2, 4], [5, 7, 9])[b % 2]]
        add(buf, t0, ep.drone(16 * step, cm[0], rng, 0.5) * 0.45, 0)
        add(buf, t0, ep.heartbeat() * 0.7, 0)
        add(buf, t0 + int(6 * step * SR), ep.heartbeat() * 0.5, 0)
        for i in range(2):
            d = mel[(b * 2 + i) % len(mel)]
            v = music_box(deg_to_midi(root, scale, d) + 24, step * 7)
            v = crush(v, 5, 3) * 0.8
            add(buf, t0 + int(i * 8 * step * SR), v, -0.3 + 0.6 * i)
        if b % 2 == 1:
            add(buf, t0 + int(12 * step * SR), glitch_chirp(rng, 0.15) * 0.5, rng.uniform(-0.7, 0.7))
    buf = reverb(buf, 3.0, 0.45, 5)
    buf = wrap_tail(buf, n)
    buf = ep.apply_wow(buf, ep.wow_curve(n, 14, 6, rng))
    os.makedirs(os.path.join(MOD, 'music'), exist_ok=True)
    save_ogg(os.path.join(MOD, 'music', 'escuridao-loop.ogg'), limiter(buf, 1.2), 0.6)

    # --- a luz volta (3.2 s): clique, brilho subindo, acorde maior com sinos
    dur = 3.4
    n = int(dur * SR)
    buf = np.zeros((n, 2))
    clk = np.zeros(int(0.03 * SR))
    clk[:int(0.004 * SR)] = 1
    clk = signal.sosfilt(sos_bp(1500, 6000), clk) * 3
    add(buf, 0, clk, 0.2)
    add(buf, int(0.05 * SR), dark_whoosh(0.7, rng, up=True) * 0.8, 0)
    root = 62
    maj = [root, root + 4, root + 7, root + 12]
    add(buf, int(0.25 * SR), choir([m + 12 for m in maj[:3]], 2.2), 0)
    for i, m in enumerate(maj + [root + 16, root + 19]):
        add(buf, int((0.25 + i * 0.09) * SR), bell(m + 24, 1.5, 0.9), -0.6 + 0.24 * i)
    add(buf, int(0.25 * SR), sum_notes([toy_piano(m + 12, 1.0, 0.7) for m in maj]), 0)
    buf = reverb(buf, 2.4, 0.4, 6)
    buf *= np.minimum(1, (n - np.arange(n)) / (0.5 * SR))[:, None]
    save_ogg(os.path.join(MOD, 'music', 'luz-volta.ogg'), limiter(buf, 1.15), 0.8)
    print('morte ok')


def render_sfx():
    rng = np.random.default_rng(3)
    d = os.path.join(MOD, 'sounds')
    os.makedirs(d, exist_ok=True)
    # blips de diálogo
    for name, sig in (('pompom-blip', pompom_voice(79, 0.05, ('b', 'o'), rng)[:int(0.08 * SR)]),
                      ('pompom-blip-glitch', pompom_voice(74, 0.06, ('p', 'a'), rng, 1.0)[:int(0.09 * SR)]),
                      ('lumi-blip', lumi_voice(81, 0.05, rng)[:int(0.08 * SR)]),
                      ('bf-blip', bf_voice(64, 0.05, rng)[:int(0.08 * SR)])):
        save_ogg(os.path.join(d, name + '.ogg'), np.stack([sig, sig], 1), 0.5)
    # lanterna (evento Lanterna e nota)
    clk = np.zeros(int(0.5 * SR))
    clk[:int(0.004 * SR)] = 1
    clk = signal.sosfilt(sos_bp(1500, 6000), clk) * 3
    clk[int(0.02 * SR):] += bell(96, 0.3, 0.5)[:len(clk) - int(0.02 * SR)]
    save_ogg(os.path.join(d, 'lanterna.ogg'), np.stack([clk, clk], 1), 0.6)
    # nota corrompida: chiado curto
    s = glitch_chirp(rng, 0.2) + static_burst(0.2, rng, 1.0)[:int(0.2 * SR)]
    save_ogg(os.path.join(d, 'corrompido.ogg'), np.stack([s, np.roll(s, 40)], 1), 0.6)
    print('sfx ok')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    jobs = {'menu': render_menu, 'pausa': render_pausa, 'morte': render_morte, 'sfx': render_sfx}
    if what in SONGS:
        render_song(what)
    elif what in jobs:
        jobs[what]()
    else:
        for k in SONGS:
            render_song(k)
        for f in jobs.values():
            f()
