# Som do "A bateria" (60 s): o "bip-bip" de bateria fraca, a pilha apagando ("uóóó"), os tapinhas, a quadra (apito,
# corrida, fôlego), a sala (giz, ronquinho, a voz abafada do Kadu), as risadas que vão crescendo (turma, escola, rua),
# a noite (grilos, porta rangendo, passos leves, relógio de parede, respiração lenta), a carga passando (zumbido subindo,
# "plim" descendo), o "tum" da Dona Cida, a fofoca (cochichos), a fila (murmúrio, passarinhos), a onda de carga ("vuum"),
# os "plim" subindo (dez, cinquenta, noventa e nove), o carregado completo e a festa.
# Trilha original + efeitos sintetizados + voz do ElevenLabs (já encaixada, tempos = scene.ts).
# Uso: python bateria_som.py ../voz/bateria/voice_el.wav ../voz/bateria/words.json ../out/bateria/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, cymbal
from sfx_gen import whoosh, bird_chirps, breeze, clink, stroll_step, vox, vowel_track, babble, crickets, hurrah, applause

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(61)

# ------------------------------------------------------------------ tempos (= scene.ts)
T = dict(bateria=2.82, vazia=4.40, cama=6.71, theo=7.73, um=8.49, nunca=9.59, subia=9.98, quadra=11.27, parava=11.62, corrida=12.65,
         aula=13.72, dormia=14.07, caderno=15.11, kadu=16.21, umPor=17.38, primeiro=18.31, riu=18.99, turma=19.45, escola=20.61, rua=22.12,
         mas=23.65, toda=25.12, visitava=27.03, ela=28.53, segurava=31.77, passava=32.95, carga=33.48, quase=34.52, um2=36.97,
         uma=38.27, viu=39.64, contou=41.37, inteira=42.33, manha=43.61, fila=45.01, ninguem=46.47, cada=47.65, dez=49.48,
         cinquenta=50.77, noventa=51.78, ultima=53.31, kadu2=54.33, cem=55.11, comenta=56.70)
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
BPM = 104.0
beat = 60 / BPM
Cc, Am, F, G, Dm, Em = [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [50, 53, 57], [52, 55, 59]
MEL = [(0, 72, 0.5), (0.5, 76, 0.5), (1, 79, 1), (2, 77, 0.5), (2.5, 76, 0.5), (3, 74, 1), (4, 72, 0.5), (4.5, 74, 0.5), (5, 76, 1), (6, 72, 1.5)]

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

# o gancho e a regra (0 - 4.35): leve, brincalhona
groove(GANCHO, 4.35, [Cc, F, G, Cc], vel=0.55, mel=True, drums=True)
# "Vazia" (4.35 - 7.25): a trilha desce
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 2.9, 0.22, R, att=0.3, rel=0.6, warm=800), 4.35, 0.45)
notas(4.5, [72, 69, 67, 64, 60], 0.45, vibes, 0.38, 1.3)
# o Theo em 1 % (7.25 - 13.45): o tema, mais devagar e um pouco triste
groove(7.25, 11.0, [Am, F, Cc, G], vel=0.45, mel=False, drums=False)
notas(7.4, [76, 74, 72, 69, 72, 71], 0.55, musicbox, 0.4)
groove(11.0, 13.45, [Cc, G, Am, F], vel=0.55, mel=False, drums=True)
# a sala (13.45 - 18.2): quase nada, uma caixinha
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], 4.7, 0.18, R, att=0.6, rel=0.6, warm=700), 13.45, 0.4)
notas(14.0, [67, 72, 71, 67], 0.9, musicbox, 0.3, 1.6)
# as risadas (18.2 - 23.55): comédia que vai crescendo; para seca no "Mas ninguém sabia"
groove(18.2, 23.55, [Cc, Am, Dm, G], vel=0.6, mel=True, drums=True, inst=vibes)
silence(23.45, 23.65, 0.03)
# a noite (23.55 - 38.2): caixinha de música, menor, carinhosa
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 7.5, 0.22, R, att=0.8, rel=0.6, warm=800), 23.6, 0.42)
notas(23.8, [69, 72, 76, 74, 72, 71, 69, 64], 0.6, musicbox, 0.42)
place(mus, pad([m2f(n) for n in (41, 48, 53, 57, 60)], 7.0, 0.24, R, att=0.8, rel=0.8, warm=1100), 31.1, 0.45)
notas(31.6, [72, 76, 77, 81, 79, 77, 76], 0.5, vibes, 0.4, 1.5)
notas(34.5, [84, 81, 77], 0.3, glock, 0.4, 1.0)                     # "plim plim plim" descendo (a dele esvaziando)
notas(36.9, [64, 60], 0.35, musicbox, 0.3, 1.0)
# a Dona Cida viu (38.27 - 41.1): corta; "tum"; tensão
silence(38.17, 38.3, 0.03)
place(mus, pan(timpani(m2f(33), 0.75, R, dur=1.4), 0), T["uma"], 0.55)
place(mus, pad([m2f(n) for n in (44, 51, 56, 59)], 2.8, 0.26, R, att=0.3, rel=0.6, warm=1000), 38.3, 0.45)
notas(39.6, [68, 71, 75], 0.4, vibes, 0.35, 1.4)
# a fofoca e a manhã (41.1 - 46.4): a trilha começa a subir
groove(41.1, 46.3, [F, G, Am, Cc], vel=0.45, mel=False, drums=False, tri=True)
notas(43.5, [72, 74, 76, 79, 76], 0.55, vibes, 0.38)
silence(46.3, 46.47, 0.1)
# "Ninguém riu" (46.47): silêncio e uma nota de piano
place(mus, pan(vibes(m2f(64), 0.6, R, dur=2.0, trem_depth=0.05), 0), T["ninguem"], 0.5)
place(mus, pan(vibes(m2f(57), 0.45, R, dur=2.0, trem_depth=0.05), 0), T["ninguem"] + 0.02, 0.35)
# a onda de carga (47.65 - 53.1): sobe; segura a nota no noventa e nove
groove(47.65, 51.78, [Am, F, Cc, G], vel=0.55, mel=False, drums=True, tri=True)
for n in (57, 64, 69, 72): place(mus, pan(brass(m2f(n), 3.3, 0.35, R, kind="horn"), (n - 64) / 20), 51.78, 0.28)
place(mus, pad([m2f(n) for n in (55, 62, 67, 71)], 3.3, 0.3, R, att=0.2, rel=0.5, warm=1600), 51.78, 0.5)
# a última mão (53.1 - 55.1): suspensa
place(mus, pad([m2f(n) for n in (53, 60, 65, 67)], 2.0, 0.26, R, att=0.4, rel=0.3, warm=1300), 53.1, 0.45)
notas(53.4, [72, 74, 76, 77], 0.42, glock, 0.35, 1.2)
# cem por cento (55.11): acorde cheio; festa até o fim
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72, 76)], 2.6, 0.42, R, att=0.03, rel=0.9), T["cem"], 0.7)
place(mus, pan(timpani(m2f(36), 0.8, R, dur=1.4), 0), T["cem"], 0.55)
place(mus, pan(cymbal(0.55, R, dur=2.4), 0.1), T["cem"], 0.32)
sparkle(T["cem"] + 0.05, (84, 88, 91, 96, 100), 0.5, 0.06, glock, 1.6)
groove(56.0, 59.4, [F, G, Cc, Cc], vel=0.6, mel=True, drums=True, tri=True)
fin = 59.0
place(mus, pad([m2f(n) for n in (48, 60, 64, 67, 72)], 1.0, 0.35, R, att=0.05, rel=0.6), fin, 0.6)
for i, n in enumerate((72, 76, 79, 84, 88)): place(mus, pan(glock(m2f(n), 0.55, R, dur=1.4), 0.3 - 0.15 * i), T["comenta"] + i * 0.06, 0.5)

# ------------------------------------------------------------------ efeitos
fx = np.zeros((2, N))
def bed(x, t0, t1, g, fin=0.4, fout=0.5):
    x = st(x)[:, : ns(t1 - t0)]
    n = x.shape[1]
    e = np.ones(n); a, b = min(ns(fin), n), min(ns(fout), n)
    e[:a] = np.linspace(0, 1, a); e[n - b:] *= np.linspace(1, 0, b)
    place(fx, x * e, t0, g)
def steps(t0, t1, rate, g, light=False):
    tb = t0
    while tb < t1:
        x = stroll_step(R, scuff=0.3 if light else 0.6)
        if light: x = hp(x, 300)
        place(fx, pan(x, R.uniform(-0.2, 0.2)), tb, g); tb += 1 / rate
def thud(t0, g=0.5, f=700, d=0.12, p=0.0):
    place(fx, pan(lp(colored(ns(d), R, 0.5), f) * np.exp(-np.arange(ns(d)) / SR / (d / 4)), p), t0, g)
def tone(f0, f1, dur, g, t0, p=0.0, shape="sq"):
    n = ns(dur); tt_ = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (tt_ / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * 0.35 + np.sin(ph) * 0.65 if shape == "sq" else np.sin(ph)
    x = lp(x, 4000) * np.clip(tt_ / 0.005, 0, 1) * np.clip((dur - tt_) / 0.02, 0, 1)
    place(fx, pan(x, p), t0, g)
def bip(t0, g=0.3, fraco=False):
    """o "bip-bip" de bateria fraca"""
    f = 1400 if not fraco else 1100
    tone(f, f, 0.09, g, t0); tone(f * 0.75, f * 0.75, 0.12, g * 0.9, t0 + 0.16)
def plim(t0, f0, g=0.3):
    place(fx, pan(clink(R, f0=f0, dur=0.6, bright=1.3), 0), t0, g)
    place(fx, pan(glock(f0 / 2, 0.5, R, dur=0.8), 0), t0, g * 0.6)
def apaga(t0, g=0.3):
    """"uóóó": a pilha acabando"""
    n = ns(0.9); tt_ = np.arange(n) / SR
    f = 420 * (0.25 ** (tt_ / 0.9)) * (1 + 0.04 * np.sin(2 * np.pi * 6 * tt_))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(tt_, [0, 0.05, 0.6, 0.9], [0, 1, 0.7, 0])
    place(fx, widen(x, R), t0, g)
def zumbido(t0, t1, g, sobe=True):
    """a carga correndo: zumbido que sobe (ou desce) de tom, com brilho"""
    d = t1 - t0; n = ns(d); tt_ = np.arange(n) / SR
    f = 160 * (2.2 ** (tt_ / d)) if sobe else 300 * (0.5 ** (tt_ / d))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * 0.5 + np.sin(2 * ph) * 0.25 + np.sin(3 * ph + np.sin(2 * np.pi * 4 * tt_)) * 0.12
    x = x * (1 + 0.3 * np.sin(2 * np.pi * 7 * tt_)) + bp(colored(n, R, 0.0), 2500, 7000) * 0.06
    bed(widen(x, R), t0, t1, g, fin=0.25, fout=0.35)
def risada(t0, dur, base, g, scale=1.0, p=0.0, rate=6.5):
    n = ns(dur); t = np.arange(n) / SR
    k = np.floor(t * rate); ph = t * rate - k
    amp = np.clip(np.sin(np.pi * np.clip(ph / 0.65, 0, 1)), 0, 1) ** 1.5 * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.2, 0, 1)
    f0 = base * (1.25 - 0.25 * t / dur) * (1 + 0.08 * np.sin(np.pi * ph))
    forms = vowel_track(n, [(0, "a"), (dur, "A")])
    place(fx, pan(vox(f0, forms, amp, R, scale, tilt=0.95, breath=0.45), p), t0, g)
def criancas_riem(t0, dur, n, g, spread=0.7):
    for i in range(n): risada(t0 + R.uniform(0, 0.15), dur * R.uniform(0.8, 1.0), R.uniform(240, 330), g, R.uniform(1.15, 1.3), R.uniform(-spread, spread), R.uniform(5.5, 7.5))
def adultos_riem(t0, dur, n, g, spread=0.7):
    for i in range(n): risada(t0 + R.uniform(0, 0.2), dur * R.uniform(0.8, 1.0), R.uniform(130, 220), g, R.uniform(0.95, 1.1), R.uniform(-spread, spread), R.uniform(4.5, 6.0))
def cochicho(t0, dur, g=0.2, p=0.0):
    n = ns(dur); tt_ = np.arange(n) / SR
    sil = np.clip(np.sin(2 * np.pi * 4.2 * tt_ + R.uniform(0, 6)), 0, 1) ** 1.2 * np.clip(tt_ / 0.1, 0, 1) * np.clip((dur - tt_) / 0.15, 0, 1)
    nz = colored(n, R, 0.0)
    x = (bp(nz, 450, 800) * 0.6 + bp(nz, 1600, 2600) + hp(nz, 5000) * 0.2) * sil
    place(fx, pan(x, p), t0, g)
def respira(t0, t1, g=0.12, per=2.6):
    tb = t0
    while tb < t1:
        n = ns(1.1); tt_ = np.arange(n) / SR
        x = bp(colored(n, R, 0.0), 300, 1800) * np.sin(np.pi * tt_ / 1.1) ** 2
        place(fx, pan(x, -0.3), tb, g); tb += per
def ofega(t0, t1, g=0.2):
    tb = t0
    while tb < t1:
        n = ns(0.28); tt_ = np.arange(n) / SR
        x = bp(colored(n, R, 0.0), 500, 2500) * np.sin(np.pi * tt_ / 0.28) ** 1.5
        place(fx, pan(x, 0), tb, g); tb += 0.36
def ronco(t0, t1, g=0.15):
    tb = t0
    while tb < t1:
        n = ns(0.7); tt_ = np.arange(n) / SR
        f0 = 95 + 25 * tt_
        x = vox(f0, vowel_track(n, [(0, "o"), (0.7, "o")]), np.sin(np.pi * tt_ / 0.7) ** 2, R, 1.25, tilt=1.3, breath=0.7)
        place(fx, pan(x, 0.1), tb, g); tb += 1.4
def tique(t0, t1, g=0.08):
    tb = t0
    while tb < t1:
        place(fx, pan(clink(R, f0=3200, dur=0.04, bright=0.6), -0.5), tb, g); tb += 1.0
def range_porta(t0, g=0.15, dur=0.7):
    n = ns(dur); tt_ = np.arange(n) / SR
    f = 600 + 250 * np.sin(np.pi * tt_ / dur)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * tt_)) * np.sin(np.pi * tt_ / dur)
    place(fx, pan(bp(x, 400, 3000), 0.2), t0, g)
def giz(t0, t1, g=0.1):
    tb = t0
    while tb < t1:
        d = R.uniform(0.12, 0.25); n = ns(d)
        place(fx, pan(bp(colored(n, R, 0.4), 2000, 7000) * np.hanning(n), 0.4), tb, g); tb += d + R.uniform(0.05, 0.15)
def apito(t0, g=0.22):
    """apito de juiz: trilo agudo"""
    n = ns(0.45); tt_ = np.arange(n) / SR
    f = 2900 * (1 + 0.03 * np.sign(np.sin(2 * np.pi * 32 * tt_)))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt_ / 0.01, 0, 1) * np.clip((0.45 - tt_) / 0.05, 0, 1) + bp(colored(n, R, 0.0), 2000, 5000) * 0.1
    place(fx, pan(x, 0.2), t0, g)

# --- ambiente
bed(babble(4.4, R, 280, 1.3, rate=5.0, active=0.7), 0.0, 4.35, 0.05)                 # criançada no pátio
bed(bird_chirps(4.4, R, density=0.5), 0.0, 4.35, 0.14)
bed(bird_chirps(6.3, R, density=0.4), 7.25, 13.45, 0.14)
bed(babble(6.3, R, 280, 1.3, rate=5.0, active=0.5), 7.25, 13.45, 0.035)
bed(breeze(10.0, R, level=0.4), 13.45, 23.55, 0.06)
bed(crickets(17.6, R, voices=3), 23.55, 41.1, 0.12, fin=0.6)                         # a noite
bed(bird_chirps(19.0, R, density=0.7), 41.1, 60.0, 0.18)                             # a manhã
bed(breeze(19.0, R, level=0.4), 41.1, 60.0, 0.12)
bed(babble(5.0, R, 200, 1.05, rate=3.8, active=0.5), 42.3, 46.3, 0.05)              # murmúrio da fila

# --- gancho e a regra
for t0 in (0.15, 0.75, 1.35): bip(t0, 0.28)
criancas_riem(0.5, 0.9, 2, 0.05, 0.8)
place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.22)
apaga(4.55, 0.28)
# --- 1 %: "bip-bip"; os tapinhas e o "bip" murcho
bip(T["um"], 0.28); bip(T["um"] + 0.9, 0.22)
for k in range(4): thud(9.45 + 0.286 * k, 0.22, 1800, 0.05)
bip(10.45, 0.22, fraco=True); tone(700, 380, 0.3, 0.15, 10.75)
# --- a quadra: apito, corrida, o Theo parando sem fôlego
apito(11.05)
steps(11.0, 13.4, 6.0, 0.16)
ofega(12.4, 13.45, 0.16)
# --- a sala: giz, ronquinho, silêncio; a voz abafada do Kadu
giz(13.5, 14.5, 0.09)
ronco(14.6, 18.3, 0.12)
place(fx, pan(lp(babble(1.8, R, 190, 1.1, rate=5.0, active=0.9), 900), -0.2), 16.2, 0.18)
# --- as risadas: a turma, a escola, a rua (cada uma maior)
criancas_riem(T["riu"] - 0.1, 1.6, 6, 0.06)
criancas_riem(T["escola"] - 0.2, 1.3, 10, 0.06)
criancas_riem(T["rua"] - 0.4, 1.4, 4, 0.05); adultos_riem(T["rua"] - 0.35, 1.5, 5, 0.06)
# --- a noite: a porta, passos leves, a casa da Vó, o quarto
range_porta(23.6, 0.14)
steps(23.75, 25.0, 1.9, 0.08, light=True)
steps(25.1, 26.7, 2.6, 0.08, light=True)
range_porta(26.55, 0.1, 0.5)
steps(26.9, 31.0, 1.9, 0.06, light=True)
tique(28.45, 38.2, 0.07)
respira(28.5, 34.0, 0.1)
# --- a carga passando
zumbido(32.9, 35.4, 0.12)
chime_t = [33.0, 33.4, 33.9, 34.3]
for i, t0 in enumerate(chime_t): place(fx, pan(clink(R, f0=2600 + 300 * i, dur=0.5, bright=1.3), 0.3 - 0.2 * i), t0, 0.06)
for i, t0 in enumerate((34.55, 34.85, 35.15)): plim(t0, 2400 - 400 * i, 0.12)
steps(36.2, 36.85, 1.6, 0.06, light=True)
bip(37.0, 0.2, fraco=True)
# --- a Dona Cida viu: "tum" e a carga de novo
thud(T["uma"], 0.5, 300, 0.4)
zumbido(38.6, 40.9, 0.1)
place(fx, pan(whoosh(0.4, R, peak=0.2, f_lo=500, f_hi=2500, tail=0.1), 0.3), T["viu"] - 0.1, 0.12)
# --- a fofoca: cochichos passando de um pro outro; a cidade vindo
cochicho(41.15, 0.7, 0.2, -0.3); cochicho(41.95, 0.6, 0.2, 0.3); cochicho(42.4, 0.6, 0.12, 0.0)
steps(42.3, 46.3, 5.0, 0.07)
range_porta(43.5, 0.12, 0.5)
# --- as mãos: a onda de carga ("vuum") e os "plim" subindo
place(fx, widen(whoosh(1.6, R, peak=0.55, f_lo=300, f_hi=4500, tail=0.3), R), 47.75, 0.3)
zumbido(47.8, 51.9, 0.09)
plim(T["dez"], 1800, 0.22); plim(T["cinquenta"], 2400, 0.24); plim(T["noventa"], 3000, 0.25)
steps(53.25, 54.25, 2.2, 0.1)
# --- cem por cento: carregado completo, a fila comemora
for i, f0 in enumerate((1500, 2000, 2500, 3000)): plim(T["cem"] + i * 0.07, f0, 0.2)
for k in range(10): place(fx, pan(hurrah(R, R.uniform(150, 330), R.uniform(1.0, 1.35), kid=k % 2 == 0), R.uniform(-0.7, 0.7)), T["cem"] + 0.1 + R.uniform(0, 0.35), 0.07)
bed(applause(4.5, R, people=40), T["cem"] + 0.2, 60.0, 0.1, fin=0.2, fout=1.0)

# ------------------------------------------------------------------ reverb leve na música e nos efeitos
ir = make_ir(1.4, 3)
mus = convolve_st(mus, ir)[:, :N] * 0.38 + mus * 0.75
fx = convolve_st(fx, make_ir(0.8, 5))[:, :N] * 0.25 + fx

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
    f.write("# A bateria — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("Bip-bip: 0,15 / 8,5 / 37,0 s. Tapinhas 9,45 s. Risadas 18,9 / 20,4 / 21,7 s. Carga passando 32,9 e 38,6 s. \"Tum\" 38,27 s. "
            "Onda de carga 47,75 s; plim 49,48 / 50,77 / 51,78 s; carregado 55,11 s.\n")
print(open(os.path.join(OUT, "cues.md")).read())
