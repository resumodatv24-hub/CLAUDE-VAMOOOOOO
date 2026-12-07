# Som do "Menor a cada risada" (60 s): o Léo e o Bruno. Trilha original + efeitos sintetizados + voz do ElevenLabs.
# Uso: python encolhe_som.py ../voz/encolhe/voice_el.wav ../voz/encolhe/words.json ../out/encolhe/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
# v3 (regras atuais): os tempos abaixo são da coreografia (= T de scene.ts); place() e silence() passam pro tempo real
# da fala nova com warp.json (que fica do lado do words.json). Os primeiros 1,6 s são o gancho (rosto do Léo + título).
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, snare
from sfx_gen import whoosh, bird_chirps, breeze, clink, creak, stroll_step, bubbles, push_thump, vox, vowel_track, _track, hurrah, applause

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(23)

# ------------------------------------------------------------------ tempos da imagem (= scene.ts)
T = dict(ri=2.34, slip=2.2, centimetro=3.99, menor=4.72, leo=5.85, trinta=6.54, bruno=8.12, sempre=9.86, pop1=10.05, pop2=11.5,
         ate=12.0, alarme=14.05, porta=15.11, emperrou=16.19, lab=16.6, heat=18.6, esquentando=19.53, vent=20.6, so=22.32, duct=23.2,
         caiu=24.88, land=25.18, push=26.2, movia=28.2, porta2=29.09, detalhe=31.43, regra=32.45, nao=34.57, com=35.89,
         contou=37.28, boba=38.4, bruno4=39.77, leo3=40.53, cresceu=41.51, cento=43.19, tamanho=45.49, juntos=46.7,
         empurraram=47.65, burst=48.5, depois=49.4, trip=49.75, so2=53.13, com2=53.39, final=53.95, amigo=55.32, end=60.0)
FLASHES = [12.0, 49.4]
GANCHO, COMENTA = 1.6, 55.55   # tempo real (= Encolhe.tsx)
_wp = os.path.join(os.path.dirname(os.path.abspath(WORDS)), "warp.json")
W = json.load(open(_wp)) if os.path.exists(_wp) else {"guia": [0, DUR], "voz": [0, DUR]}
def GW(t): return float(np.interp(t, W["guia"], W["voz"]))    # coreografia -> tempo real
_place = place
def place(buf, x, t, gain=1.0): _place(buf, x, GW(t), gain)
LEO_POPS = [43.25 + 2.1 * k / 14 for k in range(14)]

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
BPM = 112.0
beat = 60 / BPM
Cc, Am, F, G, Dm, E7, Em = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 56, 59], [52, 55, 59]
MEL = [(0, 72, 1), (1, 74, 0.5), (1.5, 76, 0.5), (2, 79, 1), (3, 76, 1), (4, 74, 1), (5, 72, 0.5), (5.5, 74, 0.5), (6, 76, 1.5), (7.5, 67, 0.5)]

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

def silence(t0, t1, fade=0.15):
    a, b = ns(GW(t0)), ns(GW(t1))
    f = ns(fade)
    mus[:, a:a + f] *= np.linspace(1, 0, f)[None, :]
    mus[:, a + f:b] = 0

def trombone_fall(t0, n0=55, g=0.45):
    place(mus, pan(brass(m2f(n0), 0.7, 0.55, R, kind="tuba", fall=-40), 0), t0, g)

# A: a cidade (0 - 12): groove alegre, e "tromboninho" caindo cada vez que alguém encolhe
groove(0.0, T["ate"], [Cc, Am, F, G], vel=0.6, mel=True)
for t0 in (T["centimetro"], T["menor"], T["pop1"], T["pop2"]): trombone_fall(t0 - 0.02, 55 if t0 < 5 else 52)
sparkle(T["leo"] - 0.05, (79, 84, 88), 0.4, 0.06, vibes, 1.0)
place(mus, pan(brass(m2f(43), 0.5, 0.6, R, kind="tuba"), 0), T["bruno"] - 0.05, 0.5)   # o valentão chega
place(mus, pan(brass(m2f(41), 0.5, 0.6, R, kind="tuba"), 0), T["bruno"] + 0.5, 0.45)
# B: o teste de incêndio: suspense (12 - 23)
silence(T["ate"] - 0.1, T["ate"] + 0.01, 0.1)
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], T["alarme"] - T["ate"] + 0.2, 0.3, R, att=0.4, rel=0.2, warm=700), T["ate"], 0.6)
for i in range(int((T["duct"] - T["alarme"]) / (beat / 2))):   # pizzicato correndo em lá menor
    tb = T["alarme"] + i * beat / 2
    ch = [Am, Dm, E7, Am][(i // 8) % 4]
    place(mus, pan(pluck(m2f(ch[i % 3]), 0.5, R, dur=0.18, bright=0.6), 0.3 if i % 2 else -0.3), tb, 0.45)
    if i % 4 == 0: place(mus, pan(timpani(m2f(ch[0] - 24), 0.5, R, dur=0.4), 0), tb, 0.45)
place(mus, pad([m2f(n) for n in (40, 52, 55, 59, 64)], T["duct"] - T["heat"], 0.25, R, att=1.0, rel=0.3, warm=500), T["heat"], 0.5)
sparkle(T["so"] - 0.03, (76, 81, 84), 0.5, 0.07, vibes, 1.1)
# C: o cano e o laboratório: mistério leve (23 - 31.4)
for i, n in enumerate([69, 72, 76, 74, 72, 69, 71, 72, 76, 79, 77, 76]):
    place(mus, pan(musicbox(m2f(n), 0.4, R, dur=1.0), 0.3 * np.sin(i)), T["duct"] + 0.05 + i * 0.26, 0.5)
place(mus, pad([m2f(n) for n in (45, 57, 60, 64)], 3.0, 0.25, R, att=0.4, rel=0.4, warm=600), T["land"], 0.5)
for k in range(6):   # esforço empurrando a porta: notas subindo, sem resolver
    place(mus, pan(pluck(m2f(57 + k), 0.6, R, dur=0.4, bright=0.5), 0), T["push"] + 0.3 + k * 0.33, 0.45)
trombone_fall(T["porta2"], 50, 0.4)
place(mus, pad([m2f(n) for n in (41, 53, 57, 60)], 2.3, 0.22, R, att=0.6, rel=0.3, warm=500), T["porta2"] + 0.3, 0.5)
# D: a ideia (31.4) e as duas bolhas
sparkle(T["detalhe"] - 0.02, (84, 88, 91, 96, 100), 0.6, 0.04)
place(mus, pan(triangle(0.5, R, dur=1.4), 0.4), T["detalhe"], 0.4)
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], T["nao"] - T["regra"], 0.25, R, att=0.3, rel=0.2, warm=700), T["regra"], 0.5)
for t0 in np.arange(T["regra"] + 0.3, T["nao"] - 0.2, 0.71): trombone_fall(t0, 50, 0.22)    # "rir de você": encolhe
place(mus, pad([m2f(n) for n in (53, 60, 65, 69, 72)], T["contou"] - T["nao"], 0.3, R, att=0.2, rel=0.4), T["nao"], 0.55)
for i, n in enumerate(range(65, 89, 3)): place(mus, pan(vibes(m2f(n), 0.4, R, dur=0.6), np.sin(i) * 0.3), T["nao"] + 0.1 + i * 0.16, 0.45)
sparkle(T["com"] - 0.03, (77, 81, 84, 89, 93), 0.55)
# E: a piada (36.5 - 39.7): bumbo de piada, segurando a risada
groove(36.6, T["bruno4"] - 0.05, [F, G, Em, Am], vel=0.45, mel=False, drums=True)
place(mus, pan(snare(0.6, R), 0), T["boba"] + 0.25, 0.4); place(mus, pan(snare(0.5, R), 0), T["boba"] + 0.4, 0.35)
place(mus, pan(triangle(0.6, R, dur=1.0), 0.3), T["boba"] + 0.55, 0.35)
silence(T["bruno4"] - 0.12, T["bruno4"] + 0.01, 0.1)
# F: a risada junto, o crescimento (39.8 - 46.7): groove alegre, escala subindo a cada pulinho
groove(T["bruno4"], T["juntos"], [Cc, Am, F, G], vel=0.75, mel=True, tri=True)
sparkle(T["cresceu"] - 0.02, (84, 88, 91), 0.55, 0.05)
for i, t0 in enumerate(LEO_POPS): place(mus, pan(vibes(m2f(60 + 2 * i), 0.45, R, dur=0.5), 0.3 * np.sin(i)), t0, 0.5)
# G: empurram juntos (46.7 - 48.5): tambor crescendo; a porta abre: fanfarra
for k in range(int((T["burst"] - T["juntos"]) / (beat / 2))):
    place(mus, pan(timpani(m2f(41), 0.3 + 0.5 * k / 12, R, dur=0.4), 0), T["juntos"] + k * beat / 2, 0.45)
silence(T["burst"] - 0.02, T["burst"] + 0.01, 0.02)
for n in (48, 60, 64, 67, 72):
    place(mus, pan(brass(m2f(n), 1.2, 0.6, R, kind="horn"), (n - 60) / 24), T["burst"], 0.4)
sparkle(T["burst"], (84, 88, 91, 96, 100), 0.6, 0.04)
place(mus, pan(timpani(m2f(36), 0.8, R, dur=1.6), 0), T["burst"], 0.6)
# H: no pátio (49.4 - 53.1): calmo, "ninguém riu"; "só com" e o final feliz
place(mus, pad([m2f(n) for n in (48, 55, 60, 64, 67)], T["so2"] - T["depois"], 0.3, R, att=0.5, rel=0.3), T["depois"], 0.6)
for i, n in enumerate([72, 71, 72, 74, 76, 74, 72, 67, 69, 72, 74, 76]):
    place(mus, pan(musicbox(m2f(n), 0.45, R, dur=1.2), 0.25 * np.sin(i)), T["depois"] + 0.1 + i * 0.3, 0.55)
sparkle(T["so2"] - 0.02, (79, 84, 88, 91, 96), 0.6, 0.05)
groove(T["com2"], 58.6, [Cc, G, Am, F], vel=0.85, mel=True, horns=True, tri=True)
sparkle(T["amigo"], (84, 88, 91, 96), 0.55, 0.06, vibes, 1.4)
fin = 58.6
for n in (48, 60, 64, 67, 72):
    place(mus, pan(brass(m2f(n), 1.4, 0.55, R, kind="horn"), (n - 60) / 24), fin, 0.4)
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 1.4, 0.4, R, att=0.05, rel=0.9), fin, 0.8)
sparkle(fin, (84, 88, 91, 96, 100), 0.55, 0.08, glock, 1.4)
place(mus, pan(timpani(m2f(36), 0.8, R, dur=1.4), 0), fin, 0.7)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.4, fout=0.5):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = ns(fin), ns(fout)
    e[:a] = np.linspace(0, 1, a); e[-b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
def sweep(t0, f0, f1, d, g, p=0.0, shape=0.4):
    n = ns(d); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (tt / d)) / SR) * np.exp(-tt / (d * shape))
    place(fx, pan(x, p), t0, g)
def shrink(t0, g=0.35): sweep(t0, 900, 180, 0.32, g)        # "bloop" de encolher
def grow(t0, g=0.3, f0=300): sweep(t0, f0, f0 * 3.2, 0.18, g, shape=0.6)
def chimes(t0, n=6, g=0.2, f=2400, step=0.03):
    for i in range(n): place(fx, pan(clink(R, f0=f + 450 * i, dur=0.3, bright=1.3), R.uniform(-0.8, 0.8)), t0 + i * step, g)
def steps(t0, t1, rate, g, light=False):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12):
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), 0), t0, g)
# risada sintetizada (sem palavras): "ha-ha-ha" em vogal aberta, pitch caindo
def laugh(t0, dur, base, g, scale=1.0, p=0.0, rate=6.5):
    n = ns(dur); t = np.arange(n) / SR
    k = np.floor(t * rate); ph = t * rate - k
    amp = np.clip(np.sin(np.pi * np.clip(ph / 0.65, 0, 1)), 0, 1) ** 1.5 * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.2, 0, 1)
    f0 = base * (1.25 - 0.25 * t / dur) * (1 + 0.08 * np.sin(np.pi * ph))
    forms = vowel_track(n, [(0, "a"), (dur, "A")])
    place(fx, pan(vox(f0, forms, amp, R, scale, tilt=0.95, breath=0.45), p), t0, g)
def kids_laugh(t0, dur, n, g, spread=0.7):
    for i in range(n): laugh(t0 + R.uniform(0, 0.15), dur * R.uniform(0.8, 1.0), R.uniform(240, 330), g, R.uniform(1.15, 1.3), R.uniform(-spread, spread), R.uniform(5.5, 7.5))
def alarm(t0, t1, g):
    n = ns(t1 - t0); t = np.arange(n) / SR
    ring = np.sign(np.sin(2 * np.pi * 950 * t)) * 0.3 + np.sin(2 * np.pi * 1900 * t) * 0.3
    am = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 18 * t))
    x = bp(ring * am, 600, 4000) * np.clip(t / 0.03, 0, 1) * np.clip((t1 - t0 - t) / 0.2, 0, 1)
    place(fx, pan(x, -0.1), t0, g)

# ambiente: rua/pátio de dia (passarinhos, vento), corredor (sala vazia), laboratório (borbulhas)
bed(bird_chirps(T["ate"], R, density=0.5), 0, T["alarme"], 0.22); bed(breeze(T["alarme"], R, level=0.6), 0, T["alarme"], 0.3)
bed(bubbles(T["juntos"] - T["lab"], R, 5, f_lo=500, f_hi=1800), T["lab"], T["burst"], 0.06, fin=1.0)
bed(bird_chirps(T["end"] - T["depois"], R, density=0.5), T["depois"], T["end"], 0.22)
bed(breeze(T["end"] - T["depois"], R, level=0.6), T["depois"], T["end"], 0.3)
for f in FLASHES: place(fx, widen(whoosh(0.6, R, peak=0.08, f_lo=600, f_hi=3500, tail=0.15), R), f - 0.08, 0.3)
# o homem escorrega, as crianças riem, ele encolhe
sweep(T["slip"], 400, 1400, 0.25, 0.25, shape=0.8)
thud(T["ri"] - 0.02, 0.6, 500, 0.18)
kids_laugh(T["ri"], 2.4, 2, 0.35)
for t0 in (T["centimetro"], T["menor"]): shrink(t0)
steps(5.15, 5.6, 4.0, 0.08, light=True)
# o Bruno chega, ri do Léo; o Léo encolhe
steps(7.5, 8.35, 2.6, 0.2)
laugh(T["sempre"] - 0.05, 2.1, 150, 0.4, 1.05, 0.1, 5.5)
kids_laugh(T["sempre"] + 0.2, 1.8, 2, 0.25)
for t0 in (T["pop1"], T["pop2"]): shrink(t0, 0.3)
# o sino do alarme, correria, a porta batendo e emperrando
alarm(T["alarme"] + 0.1, T["vent"], 0.32)
steps(15.0, 16.4, 9.0, 0.18)
place(fx, pan(creak(0.12, R, rate0=180, rate1=240), 0.1), T["porta"] - 0.1, 0.3)
thud(T["porta"], 0.9, 900, 0.2)
for k in range(4): place(fx, pan(push_thump(R), 0), T["emperrou"] + k * 0.24, 0.35)
for k in range(6): place(fx, pan(push_thump(R), 0), 16.75 + k * 0.42, 0.4)
place(fx, pan(clink(R, f0=900, dur=0.08, bright=0.5), 0.2), T["emperrou"] + 0.05, 0.25)
# calor: o aquecedor zumbindo, o termômetro subindo (assovio)
n = ns(T["juntos"] - T["heat"]); tt = np.arange(n) / SR
hum = (np.sin(2 * np.pi * 120 * tt) * 0.5 + np.sin(2 * np.pi * 240 * tt) * 0.3) * np.clip(tt / 1.5, 0, 1)
bed(hum, T["heat"], T["burst"], 0.06, fin=1.5)
sweep(T["esquentando"] - 0.4, 500, 1500, 1.0, 0.12, shape=1.5)
# o cano: menino tentando (batida de cabeça), o Léo entrando, os passos de metal, a grade caindo, o pouso
thud(21.15, 0.35, 600, 0.1)
for k in range(7): place(fx, pan(clink(R, f0=700 + 80 * (k % 2), dur=0.08, bright=0.4), 0), T["duct"] + 0.1 + k * 0.21, 0.18)
place(fx, pan(clink(R, f0=1100, dur=0.25, bright=0.8), -0.2), T["caiu"] - 0.05, 0.45)
place(fx, widen(whoosh(0.35, R, peak=0.25, f_lo=500, f_hi=2500, tail=0.1), R), T["caiu"], 0.3)
place(fx, pan(clink(R, f0=850, dur=0.3, bright=0.9), 0.2), 25.12, 0.45)
thud(T["land"], 0.4, 1200, 0.08)
# o Léo empurrando: esforço e escorregão
for k in range(9): place(fx, pan(hp(stroll_step(R, scuff=0.9), 600), 0), T["push"] + 0.2 + k * 0.31, 0.12)
sweep(T["porta2"] - 0.1, 600, 200, 0.4, 0.2, shape=1.0); thud(T["porta2"] + 0.2, 0.25, 900, 0.08)
# a ideia: "plim"
chimes(T["detalhe"], 5, 0.18, 2800)
# as bolhas abrindo
for t0 in (T["regra"], T["nao"]): sweep(t0 - 0.1, 260, 1000, 0.25, 0.18, shape=0.6); chimes(t0, 3, 0.08, 3000)
for t0 in np.arange(T["regra"] + 0.3, T["nao"] - 0.2, 0.71): shrink(t0, 0.12)
for t0 in np.arange(T["nao"] + 0.3, T["contou"] - 0.2, 0.9): grow(t0, 0.12)
place(fx, pan(clink(R, f0=1800, dur=0.2, bright=1.0), 0.3), T["com"], 0.3); sweep(T["com"], 900, 300, 0.12, 0.25)   # a bolha do "de" estoura
# a piada: o Bruno segurando (prrr), depois explode de rir; o Léo ri junto
n = ns(1.2); tt = np.arange(n) / SR
prr = bp(colored(n, R, 0.3), 200, 900) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 24 * tt))) * np.clip(tt / 0.1, 0, 1) * np.clip((1.2 - tt) / 0.1, 0, 1)
place(fx, pan(prr, 0.15), T["boba"] + 0.1, 0.12)
laugh(T["bruno4"], 4.0, 145, 0.45, 1.05, 0.2, 5.5)
laugh(T["leo3"], 3.5, 260, 0.38, 1.2, -0.2, 6.8)
grow(T["cresceu"], 0.35)
laugh(43.0, 3.6, 150, 0.32, 1.05, 0.2, 5.5); laugh(43.1, 3.5, 230, 0.3, 1.18, -0.2, 6.5)
for i, t0 in enumerate(LEO_POPS): grow(t0, 0.18, 300 + 25 * i)
# os dois empurrando: tranco, a porta cedendo, abrindo de uma vez; vivas no corredor
for k in range(5): place(fx, pan(push_thump(R), 0), T["juntos"] + 0.3 + k * 0.35, 0.45)
place(fx, pan(creak(0.5, R, rate0=60, rate1=140), 0), 47.95, 0.4)
thud(T["burst"], 1.0, 1000, 0.25); place(fx, widen(whoosh(0.5, R, peak=0.2, f_lo=300, f_hi=2500, tail=0.2), R), T["burst"] - 0.05, 0.4)
for i in range(6): place(fx, pan(hurrah(R, R.uniform(240, 320), R.uniform(1.15, 1.3), kid=True), R.uniform(-0.7, 0.7)), T["burst"] + 0.1 + R.uniform(0, 0.3), 0.22)
bed(applause(1.2, R, people=12), T["burst"] + 0.1, T["depois"], 0.25, fin=0.1, fout=0.3)
# no pátio: passos, tropeço, bandeja caindo; ninguém ri; "só com": todo mundo rindo junto
steps(49.4, T["trip"], 4.0, 0.15, light=True)
thud(50.0, 0.5, 600, 0.15)
place(fx, pan(clink(R, f0=1300, dur=0.4, bright=1.0), 0.3), 50.18, 0.4); place(fx, pan(clink(R, f0=1600, dur=0.25, bright=0.8), 0.35), 50.3, 0.25)
steps(50.3, 51.3, 3.8, 0.13, light=True)
kids_laugh(T["so2"], 2.2, 5, 0.3)
laugh(T["so2"] + 0.1, 2.0, 150, 0.3, 1.05, -0.2, 5.5)
# final: passos dos dois, risadas, o "toca aqui"
steps(T["final"] + 0.1, 59.0, 3.4, 0.12, light=True)
laugh(54.6, 2.6, 150, 0.28, 1.05, 0.2, 5.5); laugh(54.7, 2.4, 230, 0.26, 1.18, -0.2, 6.5)
place(fx, pan(lp(colored(ns(0.06), R, 0.2), 4000) * np.exp(-np.arange(ns(0.06)) / SR / 0.012), 0), T["amigo"] - 0.02, 0.6)
chimes(T["amigo"] + 0.05, 5, 0.15, 2600)

# ------------------------------------------------------------------ gancho (tempo real): o Bruno rindo, o Léo encolhendo; e o "Comenta"
def Gi(r): return float(np.interp(r, W["voz"], W["guia"]))   # tempo real -> coreografia (pra usar as funções de cima)
laugh(Gi(0.0), 1.5, 150, 0.4, 1.05, 0.15, 5.5); kids_laugh(Gi(0.1), 1.3, 1, 0.22)
shrink(Gi(0.62), 0.3)
_place(mus, pan(glock(m2f(84), 0.5, R, dur=1.2), 0.2), 0.02, 0.4); _place(mus, pan(glock(m2f(88), 0.5, R, dur=1.2), -0.1), 0.08, 0.35)
_place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.28)
for i, n in enumerate((72, 76, 79, 84, 88)): _place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), COMENTA + i * 0.06, 0.5)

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
    f.write("# Menor a cada risada — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados no vídeo (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("| s | som |\n|---|---|\n")
    for k_, v_ in T.items(): f.write(f"| {v_:.2f} | {k_} |\n")
print("ok", mix.shape[1] / SR, "s; LUFS mix", round(integrated(mix), 1), "voz", round(integrated(Vv), 1), "trilha", round(integrated(M), 1), "fx", round(integrated(X), 1))
