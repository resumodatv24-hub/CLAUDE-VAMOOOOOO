# Som do "O Portal" (60 s): sussurros chamando o nome (ar soprado, girando em volta), o portal (abre com um "vuum"
# subindo, zumbido roxo enquanto está aberto, clarão quando alguém atravessa, fecha com um "plim"), a bola no campo,
# o tropeção, a noite com grilos, o lápis, o outro lado dourado (fonte, passarinhos, gente rindo), a volta e o abraço.
# Trilha original + efeitos sintetizados + voz do ElevenLabs (já encaixada, tempos = scene.ts).
# Uso: python portal_som.py ../voz/portal/voice_el.wav ../voz/portal/words.json ../out/portal/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, cymbal
from sfx_gen import whoosh, bird_chirps, breeze, clink, stroll_step, vox, vowel_track, _track, babble, crickets, oof, whoa, water_bed, hurrah

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(53)

# ------------------------------------------------------------------ tempos (= scene.ts)
T = dict(sussurros=3.11, nome=4.53, portal=5.32, entra=6.81, foge=7.42, quem=8.0, volta=9.13,
         juca=9.99, chutou=13.01, ouviu=15.45, nome2=16.31, fugiu=16.83, tropecou=17.46, cadarco=18.1, caiu=18.86, costas=19.25,
         culpado=21.59, prometeu=22.75, portal3=23.97, busco=24.7, noite=26.51, sussurros2=27.15, chamaram=27.87,
         escreveu=29.41, carta=30.11, entrou=30.92, outro=31.84, perfeita=35.57, briga=36.91, falta=37.82, quer=40.17,
         pipo3=41.34, so=43.41, carta2=43.97, entrega=44.34, juca4=46.23, voltou=48.63, entregou=49.68, carta3=50.25,
         portal4=52.53, sabe=53.34, aqui=54.74, esperando=55.8, ele=56.41, comenta=57.09)
FLASHES = [19.1, 31.55, 48.6]   # igual ao scene.ts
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
BPM = 100.0
beat = 60 / BPM
Cc, Am, F, G, Dm, E7, Em = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59], [52, 55, 59]
MEL = [(0, 72, 0.5), (0.5, 74, 0.5), (1, 76, 1), (2, 79, 0.5), (2.5, 76, 0.5), (3, 74, 1), (4, 72, 0.5), (4.5, 69, 0.5), (5, 72, 1), (6, 67, 1.5)]

def groove(t0, t1, prog, vel=0.7, mel=True, drums=True, tri=False, inst=glock, bpm=BPM):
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

def notas(t0, ns_, step, inst=musicbox, g=0.45, dur=1.3):
    for i, n in enumerate(ns_):
        place(mus, pan(inst(m2f(n), 0.5, R, dur=dur), 0.3 * np.sin(i * 1.3)), t0 + i * step, g)

def silence(t0, t1, fade=0.12):
    a, b = ns(t0), ns(t1); f = ns(fade)
    mus[:, a:a + f] *= np.linspace(1, 0, f)[None, :]
    mus[:, a + f:b] = 0

# gancho + a regra (0 - 9.95): mistério, menor, vibrafone soprado
place(mus, pad([m2f(n) for n in (45, 52, 57, 60, 64)], 9.9, 0.28, R, att=0.4, rel=0.8, warm=900), 0.0, 0.5)
notas(1.7, [69, 72, 76, 75, 72, 69, 68, 64], 0.62, vibes, 0.38, 1.4)
place(mus, pad([m2f(n) for n in (44, 51, 56, 63)], 2.6, 0.3, R, att=0.05, rel=0.8, warm=1500), T["portal"] - 0.05, 0.5)
place(mus, pan(timpani(m2f(33), 0.6, R, dur=1.2), 0), T["portal"] - 0.05, 0.45)
notas(T["quem"], [64, 63, 60, 57], 0.3, vibes, 0.4, 1.4)
# o campo (9.95 - 14.4): brincadeira, maior
groove(9.95, 14.4, [Cc, Am, F, G], vel=0.6, mel=True)
sparkle(T["chutou"] + 0.05, (79, 84, 88, 91), 0.4, 0.06, glock, 1.0)
# o Pipo e o portal (14.4 - 20.75): tensão subindo; silêncio no tropeção; golpe no clarão
place(mus, pad([m2f(n) for n in (45, 52, 57)], 3.0, 0.25, R, att=0.6, rel=0.4, warm=800), 14.4, 0.45)
for i in range(int((T["tropecou"] - 15.4) / (beat / 2))):
    tb = 15.4 + i * beat / 2
    place(mus, pan(pluck(m2f(45 + (i % 2) * 7), 0.6, R, dur=0.2, bright=0.4), 0), tb, 0.45)
    if i % 2 == 0: place(mus, pan(timpani(m2f(33 + i // 4), 0.4 + 0.04 * i, R, dur=0.35), 0), tb, 0.4)
silence(T["tropecou"], 18.75, 0.05)
place(mus, pad([m2f(n) for n in (40, 47, 52, 56, 59)], 1.8, 0.35, R, att=0.02, rel=1.0, warm=1600), T["costas"], 0.6)
place(mus, pan(cymbal(0.5, R, dur=2.0), 0.1), T["costas"], 0.3)
# a culpa e a promessa (20.75 - 26.1): caixinha de música triste; acorde firme no "busco"
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 5.3, 0.22, R, att=0.8, rel=0.6, warm=800), 20.8, 0.45)
notas(21.0, [76, 74, 72, 71, 69, 72, 71, 69, 68], 0.55, musicbox, 0.45)
for n in (48, 55, 60, 64): place(mus, pan(brass(m2f(n), 1.4, 0.45, R, kind="horn"), (n - 56) / 20), T["busco"], 0.32)
place(mus, pan(timpani(m2f(36), 0.6, R, dur=1.2), 0), T["busco"], 0.45)
# a noite (26.1 - 31.95): caixinha lenta, mistério; sobe até ele entrar
place(mus, pad([m2f(n) for n in (50, 57, 62, 65)], 5.9, 0.24, R, att=0.6, rel=0.5, warm=900), 26.1, 0.45)
notas(26.3, [74, 77, 81, 77, 74, 72], 0.5, musicbox, 0.4)
notas(29.5, [69, 72, 76, 81, 84], 0.42, vibes, 0.4)
# o outro lado (31.95 - 41.25): dourado, quente, perfeito (maior, cheio de brilho)
sparkle(31.8, (84, 88, 91, 96, 100), 0.5, 0.07, glock, 1.8)
place(mus, pad([m2f(n) for n in (53, 60, 65, 69, 72)], 9.3, 0.28, R, att=0.4, rel=0.8, warm=2000), 31.95, 0.5)
groove(33.3, 41.25, [F, Cc, Dm, G], vel=0.5, mel=True, drums=False, tri=True, inst=vibes)
# o Pipo (41.25 - 46.1): o tema na caixinha, carinhoso
groove(41.25, 46.1, [Cc, Am, F, G], vel=0.45, mel=False, drums=False)
notas(41.4, [72, 74, 76, 79, 76, 74, 72, 69, 72], 0.45, musicbox, 0.5)
# a corrida e o pulo (46.1 - 48.75)
for i in range(int((48.55 - 46.2) / (beat / 4))):
    tb = 46.2 + i * beat / 4
    place(mus, pan(pluck(m2f(57 + (i % 12)), 0.55, R, dur=0.15, bright=0.7), 0.3 if i % 2 else -0.3), tb, 0.42)
    if i % 2 == 0: place(mus, pan(timpani(m2f(33 + i // 6), 0.5, R, dur=0.3), 0), tb, 0.42)
silence(48.55, 48.75, 0.03)
# de volta (48.75 - 60): manhã, esperança; fecha num acorde cheio
sparkle(48.75, (84, 88, 91, 96), 0.45, 0.07, glock, 1.5)
groove(49.2, 54.7, [Cc, G, Am, F], vel=0.45, mel=False, drums=False)
notas(51.3, [67, 72, 76, 74, 72, 71, 72], 0.5, vibes, 0.42)
groove(54.7, 57.6, [F, G, Cc, Cc], vel=0.6, mel=True, drums=True, tri=True)
fin = 57.6
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 2.0, 0.4, R, att=0.05, rel=1.0), fin, 0.7)
place(mus, pan(timpani(m2f(36), 0.7, R, dur=1.4), 0), fin, 0.55)
for i, n in enumerate((72, 76, 79, 84, 88)): place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), T["comenta"] + i * 0.06, 0.5)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
ar = np.zeros((2, N))       # sussurros e portal (com eco grande)
def bed(x, t0, t1, g, fin=0.4, fout=0.5, buf=None):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = min(ns(fin), n), min(ns(fout), n)
    e[:a] = np.linspace(0, 1, a); e[n - b:] *= np.linspace(1, 0, b)
    place(fx if buf is None else buf, x * e, t0, g)
def steps(t0, t1, rate, g, light=False):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12, p=0.0):
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), p), t0, g)
def kick(t0, g=0.5):
    """chute na bola: "pum" de couro"""
    n = ns(0.12); tt_ = np.arange(n) / SR
    x = np.sin(2 * np.pi * (180 + 120 * np.exp(-tt_ / 0.01)) * tt_) * np.exp(-tt_ / 0.03) + lp(colored(n, R, 0.3), 2500) * np.exp(-tt_ / 0.01) * 0.6
    place(fx, pan(x, 0), t0, g)
def chimes(t0, n=6, g=0.2, f=2400, step=0.03, buf=None):
    for i in range(n): place(fx if buf is None else buf, pan(clink(R, f0=f + 450 * i, dur=0.5, bright=1.4), R.uniform(-0.8, 0.8)), t0 + i * step, g)
def sussurro(t0, dur, g=1.0):
    """sussurros chamando o nome: ar soprado com formantes de vogal, em sílabas, girando de um lado pro outro"""
    for k in range(4):
        n = ns(dur); tt_ = np.arange(n) / SR
        rate = R.uniform(3.2, 4.6); ph = R.uniform(0, 6)
        sil = np.clip(np.sin(2 * np.pi * rate * tt_ + ph), 0, 1) ** 1.2
        env = sil * np.clip(tt_ / 0.3, 0, 1) * np.clip((dur - tt_) / 0.4, 0, 1)
        nz = colored(n, R, 0.0)
        f1, f2 = R.uniform(400, 700), R.uniform(1500, 2600)
        x = bp(nz, f1 * 0.8, f1 * 1.25) * 0.7 + bp(nz, f2 * 0.85, f2 * 1.2) + hp(nz, 5000) * 0.25
        x = x * env
        p = np.sin(2 * np.pi * 0.35 * tt_ + k * 1.6)
        lr = np.stack([x * np.sqrt(0.5 * (1 - p)), x * np.sqrt(0.5 * (1 + p))])
        place(ar, lr, t0 + R.uniform(0, 0.25), 0.22 * g)
def portal_abre(t0, g=1.0):
    n = ns(1.1); tt_ = np.arange(n) / SR
    f = 70 * (6.0 ** (tt_ / 1.1))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(tt_, [0, 0.15, 0.8, 1.1], [0, 1, 0.6, 0])
    x = x + bp(colored(n, R, 0.2), 300, 3000) * np.interp(tt_, [0, 0.2, 1.1], [0, 0.6, 0])
    place(ar, widen(x, R), t0, 0.35 * g)
    chimes(t0 + 0.25, 7, 0.07 * g, 2600, 0.05, ar)
def portal_fecha(t0, g=1.0):
    n = ns(0.6); tt_ = np.arange(n) / SR
    f = 500 * (0.15 ** (tt_ / 0.6))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(tt_, [0, 0.05, 0.6], [0, 1, 0])
    place(ar, widen(x, R), t0, 0.3 * g)
    place(ar, pan(clink(R, f0=2900, dur=0.6, bright=1.2), 0), t0 + 0.5, 0.25 * g)
def portal_zumbido(t0, t1, g=0.06):
    d = t1 - t0; n = ns(d); tt_ = np.arange(n) / SR
    x = np.sin(2 * np.pi * 82 * tt_) * 0.5 + np.sin(2 * np.pi * 123 * tt_ + np.sin(2 * np.pi * 0.5 * tt_)) * 0.35 + np.sin(2 * np.pi * 247 * tt_) * 0.15
    x = x * (1 + 0.25 * np.sin(2 * np.pi * 1.3 * tt_)) + bp(colored(n, R, 0.0), 1500, 6000) * 0.08 * (1 + np.sin(2 * np.pi * 0.9 * tt_))
    bed(widen(x, R), t0, t1, g, fin=0.3, fout=0.4)
def atravessa(t0):
    """o clarão: "vuuum" grande, brilho e eco"""
    place(ar, widen(whoosh(0.9, R, peak=0.35, f_lo=200, f_hi=5000, tail=0.4), R), t0 - 0.35, 0.6)
    n = ns(1.4); tt_ = np.arange(n) / SR
    place(ar, widen(np.sin(2 * np.pi * 55 * tt_) * np.exp(-tt_ / 0.4) + np.sin(2 * np.pi * 110 * tt_) * np.exp(-tt_ / 0.25) * 0.5, R), t0, 0.45)
    chimes(t0 + 0.05, 9, 0.09, 2200, 0.04, ar)

# --- ambiente
bed(bird_chirps(10.0, R, density=0.5), 1.6, 9.95, 0.18)
bed(breeze(10.0, R, level=0.5), 1.6, 9.95, 0.22)
bed(bird_chirps(11.0, R, density=0.4), 9.95, 20.75, 0.16)
bed(breeze(12.0, R, level=0.8, bright=1300), 9.95, 22.6, 0.28)          # o campo, vento aberto
bed(babble(4.5, R, 260, 1.3, rate=4.5, active=0.6), 9.95, 14.4, 0.03)    # longe, gente na arquibancada
bed(crickets(6.2, R, voices=3), 26.1, 31.95, 0.12, fin=0.8)              # a noite
bed(water_bed(17.0, R, close=0.4, slosh_rate=0.5), 31.95, 48.75, 0.1, fin=0.8)   # a fonte do outro lado
bed(bird_chirps(17.0, R, density=0.7), 31.95, 48.75, 0.2)
bed(babble(17.0, R, 180, 1.05, rate=3.8, active=0.55), 31.95, 48.75, 0.05, fin=0.8)
bed(bird_chirps(11.5, R, density=0.6), 48.75, 60.0, 0.2)                 # manhã
bed(breeze(11.5, R, level=0.45), 48.75, 60.0, 0.2)

# --- gancho: sussurros e o zumbido do portal
sussurro(0.0, 1.7, 0.9); portal_zumbido(0.0, 1.7, 0.05)
place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.25)
# --- a regra: a moça, os sussurros, o portal, ela foge
steps(1.7, 3.0, 2.0, 0.1, light=True)
sussurro(T["sussurros"] - 0.1, 2.4, 1.0)
portal_abre(T["portal"] - 0.1); portal_zumbido(T["portal"], 8.6, 0.06)
steps(T["foge"] + 0.15, 8.8, 5.0, 0.18)
portal_fecha(8.12)
# --- o campo: toques, o chutão, a bola quicando
for t0 in (10.2, 11.4, 12.3): kick(t0, 0.35)
kick(T["chutou"], 0.6)
place(fx, widen(whoosh(0.5, R, peak=0.25, f_lo=400, f_hi=2500, tail=0.15), R), T["chutou"] + 0.05, 0.2)
for k_, t0 in enumerate((13.9, 14.12, 14.28)): thud(t0, 0.3 - 0.08 * k_, 900, 0.06)
place(fx, pan(oof(R, kind="oof", base=330, scale=1.3), -0.3), 13.45, 0.3)             # o Juca: "ops"
steps(13.6, 15.35, 5.5, 0.18)
# --- o Pipo ouve o nome; o portal abre atrás; foge; pisa no cadarço; cai
sussurro(T["ouviu"] - 0.1, 1.3, 1.0)
portal_abre(16.35); portal_zumbido(16.45, 20.0, 0.07)
steps(T["fugiu"], 18.0, 2.4, 0.2)   # o Pipo corre até 18,0 s (TS no scene.ts) e pisa no cadarço
place(fx, pan(bp(colored(ns(0.25), R, 0.2), 1200, 6000) * np.hanning(ns(0.25)), 0), 18.0, 0.25)   # o cadarço esticando
thud(T["cadarco"] + 0.02, 0.25, 900, 0.05)
place(fx, pan(whoa(R, base=330, dur=0.7), 0), T["caiu"] - 0.05, 0.35)
atravessa(FLASHES[0])
portal_fecha(19.55)
# --- a culpa: o Juca corre e pega a bola
steps(20.75, 21.45, 5.0, 0.2)
thud(21.72, 0.15, 1200, 0.05)
# --- a promessa: o punho
place(fx, pan(bp(colored(ns(0.15), R, 0.2), 300, 1500) * np.hanning(ns(0.15)), 0), T["busco"] - 0.1, 0.2)
# --- a noite: sussurros chamam o Juca; o portal no quintal; o lápis; a porta; ele entra
sussurro(T["sussurros2"] - 0.15, 2.4, 1.1)
portal_abre(27.7, 0.8); portal_zumbido(27.8, 31.95, 0.06)
n = ns(0.8)
for k_ in range(3):
    t0 = 29.45 + k_ * 0.25
    place(fx, pan(hp(colored(ns(0.18), R, 0.6), 2500) * np.hanning(ns(0.18)), 0.2), t0, 0.12)        # lápis riscando
place(fx, pan(bp(colored(ns(0.3), R, 0.2), 800, 5000) * np.hanning(ns(0.3)), 0.2), 30.2, 0.18)      # dobra o papel
thud(30.55, 0.12, 1500, 0.04)
steps(30.8, 31.5, 2.2, 0.12, light=True)
atravessa(FLASHES[1])
# --- o outro lado: chega, gente rindo, as crianças, o pão
for t0 in (33.4, 36.8, 37.0): place(fx, pan(hurrah(R, R.uniform(260, 340), R.uniform(1.25, 1.4), kid=True), R.uniform(-0.6, 0.6)), t0, 0.08)
thud(37.95, 0.08, 1500, 0.04)
portal_zumbido(31.95, 48.75, 0.035)
# --- o Pipo: embaixadinha, a carta
for t0 in np.arange(41.3, 42.0, 1 / 1.8): kick(t0 + 0.27, 0.22)
place(fx, pan(bp(colored(ns(0.3), R, 0.2), 800, 5000) * np.hanning(ns(0.3)), 0.1), T["carta2"] - 0.1, 0.15)
place(fx, pan(bp(colored(ns(0.25), R, 0.2), 800, 5000) * np.hanning(ns(0.25)), -0.1), 44.75, 0.15)
# --- a corrida e o pulo
steps(46.55, 48.05, 5.5, 0.22)
place(fx, widen(babble(1.2, R, 200, 1.05, rate=5.0, active=0.9) * np.hanning(ns(1.2)), R), 46.7, 0.1)   # "ôôô!" do povo
place(fx, widen(whoosh(0.45, R, peak=0.25, f_lo=400, f_hi=3000, tail=0.15), R), 48.05, 0.25)
atravessa(FLASHES[2])
# --- de volta: cai no quintal, entrega a carta, o abraço; o portal fecha
thud(49.12, 0.45, 600, 0.14)
portal_zumbido(48.75, 56.9, 0.03)
steps(49.7, 50.0, 2.0, 0.1, light=True)
place(fx, pan(bp(colored(ns(0.25), R, 0.2), 800, 5000) * np.hanning(ns(0.25)), 0), 50.45, 0.15)
steps(51.25, 52.4, 2.0, 0.1, light=True)
thud(54.8, 0.12, 1200, 0.05)                                                   # a porta
steps(55.0, 56.25, 5.0, 0.2)
place(fx, widen(whoosh(0.3, R, peak=0.3, f_lo=300, f_hi=1500, tail=0.1), R), 56.2, 0.15)   # o abraço
portal_fecha(56.46, 0.8)

# sussurros e portal: eco grande
ir = make_ir(2.2, 7)
ar = hp(ar, 120)
fx += convolve_st(ar, ir)[:, :N] * 0.55 + ar * 0.8

# ------------------------------------------------------------------ reverb leve na música
ir = make_ir(1.4, 3)
mus = convolve_st(mus, ir)[:, :N] * 0.38 + mus * 0.75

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
    f.write("# O Portal — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("Sussurros: 0 s (gancho), 3,0 s (a moça), 15,4 s (o Pipo), 27,0 s (o Juca). Portal abre 5,2 / 16,4 / 27,7 s; fecha 8,1 / 19,6 / 56,5 s; clarões " + " / ".join(f"{x:.2f}".replace(".", ",") for x in FLASHES) + " s.\n")
print(open(os.path.join(OUT, "cues.md")).read())
