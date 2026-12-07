# Som do "O amigo imaginário" (60 s). Trilha original + efeitos sintetizados + voz do ElevenLabs.
# Uso: python amigo_som.py ../voz/amigo/voice_el.wav ../voz/amigo/words.json ../out/amigo/
# Os tempos abaixo são os de scene.ts (warp.ts é a identidade: tempo da coreografia = tempo da voz).
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, cymbal
from sfx_gen import whoosh, breeze, bird_chirps, clink, creak, stroll_step, hurrah

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(47)

# ------------------------------------------------------------------ tempos (s, = scene.ts)
T = dict(amigos=1.18, verdade=3.0, gente=3.87, bicho=4.53, esquece=7.38, sumindo=8.98, adianta=11.08, velhinhos=12.52,
         nico=14.35, forte=16.66, cobertor=17.16, nunca=19.09, pensava=20.83, nada=22.25, umdia=23.13, mao=23.97,
         transparente=25.28, correu=26.57, braco=28.09, sumiu=28.43, ela=28.85, olhou=29.37, desmontar=31.05,
         entendeu=32.64, amigo=33.37, era=34.31, porisso=35.3, outros=36.22, pediu=37.84, gritou=38.25, nada2=38.66,
         entao=39.53, ideia=41.23, montou=41.73, deixou=43.17, carta=43.8, voltou=44.87, leu=45.37, lembrou=46.47,
         prometeu=47.19, esquecer=48.32, praca=49.65, finalmente=50.42, imaginou=51.04, saiu=52.36, hipo=53.0,
         mas=53.88, suficiente=54.6, comenta=57.0, hipo2=57.6)
SH = dict(praca=1.6, velhos=11.63, pega=14.18, forte=16.5, banco=18.53, acorda=23.13, rua=26.23, lia=28.85,
          desmonta=30.32, entende=32.11, memo=35.3, pede=37.42, ideia=39.53, monta=41.73, volta=44.45, promessa=47.0,
          tarde=49.5, hipo=52.36, abraco=53.88, fim=55.5)
REBUILD = [41.73, 42.15, 42.5, 43.0, 43.45, 43.95]   # pulos da montagem (cena 19), com fumacinha a partir do segundo

# ------------------------------------------------------------------ voz
v, sr = read_wav(VOICE)
v = v[0]
if sr != SR:
    from math import gcd
    g_ = gcd(SR, sr); v = signal.resample_poly(v, SR // g_, sr // g_)
voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
words = json.load(open(WORDS))

# ------------------------------------------------------------------ música (fá maior, leve e brincalhona)
mus = np.zeros((2, N))
F, Bb, C, Dm, Gm, Am, C7 = [53, 57, 60], [46, 50, 53], [48, 52, 55], [50, 53, 57], [43, 46, 50], [45, 48, 52], [48, 52, 58]
# o tema do amigo imaginário: 16 tempos
TUNE = [(0, 72, 1), (1, 77, 1), (2, 76, 0.5), (2.5, 77, 0.5), (3, 79, 1), (4, 81, 2), (6, 79, 1), (7, 77, 1),
        (8, 74, 1), (9, 76, 1), (10, 77, 1), (11, 72, 1), (12, 74, 0.5), (12.5, 76, 0.5), (13, 77, 3)]

def tune(t0, t1, bpm=100, g=0.5, inst=musicbox, detune=0.0, p=0.25, vel=0.5, shift=0):
    bt = 60 / bpm
    t = t0
    while t < t1 - 0.1:
        for (b, m, L) in TUNE:
            tb = t + b * bt
            if tb >= t1 - 0.1: return
            f = m2f(m + shift) * (1 + detune * R.uniform(-1, 1))
            place(mus, pan(inst(f, vel, R, dur=max(0.9, L * bt * 1.4)), p * np.sin(b)), tb, g)
        t += 16 * bt

def bounce(t0, t1, prog, bpm=100, g=0.45, vel=0.5):   # baixo no 1 e no 3, acorde no 2 e no 4 (pizzicato)
    bt = 60 / bpm
    k, t = 0, t0
    while t < t1 - 0.1:
        ch = prog[(k // 2) % len(prog)]
        place(mus, pan(pluck(m2f(ch[0] - 12 + (7 if k % 2 else 0)), 0.8 * vel, R, dur=0.5, bright=0.3), -0.15), t, g)
        if t + bt < t1:
            for i, n in enumerate(ch):
                place(mus, pan(pluck(m2f(n + 12), 0.3 * vel, R, dur=0.2, bright=0.5), 0.2), t + bt + i * 0.008, g * 0.6)
        k += 1; t += 2 * bt

def chord(t0, t1, notes, g, warm=900, att=0.6, rel=0.8, trem=None):
    tf = (lambda t: 0.8 + 0.2 * np.sin(2 * np.pi * trem * t)) if trem else None
    place(mus, pad([m2f(n) for n in notes], t1 - t0, 0.3, R, att=att, rel=rel, warm=warm, trem=tf), t0, g)

def chords(t0, t1, prog, per, g, warm=900):
    t, k = t0, 0
    while t < t1 - 0.05:
        e = min(t1, t + per); chord(t, e, prog[k % len(prog)], g, warm=warm, att=0.25, rel=0.35); t = e; k += 1

def arp(t0, notes, step, g, inst=glock, p=0.3, vel=0.5, dur=1.2):
    for i, n in enumerate(notes): place(mus, pan(inst(m2f(n), vel, R, dur=dur), p * np.sin(i * 1.3)), t0 + i * step, g)

def silence(t0, t1, fade=0.12):
    a, b = ns(t0), ns(t1); f = ns(fade)
    mus[:, max(0, a - f):a] *= np.linspace(1, 0, min(f, a))[None, :]
    mus[:, a:b] = 0

# A: gancho (0 - 1.6): o susto da mão transparente: brilho subindo e uma nota de vibrafone com tremolo
arp(0.0, (77, 81, 84, 89, 93), 0.06, 0.4, inst=vibes, vel=0.45, dur=1.4)
place(mus, pan(timpani(m2f(41), 0.5, R, dur=1.2), 0), 0.0, 0.35)
# B: a praça dos amigos imaginários (1.6 - 11.63): o tema na caixinha, baixo pulando
bounce(SH["praca"], SH["velhos"], [F, Bb, C, F], bpm=100, g=0.42)
tune(SH["praca"], T["esquece"], bpm=100, g=0.5)
arp(T["bicho"] - 0.05, (84, 88, 91), 0.08, 0.3)                      # o bicho rosa de chifrinho
# o bicho verde sumindo: a melodia vira menor e cai devagar
chords(T["esquece"], SH["velhos"], [Dm, Bb, Gm, C], 1.1, 0.35, warm=700)
for i, n in enumerate((81, 79, 77, 76, 74, 72, 69)):
    place(mus, pan(vibes(m2f(n), 0.35, R, dur=1.3), 0.3 * np.sin(i)), T["esquece"] + 0.2 + i * 0.52, 0.35 * (1 - i * 0.08))
# C: os velhinhos (11.63 - 14.18): tema devagar, quente; o pega-pega (14.18 - 16.5): rápido
chords(SH["velhos"], SH["pega"], [F, Am, Bb, C], 0.64, 0.3, warm=800)
tune(SH["velhos"] + 0.1, SH["pega"], bpm=90, g=0.4, inst=vibes, vel=0.4)
bounce(SH["pega"], SH["forte"], [F, C, Bb, C], bpm=130, g=0.42, vel=0.6)
tune(SH["pega"], SH["forte"], bpm=130, g=0.45, inst=glock, vel=0.45)
# D: dentro do forte (16.5 - 18.53): aconchego, caixinha sozinha + acorde quente
chord(SH["forte"], SH["banco"] + 0.3, [53, 57, 60, 64], 0.35, warm=600, att=0.5, rel=0.5)
tune(SH["forte"] + 0.05, SH["banco"], bpm=96, g=0.45, vel=0.45)
# E: ele nunca teve (18.53 - 23.13): pensativo, notas soltas; no "nada", um trombone murcho
chords(SH["banco"], T["nada"], [Dm, Bb, F, C], 1.15, 0.3, warm=700)
for i, n in enumerate((72, 74, 76, 74, 72, 69, 72, 74)):
    place(mus, pan(pluck(m2f(n), 0.45, R, dur=0.4, bright=0.35), 0.25 * np.sin(i)), T["pensava"] - 0.6 + i * 0.4, 0.4)
place(mus, pan(brass(m2f(46), 0.9, 0.6, R, kind="soft", fall=-5.0), 0), T["nada"] + 0.05, 0.4)
# F: um dia a mão transparente (23.13 - 26.23): mistério, vibrafone com tremolo; corre (26.23 - 28.85)
chord(SH["acorda"], SH["rua"], [50, 57, 62, 64], 0.35, warm=1000, att=0.8, rel=0.3, trem=5.0)
arp(T["mao"] - 0.05, (86, 84, 81, 79, 77), 0.11, 0.35, inst=vibes, vel=0.4, dur=1.6)
arp(T["transparente"] - 0.05, (77, 80, 84, 89), 0.07, 0.35, inst=vibes, vel=0.4, dur=1.8)
for i in range(int((SH["lia"] - SH["rua"]) / 0.15)):
    tb = SH["rua"] + i * 0.15
    ch = [Dm, Dm, Bb, C][(i // 4) % 4]
    place(mus, pan(pluck(m2f(ch[i % 3] + 12), 0.5, R, dur=0.12, bright=0.6), 0.3 if i % 2 else -0.3), tb, 0.38)
    if i % 4 == 0: place(mus, pan(timpani(m2f(38), 0.25 + 0.4 * i / 17, R, dur=0.4), 0), tb, 0.4)
arp(T["braco"] - 0.1, (93, 89, 86, 81, 77, 74), 0.06, 0.35, inst=vibes, vel=0.4)
# G: a Lia nem olha, desmonta o forte, ele entende (28.85 - 35.3): triste, em ré menor
silence(SH["lia"] - 0.02, SH["lia"] + 0.01, 0.06)
chords(SH["lia"], SH["entende"], [Dm, Gm, Dm, Am], 1.3, 0.32, warm=600)
for i, n in enumerate((74, 72, 69, 67, 65)): place(mus, pan(musicbox(m2f(n), 0.35, R, dur=1.6), 0.2), T["olhou"] + i * 0.55, 0.35)
chord(SH["entende"], SH["memo"], [38, 50, 57, 62], 0.38, warm=500, att=1.2, rel=0.4)
arp(T["entendeu"] - 0.03, (62, 65, 69, 74), 0.12, 0.38, inst=vibes, vel=0.45, dur=2.0)
place(mus, pan(timpani(m2f(38), 0.45, R, dur=1.8), 0), T["entendeu"] - 0.03, 0.35)
# H: lembrança em sépia (35.3 - 37.42): o tema desafinado, como disco velho
silence(SH["memo"] - 0.02, SH["memo"] + 0.01, 0.05)
chord(SH["memo"], SH["pede"], [50, 53, 57], 0.3, warm=400, att=0.4, rel=0.3)
tune(SH["memo"] + 0.05, SH["pede"], bpm=92, g=0.42, detune=0.012, vel=0.4, shift=-3)
# I: pediu, gritou, nada (37.42 - 39.53): o grito corta tudo, depois um sino só
chord(SH["pede"], T["gritou"], [50, 56, 62], 0.35, warm=700, att=0.3, rel=0.1, trem=6.0)
place(mus, pan(timpani(m2f(38), 0.7, R, dur=1.5), 0), T["gritou"] - 0.02, 0.45)
silence(T["gritou"] + 0.3, T["entao"] - 0.4, 0.3)
place(mus, pan(musicbox(m2f(74), 0.3, R, dur=2.2), 0.2), T["nada2"] + 0.25, 0.35)
# J: a ideia (39.53 - 41.73): sobe devagar até o "plim"; a montagem (41.73 - 44.45): pizzicato rápido, alegre
chord(SH["ideia"], T["ideia"], [41, 48, 53, 57], 0.28, warm=700, att=1.0, rel=0.1)
for i, n in enumerate((60, 62, 64, 65, 67, 69)): place(mus, pan(pluck(m2f(n), 0.4, R, dur=0.3, bright=0.4), 0.2 * np.sin(i)), T["entao"] + 0.3 + i * 0.22, 0.35)
arp(T["ideia"] - 0.04, (84, 89, 93, 96), 0.05, 0.5, vel=0.6, dur=1.6)
place(mus, pan(triangle(0.5, R, dur=1.6), 0.3), T["ideia"] - 0.04, 0.35)
bounce(SH["monta"], SH["volta"], [F, Bb, C, F], bpm=140, g=0.42, vel=0.6)
tune(SH["monta"], SH["volta"] - 0.1, bpm=140, g=0.45, inst=glock, vel=0.45)
# K: a Lia volta e lê (44.45 - 46.47): suspense calmo; lembrou: o tema inteiro, grande e quente; a promessa
chord(SH["volta"], T["lembrou"], [53, 57, 62, 65], 0.32, warm=800, att=0.4, rel=0.2)
for i, n in enumerate((72, 77, 76, 74)): place(mus, pan(musicbox(m2f(n), 0.35, R, dur=1.4), 0.2), T["leu"] - 0.1 + i * 0.27, 0.35)
arp(T["lembrou"] - 0.06, (77, 81, 84, 89, 93, 96), 0.05, 0.45, vel=0.55, dur=2.0)
place(mus, pan(cymbal(0.3, R, dur=2.4, bright=0.5), 0.1), T["lembrou"] - 0.06, 0.25)
chords(T["lembrou"], SH["tarde"], [F, Am, Bb, C], 0.75, 0.38, warm=1000)
bounce(T["lembrou"], SH["tarde"], [F, Am, Bb, C], bpm=96, g=0.4, vel=0.5)
tune(T["lembrou"] + 0.1, SH["tarde"], bpm=96, g=0.5, inst=vibes, vel=0.5)
# L: na praça no fim da tarde (49.5 - 52.36): ele imagina, pensa forte (notas subindo, tremolo)
chord(SH["tarde"], T["saiu"], [53, 57, 60, 65], 0.32, warm=800, att=0.6, rel=0.05)
for i, n in enumerate((65, 67, 69, 70, 72, 74, 76, 77)):
    place(mus, pan(pluck(m2f(n), 0.4 + 0.03 * i, R, dur=0.3, bright=0.4), 0.2 * np.sin(i)), T["finalmente"] + i * 0.24, 0.38)
silence(T["saiu"] - 0.05, T["saiu"] + 0.01, 0.05)
# M: puf, um hipopótamo (52.36): o tema na tuba, bobo; mas era o suficiente: tudo junto, feliz, até o fim
place(mus, pan(cymbal(0.35, R, dur=1.6, bright=0.7), 0.1), T["saiu"], 0.3)
for i, (n, L) in enumerate(((41, 0.25), (45, 0.25), (48, 0.5))):
    place(mus, pan(brass(m2f(n), L, 0.7, R, kind="tuba"), -0.1), T["hipo"] + 0.05 + (0, 0.27, 0.54)[i], 0.45)
chords(T["mas"], DUR, [F, Bb, C, F], 1.2, 0.36, warm=1100)
bounce(T["mas"], 59.0, [F, Bb, C, F], bpm=100, g=0.42, vel=0.55)
tune(T["mas"] + 0.05, 58.9, bpm=100, g=0.5, inst=glock, vel=0.45)
tune(T["mas"] + 0.05, 58.9, bpm=100, g=0.3, inst=musicbox, vel=0.45, shift=-12)
arp(T["comenta"] - 0.03, (81, 84, 89, 93), 0.06, 0.45, vel=0.55, dur=1.8)
for i, n in enumerate((53, 57, 60, 65)): place(mus, pan(pluck(m2f(n), 0.55, R, dur=1.2, bright=0.4), 0.15 * i - 0.2), 59.0 + i * 0.02, 0.45)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.3, fout=0.4):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = min(n, ns(fin)), min(n, ns(fout))
    e[:a] = np.linspace(0, 1, a); e[n - b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
def steps(t0, t1, rate, g, light=False, p=0.0):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, p + R.uniform(-0.15, 0.15)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12, p=0.0):   # almofada, bola, pé no chão
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), p), t0, g)
def sparkle(t0, d, g, n=10, lo=2400, hi=6000, p=0.0, up=None):   # brilhinhos (a mão ficando transparente, o braço sumindo)
    for i in range(n):
        u = i / max(1, n - 1)
        f = (lo + (hi - lo) * (u if up else 1 - u)) if up is not None else R.uniform(lo, hi)
        place(fx, pan(clink(R, f0=f, dur=0.25, bright=1.4), p + R.uniform(-0.5, 0.5)), t0 + u * d + R.uniform(0, 0.03), g * R.uniform(0.6, 1.0))
def puff(t0, g=0.4, big=False):   # fumacinha "puf"
    d = 0.5 if big else 0.25
    n = ns(d); tt = np.arange(n) / SR
    x = lp(colored(n, R, 0.8), 1600 if big else 2400) * np.exp(-tt / (d / 3)) * np.clip(tt / 0.006, 0, 1)
    x += np.sin(2 * np.pi * (180 if big else 320) * tt * np.exp(-tt * 6)) * np.exp(-tt / 0.06) * 0.6
    place(fx, widen(x, R), t0, g)
def cloth(t0, d=0.45, g=0.3, p=0.0):   # pano de cobertor passando
    n = ns(d); tt = np.arange(n) / SR
    e = np.sin(np.pi * tt / d) ** 1.5
    x = bp(colored(n, R, 0.6), 500, 3500) * e * (0.8 + 0.2 * np.sin(2 * np.pi * 23 * tt))
    place(fx, pan(x, p), t0, g)
def paper(t0, d=0.35, g=0.25, p=0.0):   # papel da carta
    n = ns(d); tt = np.arange(n) / SR
    crack = (R.random(n) < 0.004).astype(float) * R.uniform(-1, 1, n)
    x = hp(lp(crack + colored(n, R, 0.3) * 0.15, 7000), 1200) * np.sin(np.pi * tt / d)
    place(fx, pan(x, p), t0, g)
def pencil(t0, d, g=0.15):
    n = ns(d); tt = np.arange(n) / SR
    x = bp(colored(n, R, 0.4), 2500, 7000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.3 * tt)))
    place(fx, pan(x, 0.15), t0, g)
def boing(t0, g=0.35, f0=220, d=0.6):   # mola: o hipopótamo aterrissando
    n = ns(d); tt = np.arange(n) / SR
    f = f0 * (1 + 0.35 * np.exp(-tt / 0.15) * np.sin(2 * np.pi * 9 * tt))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / (d / 3))
    place(fx, pan(x, 0), t0, g)
def honk(t0, g=0.4):   # o hipopótamo "fala": um ronco grave, feliz, subindo
    n = ns(0.55); tt = np.arange(n) / SR
    f = 95 * (1 + 0.35 * np.clip(tt / 0.35, 0, 1)) * (1 + 0.02 * np.sin(2 * np.pi * 7 * tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 12)) * np.clip(tt / 0.03, 0, 1) * np.clip((0.55 - tt) / 0.12, 0, 1)
    x = bp(x, 150, 1800)
    place(fx, pan(x * 0.6, -0.1), t0, g)
def heart_pop(t0, g=0.18):
    for i, f in enumerate((1800, 2400)): place(fx, pan(clink(R, f0=f, dur=0.15, bright=1.0), 0.3 - 0.6 * i), t0 + 0.06 * i, g)
def door(t0, g=0.3): place(fx, pan(creak(0.6, R, rate0=120, rate1=170), -0.4), t0, g)

# ambiente: praça de dia (passarinhos, brisa, crianças longe); quartos (quase nada); fim da tarde (brisa, poucos passarinhos)
def outdoor(t0, t1, birds=0.5, kids=True):
    bed(bird_chirps(t1 - t0, R, density=birds), t0, t1, 0.18, fin=0.15, fout=0.15)
    bed(breeze(t1 - t0, R, level=0.5, bright=800), t0, t1, 0.25, fin=0.15, fout=0.15)
    if kids:
        for k in range(int((t1 - t0) / 2.2)):
            place(fx, pan(hurrah(R, R.uniform(260, 330), R.uniform(1.15, 1.3), kid=True), R.uniform(-0.7, 0.7)), t0 + 0.5 + k * 2.2 + R.uniform(0, 0.8), 0.05)
def room(t0, t1):
    n = ns(t1 - t0)
    bed(lp(colored(n, R, 1.5), 300) * 0.3, t0, t1, 0.12, fin=0.1, fout=0.1)
room(0.0, SH["praca"])
outdoor(SH["praca"], SH["forte"])
room(SH["forte"], SH["banco"])
outdoor(SH["banco"], SH["acorda"], kids=True)
room(SH["acorda"], SH["rua"])
outdoor(SH["rua"], SH["lia"], birds=0.4, kids=False)
room(SH["lia"], SH["memo"]); room(SH["pede"], SH["tarde"])
outdoor(SH["tarde"], DUR, birds=0.3, kids=True)

# o gancho: a mão brilhando
sparkle(0.05, 1.2, 0.22, n=8)
# a praça: o bicho rosa pulando; o bicho verde puxando a manga e sumindo
for k in range(3): thud(T["bicho"] + 0.2 + k * 0.38, 0.15, 900, 0.08, 0.3)
cloth(10.0, 0.3, 0.15, 0.2)
sparkle(10.8, 0.4, 0.25, n=10, up=True)
puff(11.05, 0.2)
# os velhinhos: o passarinho canta perto, a ovelha
bed(bird_chirps(1.6, R, density=1.2), 12.0, 13.6, 0.22, fin=0.05, fout=0.2)
# pega-pega: passos rápidos e risadinhas
steps(SH["pega"] + 0.1, SH["forte"] - 0.1, 5.5, 0.16, light=True)
for k in range(2): place(fx, pan(hurrah(R, R.uniform(280, 320), 1.25, kid=True), 0.3 - 0.6 * k), 15.2 + k * 0.6, 0.12)
# o forte: pano, almofada
cloth(SH["forte"] + 0.1, 0.5, 0.18); thud(T["cobertor"] + 0.2, 0.2, 500, 0.15)
# pensava... nada: fumacinha murcha
puff(T["nada"] - 0.05, 0.25)
# acorda: lençol mexendo, a mão transparente brilha
cloth(SH["acorda"] + 0.2, 0.6, 0.18)
sparkle(T["mao"], 1.3, 0.25, n=12)
sparkle(T["transparente"] - 0.1, 0.6, 0.2, n=6, up=True)
# a corrida: porta da rua, passos correndo, o braço sumindo
place(fx, pan(creak(0.3, R, rate0=160, rate1=220), -0.3), SH["rua"] + 0.05, 0.2)
steps(SH["rua"] + 0.15, SH["lia"] - 0.1, 6.0, 0.2)
sparkle(27.75, 0.7, 0.28, n=12, up=False)
# a Lia desmonta o forte: pano, almofadas caindo
for k, t0 in enumerate((31.1, 31.38, 31.65, 31.9, 32.15)):
    cloth(t0 - 0.1, 0.35, 0.25, 0.3 * np.sin(k)); thud(t0 + 0.18, 0.25, 550, 0.12, 0.3 * np.sin(k))
# lembrança: a bola quicando e passando pelo Nico
for k in range(4): thud(35.85 + k * 0.4, 0.3 - 0.04 * k, 1100, 0.07, -0.4 + 0.27 * k)
for k in range(2): place(fx, pan(hurrah(R, R.uniform(270, 320), 1.25, kid=True), 0.4 - 0.8 * k), 35.6 + k * 0.7, 0.08)
# o grito: eco no quarto
# a ideia: plim (na trilha); a montagem: fumacinhas a cada pulo, pano, almofada, o lápis, a carta presa
for k, t0 in enumerate(REBUILD):
    if k: puff(t0, 0.3)
    cloth(t0 + 0.05, 0.3, 0.2, 0.3 * np.sin(k)); thud(t0 + 0.25, 0.18, 550, 0.1)
pencil(43.05, 0.4, 0.15)
paper(T["carta"] - 0.05, 0.3, 0.25)
thud(T["carta"] + 0.1, 0.15, 1500, 0.04)
# a Lia volta: porta, passos, papel, ele volta a aparecer (brilho subindo)
door(SH["volta"] + 0.05, 0.28)
steps(SH["volta"] + 0.3, T["leu"] - 0.2, 2.2, 0.15, light=True)
paper(T["leu"], 0.4, 0.3)
sparkle(T["lembrou"] - 0.05, 0.9, 0.3, n=16, up=True)
# a promessa: coraçõezinhos
for k in range(4): heart_pop(47.3 + k * 0.55, 0.13)
# na praça: o puf grande, o hipopótamo cai, ronca; o abraço; os passos dele carregando o Nico
puff(T["saiu"], 0.6, big=True)
boing(T["saiu"] + 0.35, 0.35, 160)
thud(T["saiu"] + 0.35, 0.4, 250, 0.25)
honk(T["hipo"] + 0.9, 0.45)
for k in range(3): heart_pop(54.4 + k * 0.6, 0.13)
honk(55.0, 0.3)
tb = SH["fim"] + 0.3
while tb < 59.6:
    thud(tb, 0.22, 220, 0.18); tb += 0.75
steps(SH["fim"] + 0.5, 59.4, 1.8, 0.1, light=True)
honk(58.6, 0.3)

# ------------------------------------------------------------------ reverb (quarto pequeno, praça aberta)
mus = convolve_st(mus, make_ir(1.8, 3))[:, :N] * 0.4 + mus * 0.75
fx = convolve_st(fx, make_ir(1.0, 5))[:, :N] * 0.2 + fx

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
    f.write("# O amigo imaginário — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs (só ganho).\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("| s | palavra |\n|---|---|\n")
    for k_, v_ in T.items(): f.write(f"| {v_:.2f} | {k_} |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(Vv), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
