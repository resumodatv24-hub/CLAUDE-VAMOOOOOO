# Som do "O Gelo" (60 s): o Tito, o espirro que para o tempo, o Rafa e o caminhão. Trilha original + efeitos
# sintetizados + voz do ElevenLabs.
# Uso: python gelo_som.py ../voz/gelo/voice_el.wav ../voz/gelo/words.json ../out/gelo/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
# Os tempos abaixo são da coreografia (= T de scene.ts); place() e silence() passam pro tempo real da fala com warp.json
# (que fica do lado do words.json). Os primeiros 1,6 s são o gancho (rosto do Tito, mundo congelado, título).
# Cada espirro: "ahh... TCHIM!" + o "shing" de gelo; durante o congelamento a cidade some (ambiente, trilha) e fica só
# um brilho frio parado; quando o tempo volta, um "fuuup" ao contrário e tudo continua de onde parou.
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, snare, cymbal
from sfx_gen import whoosh, bird_chirps, breeze, clink, stroll_step, vox, vowel_track, _track, hurrah, applause

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(31)

# ------------------------------------------------------------------ tempos da imagem (= scene.ts)
T = dict(espirra=2.03, tempo=2.74, dez=3.5, menos=4.66, espirrou0=5.27, proibido=7.67,
         tito=8.92, alergico=9.38, tudo=10.14, poeira=10.54, gato=10.94, perfume=11.33, flor=11.88,
         espirro=12.83, congelava=13.47, cidade=14.1, ninguem=15.4, gostava=15.66,
         escola=17.31, rafa=17.96, valentao=18.47, chamava=18.98, gelo=19.82, todo=20.78, ria=21.36,
         dia=22.56, bola=23.0, rua=24.2, correu=25.22, buscar=25.67,
         hora=27.12, espirrou=27.87, parou=29.15, viu=30.31, caminhao=31.2, metros=32.1, rafa2=32.59,
         correu2=34.29, agarrou=34.7, puxou=35.83, calcada=36.63,
         voltou=38.72, passou=39.65, entendeu=41.52, aplaudiu=43.27, tito2=43.75,
         agora=44.87, zoa=45.99, espirra2=47.67, volta=48.75, saude=50.02,
         flores=51.79, brincadeira=52.79, espirrou3=54.43, comenta=56.89, end=60.0)
SNEEZES = [2.0, 12.75, 27.8, 47.6, 54.35]
FREEZES = [(2.05, 6.55), (12.8, 14.95), (27.85, T["voltou"]), (47.65, T["volta"]), (54.4, 99.0)]
KICK = 22.65
GANCHO, COMENTA = 1.6, 56.9    # tempo real (= Gelo.tsx)
_wp = os.path.join(os.path.dirname(os.path.abspath(WORDS)), "warp.json")
W = json.load(open(_wp)) if os.path.exists(_wp) else {"guia": [0, DUR], "voz": [0, DUR]}
def GW(t): return float(np.interp(t, W["guia"], W["voz"]))    # coreografia -> tempo real
def Gi(r): return float(np.interp(r, W["voz"], W["guia"]))    # tempo real -> coreografia
_place = place
def place(buf, x, t, gain=1.0): _place(buf, x, GW(t), gain)

# ------------------------------------------------------------------ voz (já encaixada, 48 kHz)
v, sr = read_wav(VOICE)
v = v[0]
if sr != SR:
    from math import gcd
    g_ = gcd(SR, sr); v = signal.resample_poly(v, SR // g_, sr // g_)
voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
words = json.load(open(WORDS))

# ------------------------------------------------------------------ música
mus = np.zeros((2, N))
BPM = 108.0
beat = 60 / BPM
Cc, Am, F, G, Dm, E7, Em, Bb = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59], [52, 55, 59], [58, 62, 65]
MEL = [(0, 76, 1), (1, 74, 0.5), (1.5, 72, 0.5), (2, 74, 1), (3, 79, 1), (4, 77, 1), (5, 76, 0.5), (5.5, 74, 0.5), (6, 72, 1.5), (7.5, 67, 0.5)]

def groove(t0, t1, prog, vel=0.7, mel=True, horns=False, drums=True, tri=False, bpm=BPM, inst=glock):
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

def silence(t0, t1, fade=0.12):
    a, b = ns(GW(t0)), ns(GW(t1))
    f = ns(fade)
    mus[:, a:a + f] *= np.linspace(1, 0, f)[None, :]
    mus[:, a + f:b] = 0

def ice_pad(t0, t1, notes=(76, 83, 88, 95), g=0.35):
    """o "tempo parado": acorde alto e frio, segurado, com brilhos de caixinha de música"""
    d = GW(t1) - GW(t0)
    place(mus, pad([m2f(n) for n in notes], d + 0.2, 0.25, R, att=0.25, rel=0.35, warm=2600, detune=4.0, trem=None), t0, g)
    k, tb = 0, t0 + 0.25
    while tb < t1 - 0.3:
        place(mus, pan(musicbox(m2f(notes[(k * 3) % len(notes)] + 12), 0.25, R, dur=1.4), 0.5 * np.sin(k * 1.7)), tb, 0.3)
        k += 1; tb += 0.85

# A: a cidade (0 - 12.75): groove leve; parou na hora de cada espirro
groove(0.0, 12.75, [Cc, Am, F, G], vel=0.6, mel=True)
place(mus, pan(brass(m2f(48), 0.6, 0.5, R, kind="tuba", fall=-30), 0), T["proibido"] - 0.03, 0.45)   # "proibido": tuba caindo
sparkle(T["tito"] - 0.05, (79, 84, 88), 0.4, 0.06, vibes, 1.0)
for i, k in enumerate(("poeira", "gato", "perfume", "flor")):   # cada alergia: um degrau subindo, a tensão do "ahh"
    place(mus, pan(pluck(m2f(64 + 3 * i), 0.55, R, dur=0.35, bright=0.7), 0.3 * (i % 2 * 2 - 1)), T[k], 0.45)
# B: ninguém gostava dele; a escola, o Rafa, o apelido (14.95 - 22.5): menor, mais lento
groove(14.95, 22.5, [Am, F, Dm, E7], vel=0.5, mel=False, drums=True)
for i, n in enumerate([69, 67, 64, 62, 64]):
    place(mus, pan(vibes(m2f(n), 0.4, R, dur=1.2), 0.2 * np.sin(i)), T["ninguem"] + 0.05 + i * 0.4, 0.4)
place(mus, pan(brass(m2f(43), 0.5, 0.6, R, kind="tuba"), 0), T["rafa"] - 0.05, 0.5)    # o valentão
place(mus, pan(brass(m2f(41), 0.5, 0.6, R, kind="tuba"), 0), T["valentao"], 0.45)
place(mus, pan(brass(m2f(52), 0.9, 0.5, R, kind="tuba", fall=-35), 0), T["gelo"] + 0.25, 0.4)   # "Gelo": trombone caindo
# C: a bola, o chute, a correria pra rua (22.5 - 27.8): pizzicato correndo, tímpano
for i in range(int((27.8 - 22.5) / (beat / 2))):
    tb = 22.5 + i * beat / 2
    ch = [Am, Dm, E7, Am][(i // 8) % 4]
    place(mus, pan(pluck(m2f(ch[i % 3]), 0.5 + 0.2 * i / 20, R, dur=0.18, bright=0.6), 0.3 if i % 2 else -0.3), tb, 0.45)
    if i % 4 == 0: place(mus, pan(timpani(m2f(ch[0] - 24), 0.5, R, dur=0.4), 0), tb, 0.45)
# D: o grande congelamento (27.85 - 38.72): suspense parado, coração, a corrida e o puxão
place(mus, pad([m2f(n) for n in (45, 52, 57, 60, 64)], GW(T["voltou"]) - GW(27.85) + 0.3, 0.25, R, att=0.6, rel=0.3, warm=700), 27.9, 0.5)
for k, tb in enumerate(np.arange(T["parou"] + 0.2, T["correu2"], 0.62)):     # coração devagar
    place(mus, pan(timpani(m2f(33), 0.45 + 0.02 * k, R, dur=0.35), 0), tb, 0.5)
    place(mus, pan(timpani(m2f(33), 0.3 + 0.02 * k, R, dur=0.3), 0), tb + 0.17, 0.4)
place(mus, pan(brass(m2f(40), 1.3, 0.55, R, kind="tuba"), 0), T["caminhao"] - 0.05, 0.5)   # o caminhão: nota grave
place(mus, pan(brass(m2f(39), 1.2, 0.5, R, kind="tuba"), 0), T["metros"], 0.45)
for i in range(int((T["calcada"] - T["correu2"]) / (beat / 4))):   # a corrida: notas subindo rápido
    tb = T["correu2"] + i * beat / 4
    place(mus, pan(pluck(m2f(57 + (i % 12)), 0.55, R, dur=0.15, bright=0.7), 0.3 if i % 2 else -0.3), tb, 0.42)
    if i % 2 == 0: place(mus, pan(timpani(m2f(33 + (i // 8)), 0.5, R, dur=0.3), 0), tb, 0.45)
place(mus, pan(cymbal(0.4, R, dur=1.8), 0.2), T["puxou"], 0.3)
place(mus, pad([m2f(n) for n in (52, 59, 64, 67, 71)], GW(T["voltou"]) - GW(T["calcada"]), 0.25, R, att=0.3, rel=0.2, warm=900), T["calcada"], 0.45)
silence(T["voltou"] - 0.02, T["voltou"] + 0.01, 0.05)
# E: o tempo volta, o caminhão passa, eles entendem, aplaudem (38.72 - 47.6): fanfarra, alegria
place(mus, pan(timpani(m2f(36), 0.9, R, dur=1.4), 0), T["voltou"], 0.6)
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], 2.0, 0.3, R, att=0.05, rel=0.6, warm=800), T["passou"], 0.5)
sparkle(T["entendeu"] - 0.03, (84, 88, 91, 96), 0.55, 0.06, vibes, 1.3)
for n in (48, 60, 64, 67, 72):
    place(mus, pan(brass(m2f(n), 1.2, 0.6, R, kind="horn"), (n - 60) / 24), T["aplaudiu"], 0.4)
place(mus, pan(cymbal(0.5, R, dur=2.0), -0.2), T["aplaudiu"], 0.3)
groove(T["aplaudiu"] + 0.05, 47.6, [Cc, G, Am, F], vel=0.85, mel=True, horns=True, tri=True)
# F: "saúde" e as flores (48.75 - 54.35): música de caixinha, carinho
sparkle(T["volta"] + 0.05, (79, 84, 88, 91), 0.55, 0.06, glock, 1.2)
groove(T["volta"] + 0.1, 54.35, [F, Cc, Dm, G], vel=0.6, mel=False, drums=True)
for i, n in enumerate([72, 76, 79, 77, 76, 74, 72, 74, 76, 72]):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.2), 0.25 * np.sin(i)), 50.85 + i * 0.32, 0.5)
# G: o espirro final congela tudo (54.4 - 60): o tempo parado, mas feliz; fecha num acorde
ice_pad(54.4, 59.2, (72, 79, 84, 88), 0.4)
fin = 58.4
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 1.5, 0.4, R, att=0.05, rel=0.9), fin, 0.7)
sparkle(fin, (84, 88, 91, 96, 100), 0.5, 0.08, glock, 1.4)
place(mus, pan(timpani(m2f(36), 0.7, R, dur=1.4), 0), fin, 0.6)
# os congelamentos curtos: a trilha para e fica o brilho frio
for (a, b) in FREEZES[:2] + FREEZES[3:4]:
    silence(a - 0.01, b, 0.06)
    ice_pad(a, b)
silence(27.84, 27.9, 0.04)   # o grande: corta seco, o pad de suspense entra logo depois

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
amb = np.zeros((2, N))       # o ambiente da cidade: some quando o tempo para
def bed(x, t0, t1, g, fin=0.4, fout=0.5, buf=None):
    x = st(x)[:, : ns(GW(t1) - GW(t0))]
    n = x.shape[1]
    e = np.ones(n); a, b = ns(fin), ns(fout)
    e[:a] = np.linspace(0, 1, a); e[-b:] *= np.linspace(1, 0, b)
    place(amb if buf is None else buf, x * e, t0, g)
def sweep(t0, f0, f1, d, g, p=0.0, shape=0.4, buf=None):
    n = ns(d); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (tt / d)) / SR) * np.exp(-tt / (d * shape))
    place(fx if buf is None else buf, pan(x, p), t0, g)
def chimes(t0, n=6, g=0.2, f=2400, step=0.03, down=False):
    for i in range(n):
        ff = f + 450 * (n - 1 - i if down else i)
        place(fx, pan(clink(R, f0=ff, dur=0.5, bright=1.4), R.uniform(-0.8, 0.8)), t0 + i * step, g)
def steps(t0, t1, rate, g, light=False, buf=None):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx if buf is None else buf, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12, buf=None):
    place(fx if buf is None else buf, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), 0), t0, g)
def laugh(t0, dur, base, g, scale=1.0, p=0.0, rate=6.5, buf=None):
    n = ns(dur); t = np.arange(n) / SR
    k = np.floor(t * rate); ph = t * rate - k
    amp = np.clip(np.sin(np.pi * np.clip(ph / 0.65, 0, 1)), 0, 1) ** 1.5 * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.2, 0, 1)
    f0 = base * (1.25 - 0.25 * t / dur) * (1 + 0.08 * np.sin(np.pi * ph))
    forms = vowel_track(n, [(0, "a"), (dur, "A")])
    place(fx if buf is None else buf, pan(vox(f0, forms, amp, R, scale, tilt=0.95, breath=0.45), p), t0, g)
def kids_laugh(t0, dur, n, g, spread=0.7):
    for i in range(n): laugh(t0 + R.uniform(0, 0.15), dur * R.uniform(0.8, 1.0), R.uniform(240, 330), g, R.uniform(1.15, 1.3), R.uniform(-spread, spread), R.uniform(5.5, 7.5))

# o espirro: "ah... ah... TCHIM!" (inspiração em "a" subindo, depois estouro de ar + "im" curtinho)
def sneeze(t_tchim, base=210, scale=1.15, g=0.55, p=0.0, pre=0.55, buf=None):
    n1 = ns(pre); t = np.arange(n1) / SR
    f0 = base * (1.0 + 0.45 * (t / pre) ** 1.5)
    amp = (0.25 + 0.75 * (t / pre)) * np.clip(t / 0.06, 0, 1) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.2 * t) ** 2)
    ah = vox(f0, vowel_track(n1, [(0, "a"), (pre, "ae")]), amp, R, scale, tilt=1.0, breath=0.55)
    ah = ah + hp(R.standard_normal(n1), 1200) * amp * 0.08                       # o ar entrando
    n2 = ns(0.09); t2 = np.arange(n2) / SR
    tch = bp(R.standard_normal(n2), 2500, 9000) * np.exp(-t2 / 0.03) * 1.6      # "tch"
    n3 = ns(0.22); t3 = np.arange(n3) / SR
    f3 = base * 1.6 * (1 - 0.35 * t3 / 0.22)
    im = vox(f3, vowel_track(n3, [(0, "i"), (0.22, "i")]), np.clip(t3 / 0.01, 0, 1) * np.exp(-t3 / 0.09), R, scale, tilt=0.9, breath=0.7)
    im = im + bp(R.standard_normal(n3), 1500, 7000) * np.exp(-t3 / 0.05) * 0.6
    x = np.zeros(n1 + n2 // 2 + n3)
    x[:n1] += ah; x[n1:n1 + n2] += tch; x[n1 + n2 // 2:] += im
    place(fx if buf is None else buf, pan(x, p), t_tchim - pre, g)

# o tempo parando: relógio fazendo tic-tac e travando, "shing" de gelo descendo, sopro ao contrário
def freeze_hit(t0, g=1.0, real=False):
    P = _place if real else place
    tt = lambda x: x
    for k in range(3):   # tic... tac... tic (cada vez mais devagar) e para
        P(fx, pan(clink(R, f0=2600 if k % 2 == 0 else 2100, dur=0.05, bright=0.4), 0.15), tt(t0 + 0.0 + [0, 0.13, 0.3][k]), 0.22 * g)
    for i in range(7):
        P(fx, pan(clink(R, f0=4200 - 380 * i, dur=0.9, bright=1.6), np.sin(i * 1.9) * 0.7), tt(t0 + 0.02 + i * 0.022), 0.17 * g)
    n = ns(0.5); x = whoosh(0.5, R, peak=0.25, f_lo=1500, f_hi=7000, tail=0.2)[::-1].copy()
    P(fx, widen(x, R), tt(t0 - 0.45), 0.3 * g)
    n = ns(0.35); t = np.arange(n) / SR   # o "zum" grave do tempo travando
    P(fx, pan(np.sin(2 * np.pi * (180 - 120 * t / 0.35) * t) * np.exp(-t / 0.12), 0), tt(t0), 0.25 * g)
def unfreeze(t0, g=1.0):
    place(fx, widen(whoosh(0.45, R, peak=0.75, f_lo=800, f_hi=5000, tail=0.1), R), t0 - 0.35, 0.3 * g)
    sweep(t0 - 0.05, 300, 1100, 0.25, 0.14 * g, shape=0.7)
    for i in range(4): place(fx, pan(clink(R, f0=2400 + 500 * i, dur=0.3, bright=1.2), np.sin(i) * 0.6), t0 + i * 0.03, 0.08 * g)
def frost_bed(t0, t1, g=0.05):   # o silêncio congelado: ar finíssimo, agudo, parado
    d = GW(t1) - GW(t0)
    x = np.stack([bp(colored(ns(d), R, -0.2), 5000, 11000) for _ in range(2)])
    bed(x, t0, t1, g, fin=0.2, fout=0.25, buf=fx)

# o motor do caminhão: ronco grave que cresce (aproximando), buzina, passagem
def engine(dur, f0=46.0, f1=52.0, rough=0.4):
    n = ns(dur); t = np.arange(n) / SR
    f = f0 + (f1 - f0) * t / dur
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * 0.6 + np.sin(2 * ph) * 0.35 + np.sin(3 * ph + 0.3) * 0.2 + np.sign(np.sin(ph)) * 0.08
    x = x * (1 + rough * np.sin(4 * ph))
    x = x + lp(colored(n, R, 0.6), 300) * 0.5
    return lp(x, 900)
def horn(d, g, t0, buf=None):
    n = ns(d); t = np.arange(n) / SR
    x = sum(np.sign(np.sin(2 * np.pi * f * t)) * a for f, a in ((233.0, 0.5), (293.7, 0.4), (349.2, 0.25)))
    x = bp(x, 200, 3200) * np.clip(t / 0.02, 0, 1) * np.clip((d - t) / 0.06, 0, 1)
    place(fx if buf is None else buf, pan(x, 0.4), t0, g)

# --- ambiente: rua da cidade (passarinhos, vento, carros longe), pátio da escola (crianças ao longe)
bed(bird_chirps(10.0, R, density=0.55), 0, 15.0, 0.22)
bed(breeze(17.0, R, level=0.6), 0, 15.0, 0.3)
for t0, p in ((0.6, -0.6), (5.0, 0.6), (9.6, -0.5), (13.4, 0.5)):   # carros passando
    place(amb, widen(lp(engine(2.2, 60, 70, 0.2), 600) * np.hanning(ns(2.2)), R), t0, 0.12)
bed(bird_chirps(12.0, R, density=0.4), 15.0, 27.85, 0.2)
bed(breeze(13.0, R, level=0.5), 15.0, 27.85, 0.28)
from sfx_gen import babble
bed(babble(9.0, R, 300, 1.2, rate=4.5, active=0.5), 15.4, 22.4, 0.05, fin=0.8)   # crianças ao longe no pátio
bed(bird_chirps(21.0, R, density=0.5), 38.72, 60.0, 0.2)
bed(breeze(21.5, R, level=0.55), 38.72, 60.0, 0.28)

# --- 1: o homem espirra, a rua inteira para, ele acena pra moça parada, o tempo volta
steps(0.1, 1.5, 1.9, 0.12, light=True, buf=amb)
sneeze(SNEEZES[0], 130, 1.0, 0.5, -0.2)
freeze_hit(FREEZES[0][0])
frost_bed(FREEZES[0][0] + 0.1, FREEZES[0][1])
place(fx, pan(clink(R, f0=1500, dur=0.15, bright=0.6), -0.2), 4.75, 0.12)    # tchauzinho: estalinho
unfreeze(FREEZES[0][1])
place(fx, pan(clink(R, f0=900, dur=0.3, bright=0.6), 0.1), T["proibido"] + 0.05, 0.25)   # a placa: "plém"
# --- 2: o Tito, alérgico a tudo: poeira, gato, perfume, flor; espirra, congela a cidade (visão de cima)
place(fx, widen(lp(colored(ns(0.5), R, 0.3), 2500) * np.hanning(ns(0.5)), R), T["poeira"] - 0.1, 0.25)    # vassoura/poeira
n = ns(0.6); tt_ = np.arange(n) / SR
miau = vox(560 * (1 + 0.35 * np.sin(np.pi * tt_ / 0.6)), vowel_track(n, [(0, "i"), (0.2, "a"), (0.6, "u")]),
           np.sin(np.pi * tt_ / 0.6) ** 0.7, R, 1.5, tilt=0.9, breath=0.2)
place(fx, pan(miau, 0.3), T["gato"] - 0.05, 0.35)
place(fx, pan(bp(R.standard_normal(ns(0.35)), 3000, 11000) * np.exp(-np.arange(ns(0.35)) / SR / 0.12), -0.3), T["perfume"] - 0.05, 0.3)   # psst
place(fx, pan(bp(R.standard_normal(ns(0.25)), 3000, 11000) * np.exp(-np.arange(ns(0.25)) / SR / 0.08), -0.3), T["perfume"] + 0.25, 0.22)
sparkle(T["flor"], (88, 91), 0.3, 0.08, vibes, 0.8)
sneeze(SNEEZES[1], 215, 1.15, 0.55, 0.0, pre=0.7)
freeze_hit(FREEZES[1][0], 1.1)
place(fx, widen(whoosh(1.4, R, peak=0.4, f_lo=300, f_hi=2500, tail=0.3), R), 13.0, 0.22)   # a onda de gelo varrendo a cidade
frost_bed(FREEZES[1][0] + 0.1, FREEZES[1][1])
unfreeze(FREEZES[1][1])
# --- 3: os olhares; a escola; o Rafa chama ele de Gelo; todo mundo ri
for k, t0 in enumerate((15.45, 15.75, 16.05)): place(fx, pan(clink(R, f0=700 - 60 * k, dur=0.1, bright=0.3), (k - 1) * 0.5), t0, 0.1)   # "tum tum tum": os olhares
steps(T["rafa"] - 0.4, T["valentao"] + 0.2, 2.4, 0.18)
laugh(T["gelo"] + 0.35, 1.6, 140, 0.38, 1.05, 0.2, 5.0)
kids_laugh(T["todo"], 1.9, 4, 0.3)
# --- 4: o chute, a bola quica até a rua, o Rafa corre atrás; o caminhão vindo
thud(KICK, 0.7, 1400, 0.08)
for k, t0 in enumerate((23.4, 23.85, 24.2, 24.45, 24.65)): thud(t0, 0.45 - 0.07 * k, 900, 0.06)   # a bola quicando
steps(T["correu"] - 0.3, 27.85, 4.4, 0.2)
n = ns(3.4)
eng = engine(3.4, 40, 48) * np.linspace(0.15, 1.0, n) ** 1.6
place(fx, widen(eng, R), 27.85 - 3.4, 0.5)
horn(0.25, 0.35, 27.5)
# --- 5: o espirro na hora H: tudo para; ele vê o Rafa parado na frente do caminhão; corre, agarra, puxa
sneeze(SNEEZES[2], 220, 1.15, 0.6, -0.1, pre=0.6)
freeze_hit(FREEZES[2][0], 1.25)
frost_bed(FREEZES[2][0] + 0.1, T["voltou"], 0.06)
for k, t0 in enumerate(np.arange(T["parou"], T["correu2"], 1.2)):   # o relógio da cidade travado: um "tic" que não anda
    place(fx, pan(clink(R, f0=2300, dur=0.06, bright=0.3), 0.3), t0, 0.08)
steps(T["correu2"] - 0.1, T["agarrou"] + 0.1, 5.2, 0.32)
place(fx, widen(whoosh(0.3, R, peak=0.3, f_lo=400, f_hi=2200, tail=0.08), R), T["agarrou"] - 0.1, 0.3)
thud(T["agarrou"], 0.4, 600, 0.1)
n = ns(0.7); tt_ = np.arange(n) / SR   # o esforço do Tito ("nnngh!")
place(fx, pan(vox(240 * (1 + 0.2 * tt_ / 0.7), vowel_track(n, [(0, "U"), (0.7, "er")]), np.clip(tt_ / 0.08, 0, 1) * np.clip((0.7 - tt_) / 0.1, 0, 1) * 0.7, R, 1.15, breath=0.6), -0.1), T["puxou"] - 0.35, 0.3)
place(fx, widen(whoosh(0.5, R, peak=0.4, f_lo=300, f_hi=1800, tail=0.12), R), T["puxou"], 0.35)
steps(T["puxou"] + 0.1, T["calcada"], 4.8, 0.25)
thud(T["calcada"], 0.75, 500, 0.2); thud(T["calcada"] + 0.12, 0.45, 600, 0.12)   # os dois caindo na calçada
# --- 6: o tempo volta: o caminhão passa buzinando, a bola é amassada, vento
unfreeze(T["voltou"], 1.3)
horn(1.0, 0.5, T["voltou"] + 0.02)
n = ns(2.6)
env = np.interp(np.arange(n) / SR, [0, 0.35, 0.9, 2.6], [1.0, 1.0, 0.45, 0.0])
place(fx, widen(engine(2.6, 50, 38) * env, R, ms=18, amount=0.8), T["voltou"], 0.55)
place(fx, widen(whoosh(1.0, R, peak=0.3, f_lo=200, f_hi=2600, tail=0.3), R), T["voltou"] + 0.05, 0.5)   # a passagem
place(fx, pan(lp(colored(ns(0.12), R, 0.2), 1800) * np.exp(-np.arange(ns(0.12)) / SR / 0.02), 0.2), T["voltou"] + 0.25, 0.4)   # pof da bola
# --- 7: entendem; aplausos e vivas; "e agora ninguém mais zoa ele"
n = ns(0.5); tt_ = np.arange(n) / SR
for i in range(5):   # "ohhh!" das crianças
    b = R.uniform(260, 340)
    place(fx, pan(vox(b * (1.05 - 0.15 * tt_ / 0.5), vowel_track(n, [(0, "o"), (0.5, "u")]), np.clip(tt_ / 0.06, 0, 1) * np.clip((0.5 - tt_) / 0.15, 0, 1), R, R.uniform(1.15, 1.3), breath=0.4), R.uniform(-0.7, 0.7)), T["entendeu"] - 0.05 + R.uniform(0, 0.12), 0.14)
bed(applause(4.5, R, people=22), T["aplaudiu"] - 0.05, 47.55, 0.4, fin=0.15, fout=0.5, buf=fx)
for i in range(7): place(fx, pan(hurrah(R, R.uniform(240, 320), R.uniform(1.15, 1.3), kid=True), R.uniform(-0.7, 0.7)), T["aplaudiu"] + 0.1 + R.uniform(0, 0.6), 0.2)
steps(T["agora"], T["agora"] + 1.4, 3.6, 0.12, light=True)
place(fx, pan(lp(colored(ns(0.06), R, 0.2), 4000) * np.exp(-np.arange(ns(0.06)) / SR / 0.012), 0), T["zoa"] - 0.1, 0.5)   # "toca aqui"
# --- 8: ele espirra, o tempo para; quando volta, todo mundo: "saúde!"
sneeze(SNEEZES[3], 215, 1.15, 0.55, 0.1, pre=0.55)
freeze_hit(FREEZES[3][0], 0.9)
frost_bed(FREEZES[3][0] + 0.1, FREEZES[3][1])
unfreeze(FREEZES[3][1])
def saude(t0, base, scale, p, g):   # "sa-ÚDE!": "a" curto, "u" subindo, "e" caindo
    d = 0.62; n = ns(d); t = np.arange(n) / SR
    f0 = base * _track(n, [(0, 1.1), (0.12, 1.15), (0.2, 1.55), (0.42, 1.45), (d, 1.1)], t)
    forms = vowel_track(n, [(0, "a"), (0.13, "a"), (0.18, "u"), (0.38, "u"), (0.45, "i"), (d, "e")])
    amp = np.clip(t / 0.03, 0, 1) * np.clip((d - t) / 0.08, 0, 1) * (1 - 0.6 * ((t > 0.38) & (t < 0.44)))
    s_ = hp(R.standard_normal(n), 3500) * np.clip(1 - t / 0.07, 0, 1) * 0.7          # o "s"
    place(fx, pan(vox(f0, forms, amp, R, scale, tilt=0.95, breath=0.3) + s_, p), t0, g)
for i in range(7): saude(T["volta"] + 0.12 + R.uniform(0, 0.18), R.uniform(230, 320), R.uniform(1.12, 1.3), R.uniform(-0.75, 0.75), 0.16)
# --- 9: o Rafa traz flores de brincadeira; risadinhas
steps(50.85, 51.8, 3.4, 0.12, light=True)
bed(lp(colored(ns(0.7), R, 0.1), 5000) * np.hanning(ns(0.7)), 51.75, 52.45, 0.15, buf=fx)   # papel do buquê
chimes(T["flores"] + 0.05, 5, 0.12, 2800)
laugh(T["brincadeira"] + 0.1, 1.4, 140, 0.25, 1.05, 0.25, 5.2)
kids_laugh(T["brincadeira"] + 0.2, 1.4, 3, 0.18)
# --- 10: o espirro final: congela tudo de novo (e fica assim no "Comenta")
sneeze(SNEEZES[4], 225, 1.15, 0.6, -0.05, pre=0.6)
freeze_hit(FREEZES[4][0], 1.1)
frost_bed(FREEZES[4][0] + 0.1, 60.0, 0.05)

# --- gancho (tempo real 0 - 1,6): o mundo já parado, o Tito em choque; o título entra e "fuuup" pra cidade
freeze_hit(Gi(0.05), 0.9)
_place(mus, pan(glock(m2f(88), 0.5, R, dur=1.4), 0.2), 0.04, 0.35); _place(mus, pan(glock(m2f(95), 0.45, R, dur=1.4), -0.1), 0.12, 0.3)
_place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.28)
for i, n in enumerate((72, 76, 79, 84, 88)): _place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), COMENTA + i * 0.06, 0.5)

# o ambiente da cidade some enquanto o tempo está parado
tr = np.arange(N) / SR
ae = np.ones(N)
for a, b in FREEZES:
    ra, rb = GW(a), (GW(b) if b < 99 else 1e9)
    ae = np.minimum(ae, 1 - np.clip((tr - ra) / 0.05, 0, 1) * np.clip((rb - tr) / 0.3, 0, 1) * (tr < rb + 0.3))
ae[tr < GANCHO] = 0
fx += amb * ae[None, :]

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
    f.write("# O Gelo — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados no vídeo (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("Espirros (coreografia → real): " + ", ".join(f"{s:.2f} → {GW(s):.2f}" for s in SNEEZES) + "\n\n")
    f.write("| s (coreografia) | s (real) | marca |\n|---|---|---|\n")
    for k_, v_ in T.items(): f.write(f"| {v_:.2f} | {GW(v_):.2f} | {k_} |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(Vv), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
