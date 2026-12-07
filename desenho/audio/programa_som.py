# Som do "O Programa" (60 s): o Davi ouve a plateia do céu (risada, "óóóh", aplausos), a van preta, o céu de pano
# (PÁ, apertão, rasgo), o estúdio (zumbido das telas, cadeira, microfone, votos) e o final famoso.
# Trilha original + efeitos sintetizados + voz do ElevenLabs (já encaixada, tempos = scene.ts, sem mapa de tempo).
# Uso: python programa_som.py ../voz/programa/voice_el.wav ../voz/programa/words.json ../out/programa/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, snare, cymbal
from sfx_gen import whoosh, bird_chirps, breeze, clink, stroll_step, vox, vowel_track, _track, hurrah, applause, babble

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(47)

# ------------------------------------------------------------------ tempos (= scene.ts)
T = dict(davi=2.25, faz=2.6, vozes=3.85, ceu=4.38, so=4.64, cai=7.02, ri=7.85, acerta=9.24, ooh=10.78,
         semana=11.72, van=13.59, passada=14.41, cida=16.01, dia=17.15, parou=17.89, casa=18.45, vez=19.93, mae=20.24,
         correu=21.59, fim=22.38, bateu=23.73, cara=24.22, pano=26.18, rasgou=27.47,
         la=28.15, telas=30.05, prefeito=31.32, programa=33.16, tv=33.79, publico=35.81, votava=36.38, saia=37.32,
         tentou=38.23, segurar=38.52, pegou=40.17, microfone=40.68, contou=41.52, maldades=42.36,
         votos=44.22, prefeito2=45.02, entrou=46.17, van2=46.74, mae2=48.31, voltou=48.52, nada=49.77,
         agora=50.32, vozes2=51.87, sorri=52.85, famoso=53.9, comenta=54.49)
TOMBO, TOMBO2, BONK, CESTA = 6.95, 50.75, 24.05, 10.15
GANCHO = 1.6

# ------------------------------------------------------------------ voz
v, sr = read_wav(VOICE)
v = v[0]
if sr != SR:
    from math import gcd
    g_ = gcd(SR, sr); v = signal.resample_poly(v, SR // g_, sr // g_)
voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
words = json.load(open(WORDS))

# ------------------------------------------------------------------ música
mus = np.zeros((2, N))
BPM = 112.0
beat = 60 / BPM
Cc, Am, F, G, Dm, E7, Em, Bb, Ab = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59], [52, 55, 59], [58, 62, 65], [56, 60, 63]
MEL = [(0, 72, 0.5), (0.5, 74, 0.5), (1, 76, 1), (2, 79, 0.5), (2.5, 76, 0.5), (3, 74, 1), (4, 72, 0.5), (4.5, 69, 0.5), (5, 72, 1), (6, 67, 1.5)]

def groove(t0, t1, prog, vel=0.7, mel=True, horns=False, drums=True, tri=False, inst=glock, bpm=BPM):
    bt = 60 / bpm
    k, t = 0, t0
    while t < t1 - 0.05:
        ch = prog[k % len(prog)]
        for b in range(4):
            tb = t + b * bt
            if tb >= t1: break
            if b in (0, 2):
                place(mus, pan(pluck(m2f(ch[0] - 24 + (7 if b == 2 else 0)), 0.9 * vel, R, dur=0.5, bright=0.35), -0.1), tb, 0.9)
            else:
                for i, n in enumerate(ch):
                    place(mus, pan(pluck(m2f(n), 0.42 * vel, R, dur=0.28, bright=0.6), 0.25), tb + i * 0.006, 0.55)
                if drums: place(mus, pan(brush(0.35 * vel, R), 0.1), tb, 0.6)
            if drums and b in (0, 2): place(mus, pan(brush(0.22 * vel, R, dur=0.2), -0.2), tb, 0.4)
        if horns and k % 2 == 0:
            for i, n in enumerate(ch):
                place(mus, pan(brass(m2f(n), bt * 1.6, 0.45 * vel, R, kind="horn"), -0.3 + 0.3 * i), t + 2 * bt, 0.35)
        if tri: place(mus, pan(triangle(0.35 * vel, R, dur=1.2), 0.5), t, 0.5)
        k += 1; t += 4 * bt
    if mel:
        t, rep = t0, 0
        while t < t1 - 0.05:
            for (b, m, L) in MEL:
                tb = t + b * bt
                if tb >= t1 - 0.05: break
                place(mus, pan(inst(m2f(m + (2 if rep % 2 and b >= 4 else 0)), 0.55 * vel, R, dur=1.2), 0.2), tb, 0.55)
            t += 8 * bt; rep += 1

def sparkle(t0, notes=(84, 88, 91, 96), g=0.6, step=0.05, inst=glock, dur=1.6):
    for i, n in enumerate(notes):
        place(mus, pan(inst(m2f(n), 0.6, R, dur=dur), 0.3 - 0.2 * i), t0 + i * step, g)

def tuba(t0, n, d=0.5, g=0.45, fall=0):
    place(mus, pan(brass(m2f(n), d, 0.55, R, kind="tuba", fall=fall), 0), t0, g)

def silence(t0, t1, fade=0.12):
    a, b = ns(t0), ns(t1); f = ns(fade)
    mus[:, a:a + f] *= np.linspace(1, 0, f)[None, :]
    mus[:, a + f:b] = 0

# A: a praça (1.6 - 11.1): groove de abertura de programa de auditório, leve
groove(0.0, 11.1, [Cc, Am, Dm, G], vel=0.6, mel=True)
sparkle(T["vozes"] - 0.05, (84, 91, 96), 0.35, 0.07, vibes, 1.2)     # as vozes do céu: brilho
tuba(TOMBO + 0.2, 43, 0.7, 0.5, fall=-30)                            # o tombo: tuba caindo
sparkle(CESTA, (79, 84, 88, 91), 0.5, 0.05, glock, 1.2)              # a cesta
# B: a van preta, a Dona Cida (11.1 - 17.0): menor, misterioso, devagar
groove(11.1, 17.0, [Am, F, Dm, E7], vel=0.45, mel=False, drums=False)
for i, n in enumerate([57, 60, 64, 63, 62, 60, 59, 56]):
    place(mus, pan(vibes(m2f(n), 0.45, R, dur=1.4), 0.3 * np.sin(i)), 11.2 + i * 0.7, 0.4)
# C: a van na casa, a vez da mãe (17.0 - 21.0): parado, triste
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 4.2, 0.25, R, att=0.6, rel=0.5, warm=800), 17.0, 0.5)
for i, n in enumerate([69, 67, 65, 64]):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.4), 0.2), T["vez"] - 0.3 + i * 0.35, 0.45)
tuba(T["mae"] + 0.05, 40, 1.0, 0.5)
# D: a corrida (21.0 - 24.05): pizzicato subindo rápido, tímpano; corta seco no PÁ
for i in range(int((BONK - 21.0) / (beat / 4))):
    tb = 21.0 + i * beat / 4
    place(mus, pan(pluck(m2f(57 + (i % 12)), 0.55, R, dur=0.15, bright=0.7), 0.3 if i % 2 else -0.3), tb, 0.42)
    if i % 2 == 0: place(mus, pan(timpani(m2f(33 + (i // 8)), 0.5, R, dur=0.3), 0), tb, 0.45)
silence(BONK - 0.02, BONK + 0.4, 0.03)
# E: o céu de pano (24.05 - 27.9): mistério, notas soltas; o rasgo com acorde subindo
place(mus, pad([m2f(n) for n in (50, 57, 62, 65)], 3.0, 0.22, R, att=0.4, rel=0.4, warm=900), 24.4, 0.4)
for i, n in enumerate([74, 77, 81, 77, 74]):
    place(mus, pan(vibes(m2f(n), 0.4, R, dur=1.2), 0.4 * np.sin(i * 1.3)), 24.9 + i * 0.45, 0.35)
place(mus, pad([m2f(n) for n in (53, 60, 65, 69, 72)], 1.6, 0.3, R, att=0.5, rel=0.4, warm=2000), 26.6, 0.45)
# F: o estúdio (27.9 - 37.5): a revelação (acorde grande), depois o tema do programa, grave e esquisito
place(mus, pan(cymbal(0.5, R, dur=2.2), 0.1), 27.92, 0.35)
place(mus, pad([m2f(n) for n in (44, 51, 56, 60, 63)], 2.4, 0.35, R, att=0.05, rel=1.0, warm=1400), 27.92, 0.6)
for i, n in enumerate([56, 60, 63, 68]): place(mus, pan(brass(m2f(n), 1.6, 0.5, R, kind="horn"), -0.3 + 0.2 * i), 27.95 + i * 0.04, 0.35)
tuba(T["prefeito"] - 0.05, 41, 0.45, 0.5); tuba(T["prefeito"] + 0.35, 40, 0.7, 0.45, fall=-20)   # o prefeito
groove(32.0, 37.5, [Am, Dm, E7, Am], vel=0.5, mel=False, drums=True)
sparkle(T["programa"] - 0.05, (81, 84, 88, 93), 0.45, 0.06, vibes, 1.3)     # "programa de televisão": jingle
for i, n in enumerate([76, 79, 84, 79]): place(mus, pan(glock(m2f(n), 0.5, R, dur=0.6), 0.2), T["tv"] + 0.1 + i * 0.13, 0.4)
# G: a perseguição (37.5 - 39.5): pizzicato rápido
for i in range(int((39.45 - 37.55) / (beat / 4))):
    tb = 37.55 + i * beat / 4
    place(mus, pan(pluck(m2f([64, 63, 62, 61][i % 4] + (i // 8) * 2), 0.55, R, dur=0.12, bright=0.7), 0.3 if i % 2 else -0.3), tb, 0.42)
# H: o microfone e as maldades (39.5 - 45.7): crescendo, metais; os votos viram (fanfarra)
groove(39.45, 43.7, [Dm, Bb, F, Cc], vel=0.6, mel=False, drums=True, horns=True)
for k_, tb in enumerate((T["contou"], T["contou"] + 0.75, T["contou"] + 1.5)):
    place(mus, pan(timpani(m2f(38 + 2 * k_), 0.6, R, dur=0.5), 0), tb, 0.5)
for n in (48, 60, 64, 67, 72):
    place(mus, pan(brass(m2f(n), 1.4, 0.6, R, kind="horn"), (n - 60) / 24), T["votos"], 0.45)
place(mus, pan(cymbal(0.5, R, dur=2.0), -0.2), T["votos"], 0.3)
groove(T["votos"] + 0.1, 45.7, [Cc, G, Am, F], vel=0.8, mel=True, horns=True, tri=True)
# I: o prefeito entra na van (45.7 - 48.0): tuba cômica descendo
for i, n in enumerate([48, 46, 45, 43, 41]): tuba(45.8 + i * 0.4, n, 0.38, 0.45)
tuba(47.5, 36, 0.9, 0.5, fall=-25)
# J: a mãe volta, o abraço (48.0 - 50.2): caixinha de música, carinho
groove(48.0, 50.2, [F, Cc, Dm, G], vel=0.45, mel=False, drums=False)
for i, n in enumerate([72, 76, 79, 77, 76, 74, 72]):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.2), 0.25 * np.sin(i)), 48.4 + i * 0.3, 0.5)
# K: famoso (50.2 - 60): o tema da abertura de volta, maior e mais cheio; fecha num acorde
tuba(TOMBO2 + 0.2, 43, 0.7, 0.45, fall=-30)
groove(51.3, 58.4, [Cc, Am, F, G], vel=0.8, mel=True, horns=True, tri=True)
fin = 58.4
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 1.5, 0.4, R, att=0.05, rel=0.9), fin, 0.7)
sparkle(fin, (84, 88, 91, 96, 100), 0.5, 0.08, glock, 1.4)
place(mus, pan(timpani(m2f(36), 0.7, R, dur=1.4), 0), fin, 0.6)
for i, n in enumerate((72, 76, 79, 84, 88)): place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), T["comenta"] + i * 0.06, 0.5)
# gancho: acorde de suspense + o zumbido do estúdio
place(mus, pad([m2f(n) for n in (44, 51, 56, 63)], 1.8, 0.3, R, att=0.05, rel=0.5, warm=1400), 0.0, 0.5)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
sky = np.zeros((2, N))       # a plateia do céu (com eco grande, vem "de cima")
def bed(x, t0, t1, g, fin=0.4, fout=0.5, buf=None):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = ns(fin), ns(fout)
    e[:a] = np.linspace(0, 1, a); e[-b:] *= np.linspace(1, 0, b)
    place(fx if buf is None else buf, x * e, t0, g)
def steps(t0, t1, rate, g, light=False):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12):
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), 0), t0, g)
def sweep(t0, f0, f1, d, g, p=0.0, shape=0.4):
    n = ns(d); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (tt / d)) / SR) * np.exp(-tt / (d * shape))
    place(fx, pan(x, p), t0, g)
def chimes(t0, n=6, g=0.2, f=2400, step=0.03):
    for i in range(n): place(fx, pan(clink(R, f0=f + 450 * i, dur=0.5, bright=1.4), R.uniform(-0.8, 0.8)), t0 + i * step, g)
def laugh(buf, t0, dur, base, g, scale=1.0, p=0.0, rate=6.5):
    n = ns(dur); t = np.arange(n) / SR
    k = np.floor(t * rate); ph = t * rate - k
    amp = np.clip(np.sin(np.pi * np.clip(ph / 0.65, 0, 1)), 0, 1) ** 1.5 * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.3, 0, 1)
    f0 = base * (1.25 - 0.25 * t / dur) * (1 + 0.08 * np.sin(np.pi * ph))
    forms = vowel_track(n, [(0, "a"), (dur, "A")])
    place(buf, pan(vox(f0, forms, amp, R, scale, tilt=0.95, breath=0.45), p), t0, g)
def plateia_ri(t0, dur, g=1.0):
    """a risada da plateia (só o Davi ouve): umas 14 pessoas, adultos, com eco"""
    for i in range(14):
        laugh(sky, t0 + R.uniform(0, 0.25), dur * R.uniform(0.75, 1.0), R.uniform(105, 230), 0.12 * g, R.uniform(0.95, 1.2), R.uniform(-0.9, 0.9), R.uniform(5.0, 7.5))
def plateia_oh(t0, dur=1.0, g=1.0):
    """o "óóóh" da plateia: vozes em "o", subindo e descendo"""
    n = ns(dur); t = np.arange(n) / SR
    for i in range(16):
        b = R.uniform(110, 260); d0 = R.uniform(0, 0.12)
        f0 = b * _track(n, [(0, 0.95), (0.25 * dur, 1.18), (dur, 0.92)], t)
        amp = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.35, 0, 1)
        place(sky, pan(vox(f0, vowel_track(n, [(0, "o"), (dur, "u")]), amp, R, R.uniform(0.95, 1.2), breath=0.35), R.uniform(-0.9, 0.9)), t0 + d0, 0.09 * g)
def plateia_palmas(t0, t1, g=0.4, vivas=6):
    bed(applause(t1 - t0 + 0.5, R, people=40), t0, t1, g, fin=0.15, fout=0.6, buf=sky)
    for i in range(vivas): place(sky, pan(hurrah(R, R.uniform(140, 260), R.uniform(0.95, 1.2)), R.uniform(-0.8, 0.8)), t0 + 0.1 + R.uniform(0, 0.8), 0.14)
def engine(dur, f0=46.0, f1=52.0, rough=0.4):
    n = ns(dur); t = np.arange(n) / SR
    f = f0 + (f1 - f0) * t / dur
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * 0.6 + np.sin(2 * ph) * 0.35 + np.sin(3 * ph + 0.3) * 0.2 + np.sign(np.sin(ph)) * 0.08
    x = x * (1 + rough * np.sin(4 * ph))
    x = x + lp(colored(n, R, 0.6), 300) * 0.5
    return lp(x, 900)
def porta_van(t0, abre=True, g=0.4):
    """porta de correr: trilho rolando + "clunc" no fim"""
    d = 0.5; n = ns(d); t = np.arange(n) / SR
    roll = bp(colored(n, R, 0.2), 300, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t) ** 2) * np.hanning(n)
    place(fx, pan(roll, -0.3), t0, g * 0.5)
    place(fx, pan(lp(colored(ns(0.15), R, 0.4), 900 if abre else 600) * np.exp(-np.arange(ns(0.15)) / SR / 0.03), -0.3), t0 + d - 0.05, g)
    place(fx, pan(clink(R, f0=1200, dur=0.15, bright=0.5), -0.3), t0 + d - 0.04, g * 0.4)
def hum(t0, t1, g=0.05):
    d = t1 - t0; n = ns(d); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * 120 * t) * 0.5 + np.sin(2 * np.pi * 240 * t) * 0.25 + np.sign(np.sin(2 * np.pi * 60 * t)) * 0.05) * (1 + 0.1 * np.sin(2 * np.pi * 0.7 * t))
    x = x + hp(colored(n, R, -0.3), 4000) * 0.1
    bed(np.stack([x, x * 0.9]), t0, t1, g, fin=0.3, fout=0.3)
def beep(t0, f=1800, d=0.08, g=0.12, p=0.0):
    n = ns(d); t = np.arange(n) / SR
    place(fx, pan(np.sin(2 * np.pi * f * t) * np.clip(t / 0.004, 0, 1) * np.clip((d - t) / 0.01, 0, 1), p), t0, g)

# --- ambiente da cidade
bed(bird_chirps(12.0, R, density=0.55), 1.6, 11.1, 0.2)
bed(breeze(12.0, R, level=0.55), 1.6, 11.1, 0.26)
bed(babble(10.0, R, 160, 1.0, rate=3.5, active=0.4), 1.6, 11.1, 0.035, fin=0.8)
bed(bird_chirps(12.0, R, density=0.35), 11.1, 22.4, 0.16)
bed(breeze(12.0, R, level=0.5), 11.1, 22.4, 0.24)
bed(breeze(6.0, R, level=0.9, bright=1400), 22.35, 27.9, 0.3)          # o campo, vento aberto
bed(bird_chirps(12.0, R, density=0.4), 45.7, 60.0, 0.18)
bed(breeze(15.0, R, level=0.5), 45.7, 60.0, 0.24)
for t0, p in ((2.0, -0.6), (6.6, 0.6), (51.5, -0.5), (55.8, 0.5)):    # carros passando longe
    place(fx, widen(lp(engine(2.2, 60, 70, 0.2), 600) * np.hanning(ns(2.2)), R), t0, 0.08)

# --- 1: a praça: passos, a pedrinha, as vozes do céu
steps(1.7, T["vozes"] - 0.2, 2.0, 0.1, light=True)
thud(T["faz"] + 0.08, 0.25, 2200, 0.04)
for k_, t0 in enumerate((T["faz"] + 0.25, T["faz"] + 0.5, T["faz"] + 0.7)): place(fx, pan(clink(R, f0=1700 - 200 * k_, dur=0.05, bright=0.3), 0.3), t0, 0.12 - 0.03 * k_)
n = ns(1.2); tt_ = np.arange(n) / SR    # as vozes: murmúrio da plateia lá em cima
place(sky, widen(babble(1.2, R, 150, 1.05, rate=4.0, active=0.8) * np.hanning(n), R), T["vozes"] - 0.1, 0.12)
plateia_oh(T["ceu"] - 0.1, 0.8, 0.5)
# --- 2: o tombo; a plateia ri
steps(5.9, TOMBO - 0.1, 2.0, 0.1, light=True)
thud(TOMBO + 0.25, 0.7, 500, 0.18)
place(fx, widen(whoosh(0.25, R, peak=0.3, f_lo=500, f_hi=2500, tail=0.08), R), TOMBO, 0.2)
chimes(TOMBO + 0.45, 5, 0.06, 3000)
plateia_ri(TOMBO + 0.35, 1.5)
# --- 3: a cesta: a bolinha, "tunc" na lixeira, "óóóh"
place(fx, widen(whoosh(0.35, R, peak=0.25, f_lo=900, f_hi=4000, tail=0.1), R), T["acerta"], 0.18)
place(fx, pan(lp(colored(ns(0.12), R, 0.2), 1500) * np.exp(-np.arange(ns(0.12)) / SR / 0.025), 0.4), CESTA, 0.45)
place(fx, pan(clink(R, f0=520, dur=0.3, bright=0.3), 0.4), CESTA + 0.01, 0.2)
plateia_oh(CESTA + 0.1, 1.1, 1.2)
# --- 4: a van preta descendo a rua, a Dona Cida entra
n = ns(3.4); eng = engine(3.4, 52, 44) * np.interp(np.arange(n) / SR, [0, 0.4, 2.6, 3.4], [0.2, 0.8, 0.6, 0.15])
place(fx, widen(eng, R), 11.1, 0.4)
n = ns(0.45); tt_ = np.arange(n) / SR
place(fx, pan(np.sin(2 * np.pi * (2400 - 600 * tt_) * tt_) * np.hanning(n) * 0.4 + bp(R.standard_normal(n), 2000, 6000) * np.hanning(n) * 0.2, 0.2), 13.9, 0.08)   # freio
porta_van(14.4, True)
steps(14.55, 16.1, 2.2, 0.14)
thud(16.15, 0.25, 900, 0.06)                     # o degrau
porta_van(16.55, False, 0.5)
place(sky, widen(babble(1.0, R, 160, 1.05, rate=4.5, active=0.9) * np.hanning(ns(1.0)), R), 16.2, 0.12)   # a plateia comenta
# --- 5: a van chega na casa do Davi
n = ns(1.2); place(fx, widen(engine(1.2, 50, 40) * np.linspace(0.8, 0.2, n), R), 17.0, 0.4)
n = ns(0.5); tt_ = np.arange(n) / SR
place(fx, pan(np.sin(2 * np.pi * (2600 - 700 * tt_) * tt_) * np.hanning(n) * 0.4 + bp(R.standard_normal(n), 2000, 6000) * np.hanning(n) * 0.25, 0.0), T["parou"] - 0.3, 0.1)
porta_van(18.6, True)
place(sky, widen(babble(1.0, R, 160, 1.05, rate=4.0, active=0.9) * np.hanning(ns(1.0)), R), T["vez"], 0.1)
plateia_oh(T["mae"] + 0.2, 0.9, 0.7)
# --- 6: a corrida até o fim da cidade; PÁ no céu de pano
steps(21.05, BONK - 0.05, 5.2, 0.24)
n = ns(0.6); tt_ = np.arange(n) / SR
boing = np.sin(2 * np.pi * (140 + 60 * np.exp(-tt_ / 0.08)) * tt_) * np.exp(-tt_ / 0.25) * (1 + 0.5 * np.sin(2 * np.pi * 9 * tt_))
place(fx, pan(boing, 0), BONK, 0.5)                                              # o pano: "bóóóin"
thud(BONK, 0.8, 700, 0.12)
place(fx, widen(bp(colored(ns(0.4), R, 0.3), 200, 1500) * np.exp(-np.arange(ns(0.4)) / SR / 0.1), R), BONK + 0.02, 0.25)   # o pano chacoalhando
thud(BONK + 0.32, 0.45, 500, 0.15)                                               # bunda no chão
chimes(BONK + 0.45, 6, 0.07, 3000)
# --- 7: o pano: apertar, beliscar; o rasgo
place(fx, pan(bp(colored(ns(0.5), R, 0.2), 1500, 6000) * np.hanning(ns(0.5)), 0), 25.5, 0.12)
place(fx, pan(bp(colored(ns(0.4), R, 0.2), 1500, 6000) * np.hanning(ns(0.4)), 0), 26.3, 0.12)
n = ns(0.75); tt_ = np.arange(n) / SR
crack = np.zeros(n); idx = R.integers(0, n, 140); crack[idx] = R.uniform(-1, 1, 140)
rip = (bp(colored(n, R, 0.1), 600, 7000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 17 * tt_))) + lp(crack, 5000) * 3) * np.interp(tt_, [0, 0.1, 0.6, 0.75], [0, 1, 0.9, 0])
place(fx, widen(rip, R), 27.12, 0.4)                                             # RAAASC
# --- 8: o estúdio: zumbido das telas, bipes, a cadeira girando
hum(27.6, 45.75, 0.035)
for k_, t0 in enumerate(np.arange(28.3, 45.6, 0.85)): beep(t0 + R.uniform(0, 0.2), R.choice([1500, 1800, 2200]), 0.06, 0.04, R.uniform(-0.6, 0.6))
n = ns(0.5); tt_ = np.arange(n) / SR
place(fx, pan(np.sin(2 * np.pi * (900 + 300 * np.sin(2 * np.pi * 3 * tt_)) * tt_) * np.hanning(n) * 0.3 + bp(colored(n, R, 0.2), 800, 3000) * np.hanning(n) * 0.3, -0.2), T["prefeito"] - 0.5, 0.12)   # a cadeira girando
steps(28.25, 31.4, 2.6, 0.1, light=True); steps(31.95, 33.2, 2.6, 0.1, light=True)
for k_ in range(4): beep(T["votava"] + k_ * 0.18, 1200 + 300 * k_, 0.07, 0.08)     # a votação
# --- 9: o prefeito tenta agarrar; o Davi escapa
place(fx, widen(whoosh(0.35, R, peak=0.3, f_lo=400, f_hi=2500, tail=0.1), R), T["tentou"] - 0.05, 0.3)
steps(38.15, 39.3, 5.0, 0.2)
thud(38.85, 0.4, 600, 0.12)
n = ns(0.55); tt_ = np.arange(n) / SR    # o prefeito: "UÔÔ!"
place(fx, pan(vox(110 * (1.2 - 0.3 * tt_ / 0.55), vowel_track(n, [(0, "U"), (0.55, "o")]), np.clip(tt_ / 0.05, 0, 1) * np.clip((0.55 - tt_) / 0.15, 0, 1), R, 0.95, breath=0.4), 0.2), T["tentou"] + 0.05, 0.25)
# --- 10: o microfone: toc-toc, microfonia curtinha; a plateia reagindo às maldades
for k_ in range(2): thud(T["pegou"] + 0.25 + k_ * 0.15, 0.3, 300, 0.05)
n = ns(0.5); tt_ = np.arange(n) / SR
place(fx, pan(np.sin(2 * np.pi * 2900 * tt_) * np.interp(tt_, [0, 0.25, 0.5], [0, 1, 0]) * 0.5, 0), T["microfone"] + 0.1, 0.06)
for k_, t0 in enumerate((T["contou"] + 0.2, T["contou"] + 0.95, T["contou"] + 1.7)):
    place(sky, widen(babble(0.7, R, 160, 1.05, rate=5.0, active=0.95) * np.hanning(ns(0.7)), R), t0, 0.13)
    plateia_oh(t0 + 0.1, 0.6, 0.45)
# --- 11: os votos viram: bipes subindo, a plateia vibra
for k_ in range(10): beep(T["votos"] + k_ * 0.09, 900 + 140 * k_, 0.06, 0.1, 0.2)
plateia_palmas(T["votos"] + 0.2, 45.7, 0.35, 5)
# --- 12: o prefeito entra na van; a van vai embora; a mãe volta
steps(45.6, 46.9, 1.8, 0.14)
thud(46.95, 0.25, 900, 0.06)
porta_van(47.45, False, 0.5)
place(sky, widen(babble(1.0, R, 160, 1.05, rate=4.5, active=0.9) * np.hanning(ns(1.0)), R), 47.7, 0.1)
n = ns(2.6); place(fx, widen(engine(2.6, 42, 58) * np.interp(np.arange(n) / SR, [0, 0.3, 2.6], [0.3, 0.8, 0.1]), R), 48.05, 0.4)
steps(48.75, 49.5, 5.0, 0.18)
place(fx, widen(whoosh(0.3, R, peak=0.3, f_lo=300, f_hi=1500, tail=0.1), R), 49.5, 0.15)   # o abraço
plateia_oh(49.6, 1.0, 0.8)   # "óóóun" (carinho)
# --- 13: famoso: ele cai de novo, a plateia ri (e ele ri junto), aplausos no final
steps(49.8 + 0.5, TOMBO2 - 0.1, 2.0, 0.1, light=True)
thud(TOMBO2 + 0.25, 0.6, 500, 0.18)
plateia_ri(TOMBO2 + 0.35, 1.6, 1.1)
plateia_palmas(T["famoso"] - 0.4, 59.4, 0.45, 8)
# --- gancho (0 - 1,6): o zumbido do estúdio e um "óóóh" de surpresa da plateia
hum(0.0, 1.7, 0.035)
plateia_oh(0.15, 1.0, 0.6)
place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.25)

# a plateia do céu: eco de auditório grande e um pouco "de cima" (sem grave)
ir = make_ir(1.8, 5)
sky = hp(sky, 180)
fx += convolve_st(sky, ir)[:, :N] * 0.5 + sky * 0.8

# ------------------------------------------------------------------ reverb leve na música
ir = make_ir(1.2, 3)
mus = convolve_st(mus, ir)[:, :N] * 0.35 + mus * 0.75

# ------------------------------------------------------------------ mix (voz intocada; trilha +3 dB; efeitos -6 dB)
def spans(words, merge=0.3):
    out = []
    for w in words:
        if out and w["s"] - out[-1][1] < merge: out[-1][1] = w["e"]
        else: out.append([w["s"], w["e"]])
    return out
duck = np.ones(N)
for a, b in spans(words):
    i0, i1 = ns(max(0, a - 0.08)), ns(b + 0.12)
    duck[i0:i1] = np.minimum(duck[i0:i1], dbg(-3.0))
duck = signal.filtfilt(*signal.butter(1, 4 / (SR / 2)), duck)
Vv = st(voice) * dbg(-15.0 - integrated(st(voice)))
M = mus * dbg(-23.5 - integrated(mus)) * duck
X = fx * dbg(-27.5 - integrated(fx))
mix = Vv + M + X
lim = min(1.0, dbg(-1.2) / np.max(np.abs(mix)))
mix *= lim; Vv *= lim; M *= lim; X *= lim
fo = ns(0.6); mix[:, -fo:] *= np.linspace(1, 0, fo); M[:, -fo:] *= np.linspace(1, 0, fo); X[:, -fo:] *= np.linspace(1, 0, fo)
os.makedirs(OUT, exist_ok=True)
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), Vv); write_wav(os.path.join(OUT, "stem_music.wav"), M); write_wav(os.path.join(OUT, "stem_sfx.wav"), X)
with open(os.path.join(OUT, "cues.md"), "w") as f:
    f.write("# O Programa — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("A plateia do céu (só o Davi ouve): murmúrio 3,8 s; risada 7,3 s e 51,1 s; óóóh 4,3 / 10,3 / 20,4 / 42 s; aplausos 44,4 s e 53,5 s.\n")
print(open(os.path.join(OUT, "cues.md")).read())
