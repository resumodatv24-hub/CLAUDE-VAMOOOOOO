# Som do "O Meia-Noite" (60 s). Trilha original + efeitos sintetizados + voz do ElevenLabs.
# Uso: python meianoite_som.py ../voz/meianoite/voice_el.wav ../voz/meianoite/words.json ../out/meianoite/
# Os tempos abaixo estão no tempo da coreografia (= T de scene.ts); G() passa pro tempo real da voz (warp.json).
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, snare, cymbal, whistle
from sfx_gen import whoosh, crickets, breeze, bird_chirps, clink, creak, stroll_step, push_thump, hurrah

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(31)

W = json.load(open(os.path.join(os.path.dirname(os.path.abspath(WORDS)), "warp.json")))
def G(t): return float(np.interp(t, W["guia"], W["voz"]))     # coreografia -> voz

# ------------------------------------------------------------------ tempos (coreografia, = scene.ts)
T = dict(halloween=1.66, nevoeiro=2.34, sai=3.9, mn1=4.19, alto=5.07, sorriso=7.4, encosta=9.21, conta=10.76, cem=11.3,
         procurar=11.78, cada=13.13, velho=15.24, assobiando=16.74, esse=18.28, pijama=19.25, prepara=21.14, garagem=22.75,
         nota=24.36, davi=25.94, padaria=26.88, achou=28.32, apagou=29.17, acordou=30.35, cinza=31.85, parado=32.59,
         senhor=34.16, chapeu=34.9, sino=37.74, toca=38.04, volta=38.72, quando=39.7, nevoeiro2=41.31, sorriu=42.77,
         atravessou=44.41, saiu=45.15, roupa=46.82, entendeu=48.24, velho2=48.83, assobio=50.58, senhora=51.61,
         nao=53.49, foi=54.78, irma=55.75, pegou=56.53, final=56.55)
SH = dict(memo0=12.95, pij=18.15, dia=20.0, corre=25.7, cinza0=29.2, fog=39.6, mnd=45.15, memo1=48.75, memo2=50.5, para=52.85, poco=54.75)
COMENTA = 58.35   # tempo real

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
Dm, Bb, Gm, A7, F, Ddim = [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52], [41, 45, 48], [50, 53, 56]
# a cantiga do Meia-Noite: caixinha de música em ré menor, valsa lenta (3/4)
TUNE = [(0, 74, 1), (1, 77, 1), (2, 76, 1), (3, 74, 1.5), (4.5, 73, 0.5), (5, 74, 1),
        (6, 69, 1), (7, 70, 1), (8, 69, 1), (9, 65, 2), (11, 64, 1),
        (12, 74, 1), (13, 77, 1), (14, 81, 1), (15, 79, 1.5), (16.5, 77, 0.5), (17, 76, 1), (18, 74, 3)]

def tune(t0, t1, bpm=84, g=0.5, inst=musicbox, detune=0.0, p=0.25, vel=0.5):
    bt = 60 / bpm
    t = t0
    while t < t1 - 0.1:
        for (b, m, L) in TUNE:
            tb = t + b * bt
            if tb >= t1 - 0.1: return
            f = m2f(m) * (1 + detune * R.uniform(-1, 1))
            place(mus, pan(inst(f, vel, R, dur=max(1.2, L * bt * 1.4)), p * np.sin(b)), tb, g)
        t += 21 * bt

def waltz_bass(t0, t1, prog, bpm=84, g=0.45, vel=0.5):
    bt = 60 / bpm
    k, t = 0, t0
    while t < t1 - 0.1:
        ch = prog[k % len(prog)]
        place(mus, pan(pluck(m2f(ch[0] - 12), 0.8 * vel, R, dur=0.7, bright=0.25), -0.15), t, g)
        for b in (1, 2):
            if t + b * bt < t1:
                for i, n in enumerate(ch):
                    place(mus, pan(pluck(m2f(n), 0.35 * vel, R, dur=0.25, bright=0.4), 0.2), t + b * bt + i * 0.008, g * 0.7)
        k += 1; t += 3 * bt

def drone(t0, t1, notes, g, warm=400, att=1.0, rel=1.0, trem=None):
    tf = (lambda t: 0.75 + 0.25 * np.sin(2 * np.pi * trem * t)) if trem else None
    place(mus, pad([m2f(n) for n in notes], t1 - t0, 0.3, R, att=att, rel=rel, warm=warm, trem=tf), t0, g)

def sting(t0, notes=(50, 56, 62, 63), g=0.5, dur=1.4):   # acorde dissonante de susto
    for i, n in enumerate(notes):
        place(mus, pan(brass(m2f(n), dur, 0.6, R, kind="horn"), -0.4 + 0.27 * i), t0, g * 0.6)
    place(mus, pan(timpani(m2f(38), 0.8, R, dur=1.8), 0), t0, g)
    place(mus, pan(cymbal(0.4, R, dur=1.8, bright=0.6), 0.2), t0, g * 0.4)

def heart(t0, t1, bpm, g, accel=1.0):
    t, k = t0, 0
    while t < t1:
        place(mus, pan(timpani(m2f(31), 0.7, R, dur=0.35), 0), t, g)
        place(mus, pan(timpani(m2f(31), 0.5, R, dur=0.3), 0), t + 0.16, g * 0.7)
        k += 1; t += 60 / (bpm * (1 + (accel - 1) * (t - t0) / max(0.1, t1 - t0)))

def silence(t0, t1, fade=0.15):
    a, b = ns(t0), ns(t1); f = ns(fade)
    mus[:, a:a + f] *= np.linspace(1, 0, f)[None, :]
    mus[:, a + f:b] = 0

# A: gancho (0 - 1.6): o susto já no primeiro quadro, e o tema começa
sting(0.0, (50, 56, 62, 63), 0.55, 1.6)
# B: o nevoeiro e o Meia-Noite (1.6 - 8.9): drone grave + a cantiga na caixinha
drone(G(1.4), G(SH["memo0"]), (38, 45, 50), 0.5, warm=350, att=1.5, rel=0.6)
tune(G(T["halloween"]), G(T["encosta"]), bpm=84, g=0.55)
place(mus, pan(timpani(m2f(38), 0.6, R, dur=1.6), 0), G(T["mn1"]), 0.5)
for i, n in enumerate((62, 65, 69, 72, 75)): place(mus, pan(vibes(m2f(n), 0.4, R, dur=1.4), 0.3 - 0.15 * i), G(T["sorriso"]) + i * 0.07, 0.4)
# C: contando até cem (8.9 - 12.95): relógio (pizzicato tic-tac) e coração; no "procurar", o susto
for i in range(int((G(T["procurar"]) - G(T["encosta"])) / 0.36)):
    tb = G(T["encosta"]) + i * 0.36
    place(mus, pan(pluck(m2f(74 if i % 2 else 81), 0.45, R, dur=0.12, bright=0.7), 0.35 if i % 2 else -0.35), tb, 0.4)
heart(G(T["encosta"]), G(T["procurar"]) - 0.1, 70, 0.4, 1.5)
sting(G(T["procurar"]) - 0.02, (49, 55, 61, 62), 0.55, 1.2)
# D: os anos passados (12.95 - 18.15): a cantiga desafinada, como disco velho
silence(G(SH["memo0"]) - 0.05, G(SH["memo0"]) + 0.01, 0.05)
drone(G(SH["memo0"]), G(SH["pij"]), (38, 45, 53), 0.35, warm=300, att=0.6, rel=0.4)
tune(G(SH["memo0"]) + 0.05, G(SH["pij"]), bpm=76, g=0.5, detune=0.012, vel=0.45)
# E: de pijama (18.15 - 20): o tema no fagote (pluck grave), meio bobo, meio medonho
for i, n in enumerate((50, 53, 52, 50, 49, 50)): place(mus, pan(pluck(m2f(n), 0.7, R, dur=0.35, bright=0.3), 0), G(SH["pij"]) + 0.1 + i * 0.3, 0.55)
# F: a cidade se prepara (20 - 25.7): dia, pizzicato em ré menor, agitado mas leve
waltz_bass(G(SH["dia"]), G(SH["corre"]), [Dm, Gm, A7, Dm], bpm=132, g=0.4, vel=0.55)
for i, n in enumerate((74, 76, 77, 79, 81, 79, 77, 76)):
    place(mus, pan(glock(m2f(n), 0.4, R, dur=0.6), 0.3 * np.sin(i)), G(T["prepara"]) + i * 0.34, 0.35)
for i, n in enumerate((84, 88, 91, 96)): place(mus, pan(glock(m2f(n), 0.6, R, dur=1.4), 0.3 - 0.2 * i), G(T["nota"]) - 0.02 + i * 0.05, 0.5)   # a estrelinha
# G: a corrida e a padaria (25.7 - 29.17): pizzicato correndo, tambor subindo, susto no "achou", e tudo apaga
for i in range(int((G(T["achou"]) - G(SH["corre"])) / 0.18)):
    tb = G(SH["corre"]) + i * 0.18
    ch = [Dm, Dm, Bb, A7][(i // 8) % 4]
    place(mus, pan(pluck(m2f(ch[i % 3] + 12), 0.5, R, dur=0.14, bright=0.6), 0.3 if i % 2 else -0.3), tb, 0.42)
    if i % 4 == 0: place(mus, pan(timpani(m2f(38), 0.3 + 0.5 * i / 40, R, dur=0.4), 0), tb, 0.45)
sting(G(T["achou"]) - 0.03, (50, 56, 62, 63, 68), 0.7, 0.9)
silence(G(T["apagou"]) - 0.05, G(SH["cinza0"]) + 0.6, 0.05)
# H: o outro lado (29.2 - 39.6): quase nada. Um drone grave e frio, e o tema em notas soltas, muito longe
drone(G(T["acordou"]), G(SH["fog"]), (38, 50, 57), 0.28, warm=250, att=2.0, rel=0.8)
for i, n in enumerate((74, 77, 76, 74, 69, 70, 69, 65)):
    place(mus, pan(musicbox(m2f(n), 0.25, R, dur=2.0), 0.4 * np.sin(i)), G(T["cinza"]) + i * 0.9, 0.3)
# I: o sino (37.74): o tema volta inteiro, mais lento, e o nevoeiro chega (39.6 - 45.15): cluster subindo
drone(G(SH["fog"]), G(T["saiu"]), (38, 44, 50, 51), 0.45, warm=500, att=2.5, rel=0.2, trem=6.0)
for i, n in enumerate((62, 63, 65, 66, 68, 69, 71, 72)):
    place(mus, pan(vibes(m2f(n), 0.3, R, dur=0.8, trem=8.0), 0.3 * np.sin(i)), G(T["sorriu"]) + i * 0.17, 0.4)
heart(G(T["sorriu"]), G(T["saiu"]) - 0.15, 80, 0.4, 1.8)
silence(G(T["saiu"]) - 0.06, G(T["saiu"]) + 0.01, 0.05)
# J: no corpo do Meia-Noite (45.15 - 48.75): metais graves, o acorde do susto, coração
sting(G(T["saiu"]), (38, 44, 50, 51, 56), 0.75, 2.0)
drone(G(T["saiu"]) + 0.5, G(SH["memo1"]), (38, 45, 50, 56), 0.4, warm=350, att=0.6, rel=0.3)
heart(G(T["saiu"]) + 0.6, G(SH["memo1"]), 66, 0.35)
# K: ele entende (48.75 - 52.85): a cantiga de novo, desafinada
silence(G(SH["memo1"]) - 0.05, G(SH["memo1"]) + 0.01, 0.05)
drone(G(SH["memo1"]), G(SH["para"]), (38, 45, 53), 0.35, warm=300, att=0.5, rel=0.4)
tune(G(SH["memo1"]) + 0.05, G(SH["para"]), bpm=84, g=0.5, detune=0.012, vel=0.45)
# L: não consegue parar (52.85 - 56.55): o tema no grave, coração acelerando, até o "pegou"
waltz_bass(G(SH["para"]), G(T["pegou"]), [Dm, Ddim, Gm, A7], bpm=110, g=0.45, vel=0.6)
heart(G(SH["para"]), G(T["pegou"]) - 0.1, 90, 0.45, 2.0)
drone(G(SH["para"]), G(T["pegou"]), (38, 44, 50, 51), 0.35, warm=600, att=1.5, rel=0.1, trem=7.0)
silence(G(T["pegou"]) - 0.04, G(T["pegou"]) + 0.01, 0.03)
sting(G(T["pegou"]), (38, 44, 50, 51, 56, 62), 0.8, 1.6)
# M: o fim (56.55 - 60): só a caixinha, devagar, parando de dar corda; e a chamada pro comentário
for i, (n, d) in enumerate(((74, 0.55), (77, 0.6), (76, 0.7), (74, 0.85), (69, 1.0))):
    place(mus, pan(musicbox(m2f(n) * (1 - 0.004 * i), 0.4, R, dur=2.0), 0.2), G(T["pegou"]) + 1.0 + sum(x[1] for x in ((74, 0.55), (77, 0.6), (76, 0.7), (74, 0.85))[:i]), 0.45)
for i, n in enumerate((81, 86, 89)): place(mus, pan(glock(m2f(n), 0.55, R, dur=1.6), 0.25 - 0.2 * i), COMENTA + i * 0.06, 0.45)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.4, fout=0.5):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = min(n, ns(fin)), min(n, ns(fout))
    e[:a] = np.linspace(0, 1, a); e[n - b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
def steps(t0, t1, rate, g, light=False, heavy=False, p=0.0):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        if heavy: x = lp(x, 900) * 1.4
        place(fx, pan(x, p + R.uniform(-0.15, 0.15)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12):
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), 0), t0, g)
def fog(t0, d, g):   # o nevoeiro chegando: sopro grave, longo
    n = ns(d); tt = np.arange(n) / SR
    e = np.clip(tt / (d * 0.4), 0, 1) ** 1.5 * np.clip((d - tt) / (d * 0.3), 0, 1)
    x = np.stack([lp(colored(n, R, 1.2), 500, 2) * e, lp(colored(n, R, 1.2), 520, 2) * e])
    place(fx, x, t0, g)
def bell(t0, g=0.6, f0=110.0, dur=6.0):   # sino de igreja: parciais inarmônicas
    n = ns(dur); tt = np.arange(n) / SR
    x = np.zeros(n)
    for r_, a_, tau in ((0.5, 0.5, 4.0), (1.0, 1.0, 3.0), (1.183, 0.6, 2.2), (1.506, 0.5, 1.8), (2.0, 0.45, 1.5),
                        (2.514, 0.3, 1.0), (2.662, 0.25, 0.9), (3.011, 0.2, 0.7), (4.166, 0.12, 0.4)):
        x += a_ * np.sin(2 * np.pi * f0 * r_ * tt + R.uniform(0, 6)) * np.exp(-tt / tau)
    x[: ns(0.03)] += lp(colored(ns(0.03), R, 0.3), 3000) * 0.5
    place(fx, widen(x * 0.5, R), t0, g)
def shop_bell(t0, g=0.3):
    for i in range(5): place(fx, pan(clink(R, f0=2600 + 180 * (i % 2), dur=0.35, bright=1.2), 0.3), t0 + i * 0.07, g * (1 - i * 0.15))
def tick(t0, g=0.2): place(fx, pan(clink(R, f0=1800, dur=0.03, bright=0.5), -0.2), t0, g)
def cane(t0, g=0.25): place(fx, pan(clink(R, f0=1100, dur=0.06, bright=0.4), 0.1), t0, g)
def whistle_phrase(t0, g=0.3, p=0.2, bend=0.0):
    notes = [(0.2, 0.3, 86, 0.8), (0.5, 0.3, 89, 0.8), (0.8, 0.3, 88, 0.8), (1.1, 0.5, 86, 0.8), (1.6, 0.2, 85, 0.7), (1.8, 0.5, 86, 0.8)]
    s, x = whistle(notes, R)
    place(fx, pan(x, p), t0 + s, g)

# ambiente: noite (grilos e vento), dia (passarinhos), o outro lado (nada, só um zumbido de silêncio)
night1 = (0.0, G(SH["dia"]))
bed(crickets(night1[1] - night1[0], R), night1[0], night1[1], 0.05); bed(breeze(night1[1], R, level=0.5, bright=600), 0, night1[1], 0.3)
bed(bird_chirps(G(SH["corre"]) - G(SH["dia"]), R, density=0.4), G(SH["dia"]), G(SH["corre"]), 0.2, fin=0.2)
bed(breeze(G(T["apagou"]) - G(SH["corre"]), R, level=0.4, bright=600), G(SH["corre"]), G(T["apagou"]), 0.25)
n = ns(G(SH["fog"]) - G(T["acordou"])); tt = np.arange(n) / SR
bed(np.sin(2 * np.pi * 55 * tt) * 0.4 + lp(colored(n, R, 1.5), 200) * 0.6, G(T["acordou"]), G(SH["fog"]), 0.12, fin=1.5)
bed(crickets(DUR - G(T["saiu"]), R), G(T["saiu"]), DUR, 0.05); bed(breeze(DUR - G(T["saiu"]), R, level=0.5, bright=600), G(T["saiu"]), DUR, 0.3)
# o nevoeiro e o Meia-Noite saindo dele
fog(G(T["nevoeiro"]) - 0.3, 3.0, 0.5)
place(fx, widen(whoosh(1.2, R, peak=0.5, f_lo=200, f_hi=1200, tail=0.4), R), G(T["sai"]) - 0.4, 0.35)
steps(G(4.1), G(5.0), 1.6, 0.25, heavy=True)
# contando na parede: a mão encostando, os passos dele indo procurar
thud(G(T["encosta"]) - 0.05, 0.25, 500, 0.1)
steps(G(T["procurar"]) + 0.4, G(SH["memo0"]), 1.8, 0.2, heavy=True)
# os anos passados: o velho mancando com a bengala; o assobio sem parar
for k in range(4):
    tb = G(14.75) + k * 0.6
    place(fx, pan(stroll_step(R, scuff=0.9), 0), tb, 0.18); cane(tb + 0.3)
whistle_phrase(G(13.2), 0.18, 0.4)
whistle_phrase(G(16.1), 0.3, 0.1); whistle_phrase(G(16.1) + 2.0, 0.26, -0.1)
steps(G(16.2), G(SH["pij"]), 1.7, 0.12, light=True)
# de pijama: passos de chinelo
for k in range(5): place(fx, pan(hp(stroll_step(R, scuff=0.95), 800), 0), G(SH["pij"]) + 0.15 + k * 0.42, 0.12)
# o esconderijo abrindo e fechando; a escola, palmas e a estrelinha
place(fx, pan(creak(0.6, R, rate0=90, rate1=150), -0.2), G(21.3), 0.3)
thud(G(T["garagem"]) + 0.3, 0.6, 600, 0.18)
for i in range(4): place(fx, pan(hurrah(R, R.uniform(250, 320), R.uniform(1.15, 1.3), kid=True), R.uniform(-0.6, 0.6)), G(T["nota"]) + 0.1 + R.uniform(0, 0.25), 0.16)
# a corrida até a padaria, o sininho da porta, o balcão
steps(G(SH["corre"]), G(T["padaria"]), 6.5, 0.18)
shop_bell(G(T["padaria"]) - 0.1, 0.3)
place(fx, pan(creak(0.25, R, rate0=180, rate1=240), 0.2), G(T["padaria"]) - 0.12, 0.2)
place(fx, widen(whoosh(0.4, R, peak=0.2, f_lo=500, f_hi=3000, tail=0.15), R), G(T["achou"]) - 0.25, 0.4)
thud(G(T["apagou"]), 0.9, 400, 0.4)
# o outro lado: o relógio parado (tic sem tac), o senhor, o sino
for k in range(3): tick(G(SH["cinza0"] + 3.4) + k * 1.0, 0.2)
for k in range(3):
    tb = G(T["senhor"]) - 0.9 + k * 0.5
    place(fx, pan(stroll_step(R, scuff=0.8), 0.2), tb, 0.12); cane(tb + 0.25, 0.15)
bell(G(T["sino"]) - 0.05, 0.75, 98.0, 6.0)
bell(G(T["sino"]) + 1.9, 0.55, 98.0, 5.0)
# o nevoeiro chega no cinza, todo mundo sorri; ele atravessa
fog(G(T["nevoeiro2"]) - 0.6, 4.5, 0.6)
steps(G(SH["fog"]) + 0.3, G(T["nevoeiro2"]) + 0.8, 2.2, 0.12, light=True)
n = ns(1.0); tt = np.arange(n) / SR    # "sorriso": um rangido agudo de dentes
place(fx, pan(bp(colored(n, R, 0.2), 2500, 6000) * np.clip(tt / 0.6, 0, 1) * np.clip((1 - tt) / 0.2, 0, 1), 0), G(T["sorriu"]), 0.12)
place(fx, widen(whoosh(1.0, R, peak=0.75, f_lo=250, f_hi=2500, tail=0.2), R), G(T["saiu"]) - 0.8, 0.55)
thud(G(T["saiu"]), 0.8, 300, 0.35)
# no corpo do Meia-Noite: passos pesados e compridos; o assobio de novo, longe
steps(G(T["saiu"]) + 0.4, G(SH["memo1"]) - 0.2, 1.5, 0.25, heavy=True)
for k in range(3):
    tb = G(SH["memo1"]) + 0.3 + k * 0.6
    place(fx, pan(stroll_step(R, scuff=0.9), 0), tb, 0.13); cane(tb + 0.3, 0.18)
whistle_phrase(G(SH["memo2"]) + 0.1, 0.26, 0.2)
# não consegue parar: passos pesados acelerando, a porta, o pegou
tb, k = G(SH["para"]) + 0.2, 0
while tb < G(T["pegou"]) - 0.2:
    place(fx, pan(lp(stroll_step(R, scuff=0.5), 900) * 1.4, 0), tb, 0.25); tb += 0.62 - 0.03 * k; k += 1
place(fx, pan(creak(0.7, R, rate0=60, rate1=120), 0.1), G(SH["poco"]) + 0.2, 0.3)
place(fx, widen(whoosh(0.35, R, peak=0.25, f_lo=400, f_hi=3000, tail=0.1), R), G(T["pegou"]) - 0.2, 0.45)
thud(G(T["pegou"]), 1.0, 350, 0.45)

# ------------------------------------------------------------------ reverb (mais no outro lado)
ir = make_ir(2.0, 3)
mus = convolve_st(mus, ir)[:, :N] * 0.45 + mus * 0.7
fx = convolve_st(fx, make_ir(1.4, 5))[:, :N] * 0.25 + fx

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
    f.write("# O Meia-Noite — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs (só ganho). "
            "Tempos da coreografia passados pro tempo da voz com warp.json.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("| s (real) | s (coreografia) | som |\n|---|---|---|\n")
    for k_, v_ in T.items(): f.write(f"| {G(v_):.2f} | {v_:.2f} | {k_} |\n")
    f.write(f"| {COMENTA:.2f} | - | comenta (glock) |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(Vv), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
