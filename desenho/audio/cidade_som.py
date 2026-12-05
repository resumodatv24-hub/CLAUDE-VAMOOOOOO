# Som da "Cidade dos sonhos" (40 s): trilha original + efeitos sintetizados + voz, tudo por código.
# Uso: python cidade_som.py ../voz/voice_raw.wav ../voz/words.json ../out/cidade/
# Saída: mix.wav (48 kHz, 40,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, fades, place, pan, st, widen, make_ir, convolve_st, integrated, true_peak, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, snare
from sfx_gen import whoosh, bird_chirps, crickets, breeze, applause, hurrah, clink, hammer_hit

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 40.0
N = ns(DUR)
R = rng(7)

# ------------------------------------------------------------------ tempos da imagem (= scene.ts)
T = dict(realidade=2.31, spin0=3.05, spin1=5.15, baker=5.15, pao=7.72, janela=8.13, cida=8.75, dino=10.12, predio=11.0,
         leo=13.42, chovia=14.25, catch=16.35, jilo=18.16, night=18.8, parava=23.23, parou=24.14, day=24.9,
         se=26.25, nunca=28.57, golden=29.6, padeiro2=30.18, dino2=31.15, leo2=32.55, jilo2=33.75, final=34.35, end=40.0)
FLASHES = [5.15, 18.8, 24.9]

# ------------------------------------------------------------------ voz (Piper 22,05 kHz -> 48 kHz, sem efeito)
v, sr = read_wav(VOICE)
v = v[0]
v = signal.resample_poly(v, 320, 147)
voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
words = json.load(open(WORDS))

# ------------------------------------------------------------------ música
mus = np.zeros((2, N))
BPM = 112.0
beat = 60 / BPM
C, Am, F, G, Dm, E7 = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59]
PROG = [C, Am, F, G]
MEL = [  # (beat, semitone, length em beats) — tema de 2 compassos
    (0, 76, 1), (1, 79, 0.5), (1.5, 81, 0.5), (2, 79, 1), (3, 76, 1),
    (4, 74, 1), (5, 76, 0.5), (5.5, 77, 0.5), (6, 76, 1.5), (7.5, 72, 0.5),
]

def bar_chord(k):
    return PROG[k % 4]

def groove(t0, t1, vel=0.7, mel=True, horns=False, drums=True, tri=False):
    """tema saltitante entre t0 e t1"""
    k = 0
    t = t0
    while t < t1 - 0.05:
        ch = bar_chord(k)
        for b in range(4):
            tb = t + b * beat
            if tb >= t1: break
            if b in (0, 2):
                root = ch[0] - 24 + (7 if b == 2 else 0)
                place(mus, pan(pluck(m2f(root), 0.9 * vel, R, dur=0.5, bright=0.35), -0.1), tb, 0.9)
            else:
                for i, n in enumerate(ch):
                    place(mus, pan(pluck(m2f(n), 0.42 * vel, R, dur=0.28, bright=0.6), 0.25), tb + i * 0.006, 0.55)
                if drums: place(mus, pan(brush(0.35 * vel, R), 0.1), tb, 0.6)
            if drums and b in (0, 2): place(mus, pan(brush(0.22 * vel, R, dur=0.2), -0.2), tb, 0.4)
        if horns and k % 2 == 0:
            for i, n in enumerate(ch):
                place(mus, pan(brass(m2f(n), beat * 1.6, 0.45 * vel, R, kind="horn"), -0.3 + 0.3 * i), t + 2 * beat, 0.35)
        if tri: place(mus, pan(triangle(0.35 * vel, R, dur=1.2), 0.5), t, 0.5)
        k += 1
        t += 4 * beat
    if mel:
        t, rep = t0, 0
        while t < t1 - 0.05:
            for (b, m, L) in MEL:
                tb = t + b * beat
                if tb >= t1 - 0.05: break
                mm = m + (2 if rep % 2 else 0) * (1 if b >= 4 else 0)
                place(mus, pan(glock(m2f(mm), 0.55 * vel, R, dur=1.2), 0.2), tb, 0.55)
            t += 8 * beat; rep += 1

# A: abertura sonhadora (caixinha de música + pad)
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 71)], 3.4, 0.35, R, att=0.4, rel=0.8), 0.0, 0.8)
for i, n in enumerate([72, 76, 79, 83, 84, 83, 79, 76, 72, 76, 79, 84]):
    place(mus, pan(musicbox(m2f(n), 0.5, R), (i % 3 - 1) * 0.4), 0.05 + i * 0.24, 0.7)
# brilho no "realidade"
for i, n in enumerate([84, 88, 91, 96]):
    place(mus, pan(glock(m2f(n), 0.6, R, dur=1.6), 0.3 - 0.2 * i), T["realidade"] - 0.03 + i * 0.05, 0.6)
# o relógio girando: escala que acelera e sobe
tt0 = T["spin0"]
notes = list(range(60, 96, 2))
for i, n in enumerate(notes):
    u = i / len(notes)
    place(mus, pan(vibes(m2f(n), 0.4, R, dur=0.5), np.sin(i) * 0.4), tt0 + 0.1 + 1.85 * (u ** 0.7), 0.5)
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], 2.2, 0.3, R, att=0.8, rel=0.4), tt0, 0.6)
# B: tema (padeiro, dino, sorvete)
groove(T["baker"], T["night"] - 0.05, vel=0.75, mel=True)
# trombone triste no "jiló"
for i, (m, d) in enumerate([(55, 0.22), (54, 0.22), (53, 0.22), (52, 0.7)]):
    place(mus, pan(brass(m2f(m), d, 0.75, R, kind="tuba", fall=-60 if i == 3 else 0), 0), T["jilo"] + 0.02 + i * 0.24, 0.5)
# noite: canção de ninar (vibes + pad), devagar, para no "parou"
nt = T["night"]
place(mus, pad([m2f(n) for n in (45, 57, 60, 64)], T["parou"] - nt, 0.32, R, att=1.0, rel=0.05, warm=700), nt, 0.7)
lull = [76, 72, 74, 71, 72, 69, 71, 67, 69, 72, 76, 74]
for i, n in enumerate(lull):
    tb = nt + 0.2 + i * 0.42
    if tb > T["parava"] + 0.4: break
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.4), 0.2), tb, 0.7)
# o relógio desacelera: últimas notas espaçando
for i, d in enumerate([0.0, 0.25, 0.55, 0.9]):
    tb = T["parava"] + 0.45 + d
    if tb < T["parou"] - 0.05: place(mus, pan(musicbox(m2f(71 - 2 * i), 0.4, R, dur=0.8), 0.2), tb, 0.6)
# corta tudo no "parou" (fade de 30 ms)
cut = ns(T["parou"])
mus[:, cut: cut + ns(0.03)] *= np.linspace(1, 0, ns(0.03))
mus[:, cut + ns(0.03):] = 0
# C: dia seguinte, pizzicato curioso (Am - E7), clareia no "nunca"
t = T["day"] + 0.05
for k, ch in enumerate([Am, E7, Am, E7, Dm, E7]):
    for b in range(2):
        tb = t + (k * 2 + b) * beat * 0.5 * 2
        if tb > T["nunca"] - 0.1: break
        place(mus, pan(pluck(m2f(ch[0] - 12), 0.6, R, dur=0.25, bright=0.5), -0.2), tb, 0.6)
        place(mus, pan(pluck(m2f(ch[2] + (b * 3)), 0.45, R, dur=0.2, bright=0.7), 0.3), tb + beat * 0.5, 0.5)
for i, n in enumerate([72, 76, 79, 84, 88]):
    place(mus, pan(glock(m2f(n), 0.65, R, dur=1.4), 0.4 - 0.2 * i), T["nunca"] + i * 0.07, 0.6)
place(mus, pan(timpani(m2f(43), 0.6, R), 0), T["nunca"], 0.6)
# D: final feliz completo, acorde final segurando até o fim
groove(T["golden"], 36.9, vel=0.9, mel=True, horns=True, tri=True)
fin = 36.9
for n in (48, 60, 64, 67, 72):
    place(mus, pan(brass(m2f(n), 1.6, 0.55, R, kind="horn"), (n - 60) / 24), fin, 0.4)
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 3.0, 0.4, R, att=0.05, rel=1.2), fin, 0.8)
for i, n in enumerate([84, 88, 91, 96, 100]):
    place(mus, pan(glock(m2f(n), 0.55, R, dur=2.2), 0.4 - 0.2 * i), fin + i * 0.08, 0.6)
place(mus, pan(timpani(m2f(36), 0.8, R, dur=2.6), 0), fin, 0.7)
place(mus, pan(triangle(0.5, R, dur=2.5), 0.5), fin, 0.6)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.4, fout=0.5):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = ns(fin), ns(fout)
    e[:a] = np.linspace(0, 1, a); e[-b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
# ambiente: passarinhos e brisa de dia, grilos à noite
for (a, b) in [(0, T["night"]), (T["day"], T["end"])]:
    bed(bird_chirps(b - a, R, density=0.45), a, b, 0.22)
    bed(breeze(b - a, R, level=0.6), a, b, 0.35)
bed(crickets(T["day"] - T["night"], R, voices=4), T["night"], T["day"] + 0.3, 0.35)
# bolhas subindo ("bloop") e estourando no "realidade"
for i in range(10):
    tb = 0.5 + i * 0.17
    n = ns(0.12); tt = np.arange(n) / SR
    f = 300 + 900 * tt / 0.12 + 60 * i
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.05)
    place(fx, pan(x, R.uniform(-0.6, 0.6)), tb, 0.12)
for i in range(6):
    place(fx, pan(clink(R, f0=2400 + 500 * i, dur=0.25, bright=1.4), R.uniform(-0.8, 0.8)), T["realidade"] + i * 0.03, 0.2)
# relógio girando: tique-taque acelerando + vento
ts = T["spin0"] + 0.05
k = 0
while ts < T["spin1"] - 0.05:
    place(fx, pan(clink(R, f0=1800 if k % 2 else 1400, dur=0.05), 0.1), ts, 0.25)
    gap = max(0.035, 0.22 * (1 - (ts - T["spin0"]) / 1.2))
    ts += gap; k += 1
place(fx, widen(whoosh(2.0, R, peak=1.2, f_lo=200, f_hi=1800, tail=0.4), R), T["spin0"], 0.35)
# flashes (troca de lugar/tempo)
for f in FLASHES:
    place(fx, widen(whoosh(0.6, R, peak=0.08, f_lo=600, f_hi=3500, tail=0.15), R), f - 0.08, 0.3)
# padeiro voando, pão jogado e pego
place(fx, widen(whoosh(3.4, R, peak=1.6, f_lo=250, f_hi=1200, width=1.0, tail=0.8), R), T["baker"] + 0.1, 0.4)
place(fx, pan(whoosh(0.45, R, peak=0.12, f_lo=900, f_hi=2600, tail=0.1), 0.5), T["pao"] - 0.05, 0.35)
place(fx, pan(lp(colored(ns(0.08), R, 0.5), 900) * np.exp(-np.arange(ns(0.08)) / SR / 0.02), 0.6), T["janela"], 0.6)
# dinossauro: passos pesados + bufada carinhosa no "dinossauro"
for i in range(12):
    tb = T["cida"] + 0.25 + i * 0.67 * 0.5 / 0.75 * 0.75 * 1.33
    if tb > T["leo"] - 0.1: break
    place(fx, pan(timpani(m2f(31), 0.5, R, dur=0.6), 0.2), tb, 0.35)
n = ns(0.5); tt = np.arange(n) / SR
snort = bp(colored(n, R, 0.3), 200, 900) * np.exp(-((tt - 0.12) / 0.09) ** 2)
place(fx, pan(snort, 0.3), T["dino"] - 0.1, 0.8)
place(fx, widen(whoosh(0.7, R, peak=0.25, f_lo=300, f_hi=1400, tail=0.2), R), T["dino"] - 0.35, 0.3)
# sorvete caindo: assobios descendo + "splat"
for i in range(14):
    tb = T["chovia"] - 0.2 + i * 0.3
    if tb > T["jilo"] - 0.3: break
    n = ns(0.35); tt = np.arange(n) / SR
    f = 2200 - 1500 * tt / 0.35
    whis = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt / 0.05, 0, 1) * np.clip((0.35 - tt) / 0.05, 0, 1)
    place(fx, pan(whis, R.uniform(-0.6, 0.6)), tb, 0.05)
    m = ns(0.12); t2 = np.arange(m) / SR
    splat = lp(colored(m, R, 0.4), 1400) * np.exp(-t2 / 0.03)
    place(fx, pan(splat, R.uniform(-0.6, 0.6)), tb + 0.35, 0.45)
# a bola caindo na casquinha: "plop"
n = ns(0.15); tt = np.arange(n) / SR
plop = np.sin(2 * np.pi * np.cumsum(500 + 700 * tt / 0.15) / SR) * np.exp(-tt / 0.04)
place(fx, pan(plop, 0), T["catch"], 0.35)
# lambida e "eca" (tremidinha)
for i in range(3):
    place(fx, pan(bp(colored(ns(0.12), R, 0.2), 1500, 5000) * np.hanning(ns(0.12)), 0), 16.75 + i * 0.36, 0.08)
# noite: tique-taque do relógio desacelerando e o "TUNC" no "parou"
tk, k = T["night"] + 0.15, 0
while tk < T["parou"] - 0.02:
    slow = 1 + 3.0 * max(0, (tk - T["parava"]) / (T["parou"] - T["parava"]))
    place(fx, pan(clink(R, f0=1500 if k % 2 else 1150, dur=0.06, bright=0.7), 0), tk, 0.18)
    tk += 0.5 * slow; k += 1
place(fx, pan(hammer_hit(R, big=1.4), 0), T["parou"], 0.45)
place(fx, pan(timpani(m2f(31), 0.9, R, dur=1.6), 0), T["parou"], 0.4)
# seu Tião rindo: "boing"
n = ns(0.4); tt = np.arange(n) / SR
boing = np.sin(2 * np.pi * np.cumsum(180 + 120 * np.sin(tt * 40) * np.exp(-tt / 0.15) + 200 * tt) / SR) * np.exp(-tt / 0.15)
place(fx, pan(boing, 0), T["nunca"] + 0.02, 0.3)
# final: padeiro passando, gente vibrando, brilhos
place(fx, widen(whoosh(1.4, R, peak=0.6, f_lo=300, f_hi=1600, tail=0.3), R), T["padeiro2"] - 0.6, 0.45)
for i in range(6):
    place(fx, pan(hurrah(R, R.uniform(120, 230), R.uniform(0.95, 1.15), kid=i == 2), R.uniform(-0.7, 0.7)), T["final"] + 0.2 + i * 0.25, 0.08)
env = np.clip(np.linspace(0, 4, ns(4.5)), 0, 1) * np.clip(np.linspace(4.5, 0, ns(4.5)) / 1.5, 0, 1)
place(fx, applause(4.5, R, people=24, env=env), T["final"] + 0.4, 0.12)
for i in range(10):
    place(fx, pan(clink(R, f0=2600 + 300 * (i % 5), dur=0.3, bright=1.2), R.uniform(-0.8, 0.8)), 34.8 + i * 0.4, 0.07)

# ------------------------------------------------------------------ reverb leve na música
ir = make_ir(1.2, 3)
mus = convolve_st(mus, ir)[:, :N] * 0.35 + mus * 0.75

# ------------------------------------------------------------------ mix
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
vlufs = integrated(st(voice))
gv = dbg(-15.0 - vlufs)
V = st(voice) * gv
M = mus * dbg(-23.5 - integrated(mus)) * duck   # trilha um pouco acima do padrão (+3 dB)
X = fx * dbg(-27.5 - integrated(fx))           # efeitos
# final: música sem duck depois da última fala
mix = V + M + X
peak = np.max(np.abs(mix))
lim = min(1.0, dbg(-1.2) / peak)
mix *= lim; V *= lim; M *= lim; X *= lim
# fade final curtinho
fo = ns(0.6); mix[:, -fo:] *= np.linspace(1, 0, fo); M[:, -fo:] *= np.linspace(1, 0, fo); X[:, -fo:] *= np.linspace(1, 0, fo)
os.makedirs(OUT, exist_ok=True)
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), V); write_wav(os.path.join(OUT, "stem_music.wav"), M); write_wav(os.path.join(OUT, "stem_sfx.wav"), X)
with open(os.path.join(OUT, "cues.md"), "w") as f:
    f.write("# Cidade dos sonhos — som\n\nTudo original, sintetizado por código. Voz: Piper pt_BR (faber), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(V):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("| s | som |\n|---|---|\n")
    for k_, v_ in T.items(): f.write(f"| {v_:.2f} | {k_} |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(V), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
