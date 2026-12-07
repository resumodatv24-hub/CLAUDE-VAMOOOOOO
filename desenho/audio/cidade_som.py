# Som da "Cidade dos sonhos" v3 (60 s): o Caio e a menina dos sonhos. Trilha original + efeitos sintetizados + voz.
# Uso: python cidade_som.py ../voz/cidade/voice_el.wav ../voz/cidade/words.json ../out/cidade/
# Os tempos T são da coreografia (scene.ts); o warp.json ao lado do words.json leva cada um pro tempo real do vídeo.
# A coreografia pula (as cenas novas moram em 100-135 s), então o mapa é por trecho, não um np.interp.
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, fades, place, pan, st, widen, make_ir, convolve_st, integrated, true_peak, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush
from sfx_gen import whoosh, bird_chirps, crickets, breeze, clink, creak, stroll_step, bubbles, hammer_hit

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(11)

# ------------------------------------------------------------------ tempos da imagem (= scene.ts)
T = dict(realidade=2.339, spin0=3.05, spin1=5.25, night=5.25, sonhou=6.339, menina=6.937, sonhos=7.534,
         day1=8.5, door1=8.95, out1=9.12, ela=10.754, love=11.82, lapse=12.55, oi=14.981, sunset=15.55, triste=18.352,
         clock=18.95, dusk=20.15, sumir=20.725, day2=21.95, door2=22.95, la2=25.756, burst=25.85, cross=25.95, arrive=28.15,
         sonhei=28.904, entendeu=31.486, merge0=33.5, sonho=34.263, plaza=34.95, final=37.6,
         # cenas novas da v3
         espelho=100.0, cabelo=100.05, oi_esp=100.7, rua=110.0, congela=111.25, corre=111.6, coluna=112.75, espia=113.0,
         insone=120.0, cansado=122.6, juntos=130.0, bolhaC=130.05, bolhaG=130.35, junta=131.55, uma=132.0, ultima=36.0)
FLASHES = [5.25, 8.5, 21.95]
GANCHO, COMENTA = 1.6, 55.1   # tempo real (= Cidade.tsx)

W = json.load(open(os.path.join(os.path.dirname(WORDS), "warp.json")))
VZ, GU = W["voz"], W["guia"]
def GW(t):
    """coreografia -> tempo real, trecho por trecho (os pulos do mapa são cortes)"""
    for i in range(1, len(VZ)):
        if VZ[i] - VZ[i - 1] < 0.01: continue
        if GU[i - 1] - 1e-6 <= t <= GU[i] + 1e-6:
            return VZ[i - 1] + (t - GU[i - 1]) / (GU[i] - GU[i - 1]) * (VZ[i] - VZ[i - 1])
    nxt = [(g, v) for v, g in zip(VZ, GU) if g >= t]   # buraco entre dois trechos: vai pro começo do seguinte
    return min(nxt)[1] if nxt else DUR
T0 = dict(T)
T = {k: GW(v) for k, v in T.items()}; T["end"] = DUR
T["ultima"] = max(v for v, g in zip(VZ, GU) if abs(g - 36.0) < 1e-6)   # a última frase (de volta à praça)
FLASHES = [GW(x) for x in FLASHES]

# ------------------------------------------------------------------ voz (Piper 22,05 kHz -> 48 kHz, sem efeito)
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
Cc, Am, F, G, Dm, E7, Bb = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59], [58, 62, 65]
MEL = [(0, 76, 1), (1, 79, 0.5), (1.5, 81, 0.5), (2, 79, 1), (3, 76, 1), (4, 74, 1), (5, 77, 0.5), (5.5, 76, 0.5), (6, 74, 1.5), (7.5, 72, 0.5)]

def groove(t0, t1, prog, vel=0.7, mel=True, horns=False, drums=True, tri=False, bpm=BPM):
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
                place(mus, pan(glock(m2f(m + (2 if rep % 2 and b >= 4 else 0)), 0.55 * vel, R, dur=1.2), 0.2), tb, 0.55)
            t += 8 * bt; rep += 1

def sparkle(t0, notes=(84, 88, 91, 96), g=0.6, step=0.05, inst=glock, dur=1.6):
    for i, n in enumerate(notes):
        place(mus, pan(inst(m2f(n), 0.6, R, dur=dur), 0.3 - 0.2 * i), t0 + i * step, g)

def cut_after(t, fade=0.25):
    a = ns(t); b = a + ns(fade)
    mus[:, a:b] *= np.linspace(1, 0, b - a); mus[:, b:] = 0

# gancho (0-1,6 s): o rosto do Caio passando do susto pro amor, com corações; acorde de "uau" e harpa
place(mus, pad([m2f(n) for n in (53, 60, 64, 69, 72)], 1.8, 0.35, R, att=0.03, rel=0.6), 0.0, 0.7)
sparkle(0.03, (77, 81, 84, 89), 0.5)
sparkle(0.75, (84, 81, 84, 88, 91), 0.45, 0.08, vibes, 1.0)
# A: abertura sonhadora na praça
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 71)], 2.6, 0.35, R, att=0.3, rel=0.8), GANCHO - 0.1, 0.8)
for i, n in enumerate([72, 76, 79, 83, 84, 83, 79, 76]):
    place(mus, pan(musicbox(m2f(n), 0.5, R), (i % 3 - 1) * 0.4), GANCHO + 0.02 + i * 0.26, 0.7)
sparkle(T["realidade"] - 0.03)
notes = list(range(60, 96, 2))
for i, n in enumerate(notes):
    u = i / len(notes)
    place(mus, pan(vibes(m2f(n), 0.4, R, dur=0.5), np.sin(i) * 0.4), T["spin0"] + 0.1 + 1.85 * (u ** 0.7), 0.5)
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], 2.3, 0.3, R, att=0.8, rel=0.4), T["spin0"], 0.6)
seg = mus.copy(); mus[:] = 0
mus[:, : ns(T["night"])] = seg[:, : ns(T["night"])]
mus[:, ns(T["night"]): ns(T["night"]) + ns(0.6)] = seg[:, ns(T["night"]): ns(T["night"]) + ns(0.6)] * np.linspace(1, 0, ns(0.6))

# B: noite, o sonho: canção de ninar em Fá (caixinha + pad), harpa de glock quando a menina aparece
nt = T["night"]
place(mus, pad([m2f(n) for n in (41, 53, 57, 60, 64)], T["day1"] - nt + 0.3, 0.3, R, att=0.6, rel=0.4, warm=800), nt, 0.7)
lull = [72, 69, 70, 72, 74, 72, 70, 69, 67, 69, 72, 77]
for i, n in enumerate(lull):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.4), 0.25 * np.sin(i)), nt + 0.15 + i * 0.27, 0.6)
for i, n in enumerate([65, 69, 72, 77, 81, 84, 89]):
    place(mus, pan(glock(m2f(n), 0.5, R, dur=1.4), -0.4 + 0.13 * i), T["menina"] - 0.05 + i * 0.045, 0.55)
place(mus, pan(vibes(m2f(77), 0.5, R, dur=1.8), 0), T["sonhos"], 0.5)

# C: primeiro dia, groove leve; acorde de "uau" quando ela aparece; o coração dele
groove(T["day1"] + 0.05, T["lapse"], [F, Dm, Bb, Cc], vel=0.5, mel=False)
place(mus, pad([m2f(n) for n in (53, 60, 64, 69, 72)], 1.6, 0.35, R, att=0.05, rel=0.9), T["ela"] - 0.05, 0.7)
sparkle(T["ela"] - 0.04, (77, 81, 84, 89), 0.5)
sparkle(T["love"], (84, 81, 84, 88, 91), 0.45, 0.08, vibes, 1.2)

# D: o dia passando depressa: pizzicato correndo, pelo espelho e pela rua, até ele congelar no meio da rua
for i in range(int((T["congela"] - T["lapse"]) / (beat / 4))):
    tb = T["lapse"] + i * beat / 4
    ch = [F, Dm, Bb, Cc][(i // 8) % 4]
    n = ch[i % 3] + (12 if i % 4 == 3 else 0)
    place(mus, pan(pluck(m2f(n), 0.5, R, dur=0.16, bright=0.7), 0.3 if i % 2 else -0.3), tb, 0.45)
    if i % 4 == 0: place(mus, pan(pluck(m2f(ch[0] - 24), 0.8, R, dur=0.3, bright=0.3), -0.1), tb, 0.8)
place(mus, pan(brass(m2f(48), 0.3, 0.5, R, kind="tuba", fall=-30), 0), T["oi"] + 0.25, 0.4)
place(mus, pan(glock(m2f(88), 0.45, R, dur=1.0), 0.3), T["oi_esp"], 0.45)              # o "oi" ensaiado no espelho
place(mus, pan(glock(m2f(91), 0.5, R, dur=1.4), 0), T["congela"], 0.5)                # congelou: uma nota só no ar
place(mus, pan(vibes(m2f(79), 0.35, R, dur=0.5), 0), T["congela"] + 0.12, 0.35)
place(mus, pan(brass(m2f(43), 0.45, 0.6, R, kind="tuba", fall=-40), 0), T["corre"], 0.5)   # e voltou correndo
for i, n in enumerate([84, 81, 79, 76, 74, 72, 69, 67, 65, 64, 62, 60]):
    place(mus, pan(pluck(m2f(n), 0.55, R, dur=0.14, bright=0.7), 0.3 if i % 2 else -0.3), T["corre"] + 0.05 + i * (T["coluna"] - T["corre"]) / 12, 0.5)
place(mus, pan(pluck(m2f(72), 0.5, R, dur=0.2, bright=0.6), 0.2), T["espia"], 0.45)    # espiando atrás da coluna
place(mus, pan(pluck(m2f(76), 0.5, R, dur=0.2, bright=0.6), 0.2), T["espia"] + 0.28, 0.45)

# E: pôr do sol, triste: Am - F - Dm - E, caixinha devagar
sd = T["sunset"]
for k, ch in enumerate([Am, F, Dm, E7]):
    place(mus, pad([m2f(n - 12) for n in ch] + [m2f(ch[0] - 24)], 0.95 * 2 + 0.3, 0.3, R, att=0.4, rel=0.5, warm=700), sd + k * 0.86 * 1.0, 0.55)
sad = [(0, 76), (0.43, 72), (0.86, 74), (1.29, 72), (1.72, 69), (2.15, 71), (2.58, 68), (3.1, 69)]
for d, n in sad:
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.6), 0.2), sd + 0.1 + d, 0.65)
place(mus, pad([m2f(n) for n in (45, 57, 60, 64)], 2.0, 0.3, R, att=0.5, rel=0.8, warm=600), GW(17.2), 0.5)
# F: anoitecendo; "ela ia sumir": brilho descendo devagar
place(mus, pad([m2f(n) for n in (40, 52, 55, 59, 64)], T["day2"] - T["clock"] + 0.2, 0.28, R, att=0.7, rel=0.3, warm=500), T["clock"], 0.55)
for i, n in enumerate([96, 93, 91, 88, 84, 81, 79, 76, 72]):
    place(mus, pan(glock(m2f(n), 0.4, R, dur=1.5), 0.5 - 0.12 * i), T["sumir"] - 0.1 + i * 0.13, 0.45)
for i, n in enumerate([69, 67, 64, 65, 64]):          # nem dormiu: caixinha devagar, quase parando
    place(mus, pan(musicbox(m2f(n), 0.35, R, dur=1.8), -0.2), T["insone"] + 0.3 + i * 0.78, 0.5)
cut_after(T["day2"] - 0.02, 0.05)

# G: dia seguinte, na ponta dos pés (pizzicato hesitante) até o "lá"
tip = [(0.25, 60), (0.55, 64), (1.0, 62), (1.3, 65), (1.9, 64), (2.2, 67), (2.75, 65), (3.05, 69)]
for d, n in tip:
    tb = T["day2"] + d
    place(mus, pan(pluck(m2f(n), 0.55, R, dur=0.22, bright=0.6), 0.25), tb, 0.55)
    place(mus, pan(pluck(m2f(n - 12), 0.4, R, dur=0.22, bright=0.4), -0.25), tb, 0.4)
place(mus, pad([m2f(n) for n in (48, 55, 62, 65)], 1.2, 0.22, R, att=0.6, rel=0.2), GW(24.0), 0.5)
# no "lá": acorde aberto de alegria, e o groove volta
place(mus, pad([m2f(n) for n in (53, 60, 65, 69, 72, 77)], 1.4, 0.4, R, att=0.03, rel=0.9), T["la2"] - 0.05, 0.75)
sparkle(T["la2"] - 0.05, (77, 81, 84, 89, 93), 0.55)
groove(T["burst"], T["merge0"], [F, Dm, Bb, Cc], vel=0.62, mel=True)
sparkle(T["sonhei"] - 0.02, (79, 84, 88, 91), 0.45, 0.06, vibes, 1.3)
sparkle(T["entendeu"] - 0.02, (81, 84, 89, 93), 0.45, 0.06, vibes, 1.3)
# H: os dois sonhos viram um: subida até o encontro + final completo
for i, n in enumerate(range(65, 89, 2)):
    place(mus, pan(vibes(m2f(n), 0.4, R, dur=0.6), np.sin(i) * 0.3), T["merge0"] + 0.05 + i * (T["sonho"] - T["merge0"] - 0.1) / 12, 0.5)
place(mus, pad([m2f(n) for n in (53, 60, 65, 69)], T["sonho"] - T["merge0"] + 0.2, 0.3, R, att=0.6, rel=0.1), T["merge0"], 0.55)
sparkle(T["sonho"] - 0.02, (77, 81, 84, 89, 93, 96), 0.6, 0.05)
place(mus, pan(timpani(m2f(41), 0.6, R, dur=1.6), 0), T["sonho"], 0.5)
groove(T["sonho"] + 0.1, T["juntos"] - 0.05, [F, Cc, Dm, Bb], vel=0.75, mel=True, horns=True, tri=False)
# de noite, os dois sonham juntos: a canção de ninar do primeiro sonho volta; as bolhas viram uma só
jt = T["juntos"]
place(mus, pad([m2f(n) for n in (41, 53, 57, 60, 64)], T["ultima"] - jt + 0.2, 0.3, R, att=0.4, rel=0.3, warm=900), jt, 0.65)
for i, n in enumerate([72, 69, 70, 72, 74, 72, 70, 69, 72, 77]):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.4), 0.25 * np.sin(i)), jt + 0.1 + i * 0.27, 0.6)
sparkle(T["uma"] - 0.02, (77, 81, 84, 89, 93, 96), 0.55, 0.05)
groove(T["ultima"], T["final"], [F, Cc, Dm, Bb], vel=0.85, mel=True, horns=True, tri=True)
for i, n in enumerate((72, 76, 79, 84, 88)):    # "Comenta sonho."
    place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), COMENTA + i * 0.06, 0.5)
fin = T["final"]
for n in (41, 53, 57, 60, 65):
    place(mus, pan(brass(m2f(n), 1.8, 0.55, R, kind="horn"), (n - 55) / 24), fin, 0.4)
place(mus, pad([m2f(n) for n in (41, 53, 60, 65, 69, 72)], 2.4, 0.4, R, att=0.05, rel=1.0), fin, 0.8)
sparkle(fin, (84, 89, 93, 96, 101), 0.55, 0.08, glock, 2.2)
place(mus, pan(timpani(m2f(29), 0.8, R, dur=2.4), 0), fin, 0.7)
place(mus, pan(triangle(0.5, R, dur=2.4), 0.5), fin, 0.6)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.4, fout=0.5):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = ns(fin), ns(fout)
    e[:a] = np.linspace(0, 1, a); e[-b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
def bloop(t0, f0=300, f1=1200, d=0.12, g=0.12, p=0.0):
    n = ns(d); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * tt / d) / SR) * np.exp(-tt / (d * 0.4))
    place(fx, pan(x, p), t0, g)
def chimes(t0, n=6, g=0.2, f=2400, step=0.03):
    for i in range(n): place(fx, pan(clink(R, f0=f + 450 * i, dur=0.3, bright=1.3), R.uniform(-0.8, 0.8)), t0 + i * step, g)
def steps(t0, t1, rate, g, light=False):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def heart_thump(t0, g=0.5):
    for d, a in ((0, 1.0), (0.2, 0.7)):
        place(fx, pan(timpani(m2f(33), a, R, dur=0.35), 0), t0 + d, g)

# ambiente: praça, quarto (grilos lá fora), rua de dia, pôr do sol, anoitecer
bed(bird_chirps(T["night"], R, density=0.45), GANCHO - 0.2, T["night"], 0.22); bed(breeze(T["night"], R, level=0.6), GANCHO - 0.2, T["night"], 0.35)
bed(crickets(T["day1"] - T["night"], R, voices=3), T["night"], T["day1"] + 0.2, 0.2)
bed(bird_chirps(T["clock"] - T["day1"], R, density=0.5), T["day1"], T["clock"], 0.22, fout=1.2)
bed(breeze(T["clock"] - T["day1"], R, level=0.6), T["day1"], T["clock"], 0.35)
bed(breeze(T["day2"] - T["clock"], R, level=0.8), T["clock"], T["day2"], 0.4)
bed(crickets(T["day2"] - T["dusk"], R, voices=4), T["dusk"] + 0.3, T["day2"], 0.3, fin=1.0)
bed(bird_chirps(T["juntos"] - T["day2"], R, density=0.55), T["day2"], T["juntos"] + 0.2, 0.22)
bed(breeze(T["juntos"] - T["day2"], R, level=0.6), T["day2"], T["juntos"] + 0.2, 0.35)
bed(crickets(T["ultima"] - T["juntos"], R, voices=3), T["juntos"], T["ultima"] + 0.2, 0.2)
bed(bird_chirps(T["end"] - T["ultima"], R, density=0.55), T["ultima"], T["end"], 0.22)
bed(breeze(T["end"] - T["ultima"], R, level=0.6), T["ultima"], T["end"], 0.35)
# abertura: bolhas subindo e estourando no "realidade"; relógio girando
# gancho: coração disparado, coraçõezinhos estourando; e o whoosh pra praça
heart_thump(0.35, 0.4); heart_thump(0.95, 0.45)
for i in range(6): bloop(0.8 + i * 0.12, 700, 1400, 0.06, 0.06, R.uniform(-0.6, 0.6))
place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.28)
for i in range(8): bloop(GANCHO + 0.1 + i * 0.12, 300 + 60 * i, 1200 + 60 * i, p=R.uniform(-0.6, 0.6))
chimes(T["realidade"], 6, 0.2)
ts, k = T["spin0"] + 0.05, 0
while ts < T["spin1"] - 0.25:
    place(fx, pan(clink(R, f0=1800 if k % 2 else 1400, dur=0.05), 0.1), ts, 0.25)
    ts += max(0.035, 0.22 * (1 - (ts - T["spin0"]) / 1.2)); k += 1
place(fx, widen(whoosh(2.0, R, peak=1.2, f_lo=200, f_hi=1800, tail=0.4), R), T["spin0"], 0.35)
for f in FLASHES: place(fx, widen(whoosh(0.6, R, peak=0.08, f_lo=600, f_hi=3500, tail=0.15), R), f - 0.08, 0.3)
# quarto: respiração de sono, bolinhas saindo da cabeça, a bolha abrindo, coraçõezinhos
for i in range(3):
    n = ns(1.0); tt = np.arange(n) / SR
    br = bp(colored(n, R, 0.3), 250, 1200) * np.sin(np.pi * np.clip(tt / 0.9, 0, 1)) ** 2
    place(fx, pan(br, -0.1), nt + 0.1 + i * 1.15, 0.08)
for i in range(3): bloop(T["sonhou"] - 0.2 + i * 0.13, 400 + 150 * i, 900 + 200 * i, 0.1, 0.12)
bloop(T["menina"] - 0.08, 250, 900, 0.25, 0.2)
chimes(T["menina"], 5, 0.12, 2800)
for i in range(4): bloop(T["sonhos"] + 0.15 + i * 0.16, 900, 1600, 0.07, 0.06, R.uniform(-0.5, 0.5))
# dia 1: porta abrindo, passos, espreguiçada; o coração dele
place(fx, pan(creak(0.55, R, rate0=90, rate1=150), 0.1), T["door1"], 0.35)
place(fx, pan(lp(colored(ns(0.1), R, 0.5), 700) * np.exp(-np.arange(ns(0.1)) / SR / 0.025), 0.1), T["door1"] - 0.03, 0.3)
steps(T["out1"] + 0.1, GW(10.15), 3.8, 0.25)
heart_thump(T["ela"] + 0.05, 0.35)
heart_thump(T["love"], 0.45); heart_thump(T["love"] + 0.5, 0.35)
for i in range(6): bloop(T["love"] + 0.1 + i * 0.13, 700, 1400, 0.06, 0.06, R.uniform(-0.6, 0.6))
# o dia passando depressa: gente passando zunindo, tique-taque rápido, passos dele indo e voltando
for i in range(9): place(fx, pan(whoosh(0.35, R, peak=0.12, f_lo=500, f_hi=2500, tail=0.1), R.uniform(-0.8, 0.8)), T["lapse"] + 0.15 + i * 0.33, 0.18)
tk = T["lapse"]
while tk < T["sunset"] - 0.05:
    place(fx, pan(clink(R, f0=1600, dur=0.04, bright=0.6), 0.3), tk, 0.08); tk += 0.125
steps(GW(12.6), GW(13.2), 4.5, 0.18); steps(GW(13.3), GW(13.6), 7.0, 0.2); steps(GW(13.65), GW(14.25), 4.5, 0.18)
place(fx, pan(whoosh(0.3, R, peak=0.1, f_lo=800, f_hi=3000, tail=0.08), -0.3), GW(13.25), 0.25)
# espelho: arruma o cabelo (duas escovadas) e treina o "oi"
for d in (0.0, 0.2):
    n = ns(0.18); tt_ = np.arange(n) / SR
    place(fx, pan(bp(colored(n, R, 0.4), 1500, 6000) * np.sin(np.pi * tt_ / 0.18) ** 2, 0.2), GW(100.1 + d), 0.12)
chimes(T["oi_esp"] + 0.05, 3, 0.07, 3200)
# rua: passos até o meio, congela (um pulinho), vira e volta correndo, derrapa atrás da coluna
steps(T["rua"] + 0.1, T["congela"] - 0.05, 2.5, 0.22)
place(fx, pan(timpani(m2f(45), 0.4, R, dur=0.25), 0), T["congela"] + 0.05, 0.25)
place(fx, pan(whoosh(0.4, R, peak=0.12, f_lo=700, f_hi=3200, tail=0.1), 0.2), T["corre"], 0.3)
steps(T["corre"] + 0.08, T["coluna"] - 0.05, 6.5, 0.24)
n = ns(0.25); tt_ = np.arange(n) / SR
place(fx, pan(bp(colored(n, R, 0.2), 900, 4000) * np.exp(-tt_ / 0.09), -0.3), T["coluna"] - 0.05, 0.2)
# nem dormiu: o despertador girando a noite inteira (tique-taque acelerando e freando), um suspiro cansado
k0 = 0
for j in range(1, 400):
    tc = 120.2 + 4.0 * j / 400
    u = min(1, max(0, (tc - 120.2) / 4.0)); k = int(u * u * (3 - 2 * u) * 7 * 8)
    if k > k0:
        place(fx, pan(clink(R, f0=1500 if k % 2 else 1150, dur=0.05, bright=0.7), -0.4), GW(tc), 0.16); k0 = k
n = ns(1.1); tt_ = np.arange(n) / SR
place(fx, pan(bp(colored(n, R, 0.2), 300, 1500) * np.sin(np.pi * np.clip(tt_ / 1.0, 0, 1)) ** 2, 0), T["cansado"], 0.11)
# pôr do sol: suspiro (vento), e o relógio tiquetaqueando alto
n = ns(1.0); tt_ = np.arange(n) / SR
place(fx, pan(bp(colored(n, R, 0.2), 300, 1500) * np.sin(np.pi * np.clip(tt_ / 0.9, 0, 1)) ** 2, 0), T["triste"], 0.1)
for k in range(5):
    place(fx, pan(clink(R, f0=1500 if k % 2 else 1150, dur=0.07, bright=0.7), 0), T["clock"] + k * 0.3, 0.3)
    place(fx, pan(lp(colored(ns(0.05), R, 0.5), 800) * np.exp(-np.arange(ns(0.05)) / SR / 0.01), 0), T["clock"] + k * 0.3, 0.2)
# ela ia sumir: brilho cintilando
bed(bubbles(1.6, R, 18, f_lo=1800, f_hi=5200, tau=(0.004, 0.012)), T["sumir"] - 0.1, T["day2"] - 0.05, 0.08, fin=0.3, fout=0.4)
# dia 2: porta rangendo devagar, o "lá", a porta batendo aberta, o pulo, os passos dela
place(fx, pan(creak(1.0, R, rate0=50, rate1=80, shape_pts=[(0, 0), (0.2, 1), (0.8, 0.9), (1, 0)]), 0.1), T["door2"] + 0.05, 0.4)
place(fx, pan(lp(colored(ns(0.12), R, 0.5), 700) * np.exp(-np.arange(ns(0.12)) / SR / 0.03), 0.1), T["burst"], 0.55)
place(fx, pan(creak(0.25, R, rate0=160, rate1=220), 0.1), T["burst"] - 0.02, 0.3)
n = ns(0.4); tt_ = np.arange(n) / SR
boing = np.sin(2 * np.pi * np.cumsum(220 + 140 * np.sin(tt_ * 40) * np.exp(-tt_ / 0.15) + 260 * tt_) / SR) * np.exp(-tt_ / 0.15)
place(fx, pan(boing, 0), T["burst"] + 0.05, 0.3)
for i in range(5): bloop(GW(26.1) + i * 0.13, 700, 1400, 0.06, 0.06, R.uniform(-0.6, 0.6))
steps(T["cross"], T["arrive"], 5.0, 0.16, light=True)
# as bolhas: abrindo (ela), abrindo (ele), juntando, e o "plim" do encontro
for t0 in (T["sonhei"], T["entendeu"]):
    bloop(t0 - 0.12, 260, 1000, 0.25, 0.2); chimes(t0, 4, 0.1, 3000)
place(fx, widen(whoosh(0.8, R, peak=0.6, f_lo=500, f_hi=2600, tail=0.1), R), T["sonho"] - 0.75, 0.3)
bloop(T["sonho"] - 0.05, 180, 700, 0.35, 0.3)
chimes(T["sonho"], 8, 0.18, 2600, 0.035)
for i in range(6): bloop(T["sonho"] + 0.2 + i * 0.13, 700, 1400, 0.06, 0.06, R.uniform(-0.6, 0.6))
# de noite: as duas bolhas saindo (dele e dela), juntando, e o "plim" do encontro
for t0 in (T["bolhaC"], T["bolhaG"]):
    bloop(t0, 260, 1000, 0.25, 0.18); chimes(t0 + 0.1, 3, 0.08, 3000)
place(fx, widen(whoosh(0.7, R, peak=0.5, f_lo=500, f_hi=2600, tail=0.1), R), T["uma"] - 0.6, 0.25)
bloop(T["uma"] - 0.05, 180, 700, 0.35, 0.28)
chimes(T["uma"], 8, 0.16, 2600, 0.035)
for i in range(6): bloop(T["uma"] + 0.2 + i * 0.13, 700, 1400, 0.06, 0.06, R.uniform(-0.6, 0.6))
# final na praça: passos dos dois, gente feliz, bolhas da cidade subindo de novo, brilhos
steps(T["plaza"] + 0.1, T["juntos"] - 0.1, 3.3, 0.12, light=True)
steps(T["ultima"] + 0.1, T["end"] - 1.0, 3.3, 0.12, light=True)
for i in range(10): bloop(GW(36.3 + i * 0.2), 300 + 50 * i, 1200 + 50 * i, 0.12, 0.08, R.uniform(-0.6, 0.6))
for i in range(9): place(fx, pan(clink(R, f0=2600 + 300 * (i % 5), dur=0.3, bright=1.2), R.uniform(-0.8, 0.8)), GW(36.2 + i * 0.4), 0.07)
chimes(COMENTA, 5, 0.1, 3000, 0.05)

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
# voz gravada tem picos altos: limitador leve na voz (5 ms de antecipação) antes de igualar o volume
from scipy.ndimage import minimum_filter1d, uniform_filter1d
def vlimit(x, ceil_db):
    for _ in range(3):
        g0 = dbg(-15.0 - integrated(st(x)))
        need = np.minimum(1.0, dbg(ceil_db) / (np.abs(x) * g0 + 1e-9))
        x = x * uniform_filter1d(minimum_filter1d(need, ns(0.012)), ns(0.006))
    return x
voice = vlimit(voice, -2.5)
V = st(voice) * dbg(-15.0 - integrated(st(voice)))
M = mus * dbg(-23.5 - integrated(mus)) * duck   # trilha um pouco acima do padrão (+3 dB)
X = fx * dbg(-27.5 - integrated(fx))           # efeitos
mix = V + M + X
lim = min(1.0, dbg(-1.2) / np.max(np.abs(mix)))
mix *= lim; V *= lim; M *= lim; X *= lim
fo = ns(0.6); mix[:, -fo:] *= np.linspace(1, 0, fo); M[:, -fo:] *= np.linspace(1, 0, fo); X[:, -fo:] *= np.linspace(1, 0, fo)
os.makedirs(OUT, exist_ok=True)
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), V); write_wav(os.path.join(OUT, "stem_music.wav"), M); write_wav(os.path.join(OUT, "stem_sfx.wav"), X)
with open(os.path.join(OUT, "cues.md"), "w") as f:
    f.write("# Cidade dos sonhos (v3, 60 s: o Caio e a menina) — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados no vídeo (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(V):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("| s (vídeo) | coreografia | som |\n|---|---|---|\n")
    f.write(f"| 0.00 | gancho | rosto do Caio, coração, harpa |\n")
    for k_, v_ in sorted(T.items(), key=lambda kv: kv[1]): f.write(f"| {v_:.2f} | {T0.get(k_, 0):.2f} | {k_} |\n")
    f.write(f"| {COMENTA:.2f} | - | Comenta sonho (arpejo de glock) |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(V), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
