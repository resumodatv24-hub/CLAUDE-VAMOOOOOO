# Som do "O Celular" (60 s): o celular vibrando e o "plim" de notificação, a bola na praça (desvio, bolada na cabeça),
# a queimada (apito, corrida, arremessos), a sala (a porta batendo, a turma rindo antes), a sorveteria (todos os celulares
# vibrando juntos, o braço de ferro da casquinha gemendo), o arremesso da Nina, a casquinha gigante caindo, os celulares
# dando erro (falha digital) e a interrogação no celular do Kadu.
# Trilha original + efeitos sintetizados + voz do ElevenLabs (já encaixada, tempos = scene.ts).
# Uso: python celular_som.py ../voz/celular/voice_el.wav ../voz/celular/words.json ../out/celular/
# Saída: mix.wav (48 kHz, 60,000 s), stem_voice/music/sfx.wav, cues.md
import json, os, sys
import numpy as np
from scipy import signal
from dsp import SR, ns, rng, lp, hp, bp, colored, place, pan, st, widen, make_ir, convolve_st, integrated, dbg, write_wav, read_wav
from instruments import m2f, pluck, glock, vibes, musicbox, pad, brass, timpani, triangle, brush, cymbal
from sfx_gen import creak, chain_groan, bolt_snap, oof, whoa, whoosh, bird_chirps, breeze, clink, stroll_step, vox, vowel_track, babble, crickets, hurrah, applause

VOICE, WORDS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUR = 60.0
N = ns(DUR)
R = rng(61)

# ------------------------------------------------------------------ tempos (= scene.ts)
T = dict(celular=1.30, futuro=2.42, antes=3.64, nunca=4.53, ninguem=5.71, bolada=6.36, susto=7.59, menos=8.36, nina=8.78,
         dela=9.99, interrogacao=11.00, queimada=12.46, desviava=13.62, menosEla=14.52, kadu=15.66, mirava=15.92, dia=17.38,
         escondeu=18.10, porta=19.03, turma=19.96, riu=21.34, entrou=23.45, caiu=24.64, bia=26.21, sorveteria=27.58,
         vibraram=29.26, mostravam=30.44, casquinha=31.05, mexeu=33.71, nuncaErra=35.10, ninaNao=36.52, tentou=38.51,
         jogou=39.54, acertou=40.37, casquinha2=41.68, caiu2=42.11, erraram=44.75, ninaNunca=46.64, futuroDela=48.42,
         escrito=49.70, outroDia=50.90, escolheu=51.83, mostrou=54.42, interrogacao2=54.93, comenta=56.25)
GANCHO = 1.6
BOLA_PRACA, BOLADA, QUEIMADA_HIT, PORTA_HIT, KADU_HIT, SOLTA, CASQ_CHAO = 2.8, 8.85, 14.72, 24.7, 40.37, 40.75, 42.11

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

# o gancho (0 - 1.6): só o celular (efeitos); a regra (1.6 - 8.3): brincalhona
groove(GANCHO, 8.3, [Cc, F, G, Cc], vel=0.55, mel=True, drums=True)
# "Menos a Nina" (8.36 - 12.2): para; acorde suspenso; a interrogação (duas notas subindo, pergunta)
silence(8.25, 8.4, 0.05)
place(mus, pad([m2f(n) for n in (50, 57, 62, 64)], 3.8, 0.22, R, att=0.3, rel=0.6, warm=900), 8.4, 0.42)
notas(T["interrogacao"] - 0.05, [72, 79], 0.32, vibes, 0.45, 1.6)
# a queimada (12.2 - 17.2): mais tensa, com bateria
groove(12.2, 17.2, [Am, F, Cc, G], vel=0.55, mel=False, drums=True)
notas(15.66, [69, 72, 76], 0.18, glock, 0.35, 0.8)                     # o Kadu mirando
# a sala (17.2 - 27.4): pé ante pé (caixinha); a turma ri antes; corta na porta; uma nota pra Bia
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 6.0, 0.18, R, att=0.4, rel=0.6, warm=800), 17.3, 0.4)
for i in range(10): place(mus, pan(pluck(m2f([57, 60, 64, 60][i % 4] - 12), 0.45, R, dur=0.3, bright=0.3), 0.1), 17.45 + i * 0.58, 0.5)
groove(T["riu"] - 0.05, 23.3, [Cc, Am, Dm, G], vel=0.5, mel=False, drums=True, inst=vibes)
silence(23.3, 23.45, 0.05)
place(mus, pan(vibes(m2f(64), 0.6, R, dur=2.2, trem_depth=0.05), 0), T["bia"], 0.45)
place(mus, pan(vibes(m2f(57), 0.45, R, dur=2.2, trem_depth=0.05), 0), T["bia"] + 0.02, 0.32)
# a sorveteria (27.4 - 39.4): tarde; tensão que cresce; quase silêncio no "ninguém se mexeu"; tímpano no "nunca erra"
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 2.0, 0.2, R, att=0.4, rel=0.5, warm=900), 27.45, 0.4)
place(mus, pad([m2f(n) for n in (44, 51, 56, 59, 63)], 4.4, 0.26, R, att=0.5, rel=0.4, warm=1100), 29.3, 0.45)
notas(30.5, [68, 71, 75, 74, 71], 0.42, vibes, 0.35, 1.3)
silence(33.6, 33.75, 0.08)
place(mus, pad([m2f(n) for n in (40, 47, 52)], 1.4, 0.16, R, att=0.2, rel=0.3, warm=600), 33.75, 0.35)
place(mus, pan(timpani(m2f(33), 0.75, R, dur=1.4), 0), T["nuncaErra"], 0.55)
place(mus, pad([m2f(n) for n in (45, 52, 57, 60)], 1.5, 0.22, R, att=0.2, rel=0.4, warm=900), T["nuncaErra"], 0.4)
# a Nina decide (36.5 - 39.5): sobe, nota a nota
place(mus, pad([m2f(n) for n in (48, 55, 60, 64)], 3.1, 0.24, R, att=0.6, rel=0.2, warm=1300), 36.45, 0.45)
notas(36.6, [60, 62, 64, 67, 69, 72], 0.45, glock, 0.4, 1.0)
silence(39.45, 39.55, 0.03)
# o arremesso, a bolada e a casquinha caindo (39.5 - 44.7): batida curta; impacto no chão com prato
place(mus, pan(timpani(m2f(36), 0.7, R, dur=1.0), 0), KADU_HIT, 0.45)
place(mus, pad([m2f(n) for n in (50, 57, 62, 65)], 1.4, 0.22, R, att=0.05, rel=0.3, warm=1200), 40.75, 0.4)
place(mus, pan(cymbal(0.55, R, dur=2.4), 0.1), CASQ_CHAO, 0.3)
place(mus, pan(timpani(m2f(31), 0.85, R, dur=1.6), 0), CASQ_CHAO, 0.6)
# "Os celulares erraram" (44.75): silêncio; depois a revelação (46.3 - 50.8), quente
silence(44.6, 44.8, 0.08)
place(mus, pad([m2f(n) for n in (41, 48, 53, 57, 60)], 4.6, 0.26, R, att=0.8, rel=0.8, warm=1200), 46.3, 0.45)
notas(46.6, [72, 76, 77, 81, 79, 77, 76, 72], 0.5, musicbox, 0.42, 1.5)
# o outro dia (50.9 - 60): a quadra, feliz; acorde no "escolheu"; a interrogação no celular do Kadu; Comenta
groove(50.85, 54.4, [F, G, Cc, Am], vel=0.6, mel=True, drums=True, tri=True)
for n in (60, 64, 67, 72): place(mus, pan(brass(m2f(n), 1.6, 0.32, R, kind="horn"), (n - 64) / 20), T["escolheu"], 0.26)
silence(54.35, 54.45, 0.05)
place(mus, pad([m2f(n) for n in (50, 57, 62, 64)], 1.8, 0.24, R, att=0.2, rel=0.4, warm=1000), 54.45, 0.42)
notas(T["interrogacao2"] - 0.05, [72, 79], 0.32, vibes, 0.5, 1.6)
groove(56.2, 59.4, [F, G, Cc, Cc], vel=0.6, mel=True, drums=True, tri=True)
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

def vibra(t0, dur, g, p=0.0, pulsos=True):
    """celular vibrando na mão: zumbido grave áspero, em pulsos"""
    n = ns(dur); tt_ = np.arange(n) / SR
    x = np.sin(2 * np.pi * 165 * tt_ + 0.6 * np.sin(2 * np.pi * 330 * tt_)) * 0.7 + lp(colored(n, R, 0.0), 400) * 0.5
    env = (np.sin(2 * np.pi * 2.6 * tt_) > -0.2).astype(float) if pulsos else np.ones(n)
    env = signal.filtfilt(*signal.butter(1, 40 / (SR / 2)), env) * np.clip(tt_ / 0.01, 0, 1) * np.clip((dur - tt_) / 0.03, 0, 1)
    place(fx, pan(x * env, p), t0, g)
def notifica(t0, g=0.25, p=0.0):
    """o "plim-plim" de notificação"""
    place(fx, pan(glock(m2f(88), 0.6, R, dur=0.7), p), t0, g)
    place(fx, pan(glock(m2f(93), 0.6, R, dur=0.9), p), t0 + 0.11, g)
def falha(t0, dur, g=0.2, p=0.0):
    """falha digital: pedacinhos de tom quadrado aleatórios, picotados"""
    tb = t0
    while tb < t0 + dur:
        d = R.uniform(0.025, 0.07); f0 = R.uniform(300, 2600)
        tone(f0, f0 * R.uniform(0.7, 1.3), d, g * R.uniform(0.5, 1.0), tb, p + R.uniform(-0.3, 0.3))
        tb += d + R.uniform(0.0, 0.04)
def pergunta(t0, g=0.18):
    """a interrogação aparecendo: "hm?" de sintetizador subindo"""
    tone(520, 820, 0.28, g, t0, 0.0, shape="sin")
def boing(t0, g=0.3, p=0.0):
    """bola de borracha quicando / batendo"""
    thud(t0, g * 0.9, 900, 0.09, p)
    n = ns(0.22); tt_ = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(260 * (0.45 ** (tt_ / 0.22))) / SR) * np.exp(-tt_ / 0.06)
    place(fx, pan(x, p), t0, g * 0.5)
def quica(t0, n, g, p=0.0, dt=0.42):
    for k in range(n): boing(t0 + sum(dt * 0.72 ** j for j in range(k)), g * 0.7 ** k, p)
def rola_bola(t0, t1, g=0.05, p=0.0):
    n = ns(t1 - t0); tt_ = np.arange(n) / SR
    x = lp(colored(n, R, 0.6), 500) * (1 + 0.4 * np.sin(2 * np.pi * 9 * tt_))
    bed(x, t0, t1, g, 0.15, 0.3)
def arremesso(t0, g=0.2, p=0.0):
    place(fx, pan(whoosh(0.35, R, peak=0.12, f_lo=700, f_hi=3500, tail=0.08), p), t0, g)
def splat(t0, g=0.5):
    """a casquinha gigante no chão: baque grave + sorvete esparramando"""
    thud(t0, g, 220, 0.5)
    thud(t0 + 0.01, g * 0.6, 1200, 0.15)
    n = ns(0.45); tt_ = np.arange(n) / SR
    x = bp(colored(n, R, 0.3), 500, 2600) * np.exp(-tt_ / 0.12) * (1 + 0.5 * np.sin(2 * np.pi * 31 * tt_))
    place(fx, widen(x, R), t0 + 0.02, g * 0.55)
def porta_bate(t0, g=0.4):
    thud(t0, g, 380, 0.25, -0.2); thud(t0 + 0.005, g * 0.4, 2400, 0.05, -0.2)

# --- ambiente
bed(bird_chirps(12.3, R, density=0.5), 0.0, 12.2, 0.14)                                  # a praça
bed(babble(12.3, R, 280, 1.3, rate=5.0, active=0.5), 1.6, 12.2, 0.04)
bed(babble(5.1, R, 280, 1.3, rate=5.5, active=0.8), 12.2, 17.2, 0.06)                   # a quadra
bed(breeze(10.3, R, level=0.3), 17.2, 27.4, 0.05)                                       # a sala
bed(breeze(17.0, R, level=0.5), 27.4, 44.3, 0.1)                                        # a rua da sorveteria, de tarde
bed(bird_chirps(17.0, R, density=0.25), 27.4, 44.3, 0.08)
bed(breeze(6.6, R, level=0.4), 44.3, 50.85, 0.08)
bed(bird_chirps(9.2, R, density=0.6), 50.85, 60.0, 0.15)                               # o outro dia, na quadra
bed(babble(5.4, R, 280, 1.3, rate=5.5, active=0.7), 50.85, 56.2, 0.05)

# --- gancho: o celular vibrando na mão da Nina, a interrogação
vibra(0.05, 1.1, 0.3); notifica(0.2, 0.22); pergunta(0.9, 0.14)
place(fx, widen(whoosh(0.5, R, peak=0.1, f_lo=600, f_hi=3500, tail=0.15), R), GANCHO - 0.1, 0.22)
# --- a praça: notificações; a bola que todo mundo desvia antes
notifica(T["celular"], 0.18, 0.2); vibra(T["celular"] + 0.3, 0.5, 0.16, 0.2)
rola_bola(1.7, BOLA_PRACA + 0.6, 0.05, -0.2)
place(fx, pan(stroll_step(R, scuff=0.5), 0.1), BOLA_PRACA, 0.18)
notifica(4.35, 0.14, -0.3)
rola_bola(5.6, 8.2, 0.045, 0.1)
place(fx, pan(stroll_step(R, scuff=0.5), 0.1), 5.95, 0.15)
arremesso(6.6, 0.16, 0.4)
place(fx, pan(stroll_step(R, scuff=0.2), 0.3), 7.55, 0.15)
# --- a Nina: bolada na cabeça
arremesso(8.3, 0.16, 0.3)
boing(BOLADA, 0.4); quica(BOLADA + 0.5, 3, 0.25, -0.2)
pergunta(T["interrogacao"] + 0.25, 0.12)
# --- a queimada: apito, corrida, arremessos; a Nina leva
apito(12.3)
steps(12.4, 17.0, 6.0, 0.12)
for t0 in (12.9, 13.55, 14.3): arremesso(t0, 0.18, R.uniform(-0.4, 0.4))
boing(QUEIMADA_HIT, 0.4); quica(QUEIMADA_HIT + 0.4, 3, 0.22, 0.2)
arremesso(16.25, 0.2, -0.2); boing(16.85, 0.32, 0.1)
# --- a sala: o Kadu atrás da porta; a turma ri antes; a porta; a Nina cai sentada
steps(17.5, 18.4, 2.2, 0.07, light=True)
for t0 in (20.1, 20.6): vibra(t0, 0.35, 0.12, R.uniform(-0.5, 0.5))
criancas_riem(T["riu"] - 0.1, 1.8, 7, 0.06)
steps(22.9, 23.5, 2.4, 0.08, light=True)
range_porta(T["entrou"], 0.12, 0.6)
porta_bate(PORTA_HIT, 0.45)
thud(T["caiu"] + 0.15, 0.4, 500, 0.2)
criancas_riem(24.9, 1.2, 6, 0.05)
# --- a sorveteria: todos os celulares vibram juntos; o braço de ferro gemendo
for i in range(6): vibra(T["vibraram"] + R.uniform(0, 0.35), 1.2, 0.12, R.uniform(-0.7, 0.7))
for i in range(4): notifica(T["vibraram"] + 0.1 + i * 0.13, 0.08, R.uniform(-0.6, 0.6))
bed(chain_groan(9.3, R, i0=0.15, i1=0.5), 29.6, 38.9, 0.07, fin=0.8, fout=0.5)
place(fx, pan(creak(0.9, R, rate0=60, rate1=90), 0.1), 31.9, 0.1)
place(fx, pan(creak(1.1, R, rate0=55, rate1=80), -0.1), 35.6, 0.1)
for t0 in (36.0, 37.4): vibra(t0, 0.5, 0.08, 0.3)
# --- a Nina joga a bola; acerta o Kadu; a casquinha solta e cai onde ele estava
arremesso(T["jogou"] + 0.05, 0.3, -0.2)
boing(KADU_HIT, 0.45, 0.1); place(fx, pan(oof(R, kind="ow", base=270, scale=1.25), 0.1), KADU_HIT + 0.05, 0.12)
thud(KADU_HIT + 0.45, 0.35, 450, 0.2)
place(fx, pan(bolt_snap(R), 0.0), SOLTA, 0.3)
place(fx, widen(whoosh(1.3, R, peak=0.75, f_lo=250, f_hi=2600, tail=0.1), R), SOLTA + 0.05, 0.3)
splat(CASQ_CHAO, 0.6)
thud(CASQ_CHAO + 0.38, 0.22, 300, 0.25); thud(CASQ_CHAO + 0.62, 0.12, 300, 0.2)
rola_bola(CASQ_CHAO + 0.7, CASQ_CHAO + 1.5, 0.05)
place(fx, pan(whoa(R, base=290), -0.3), CASQ_CHAO + 0.3, 0.06)
# --- os celulares erram pela primeira vez: falha digital em todos
for i in range(4): falha(T["erraram"] - 0.55 + i * 0.07, 0.6, 0.09, R.uniform(-0.6, 0.6))
# --- o outro dia: apito; o Kadu escolhe a Nina; a interrogação no celular dele
apito(51.0, 0.18)
steps(51.0, 52.0, 4.0, 0.07)
vibra(54.35, 0.5, 0.16); falha(54.5, 0.35, 0.08); pergunta(T["interrogacao2"] + 0.05, 0.14)
for k in range(6): place(fx, pan(hurrah(R, R.uniform(220, 330), R.uniform(1.15, 1.3), kid=True), R.uniform(-0.7, 0.7)), T["comenta"] + 0.1 + R.uniform(0, 0.3), 0.05)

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
    f.write("# O Celular — som\n\nTudo original, sintetizado por código. Voz: narração gravada no ElevenLabs, silêncios cortados e trechos encaixados (voz/encaixa.py), só ganho.\n\n")
    f.write(f"- mix: {mix.shape[1] / SR:.3f} s, 48 kHz, integrado {integrated(mix):.1f} LUFS, pico {20*np.log10(np.max(np.abs(mix))):.1f} dBFS\n")
    f.write(f"- voz {integrated(Vv):.1f} LUFS, trilha {integrated(M):.1f} LUFS, efeitos {integrated(X):.1f} LUFS\n\n")
    f.write("Vibra 0,05 / 29,26 / 54,35 s. Bolada 8,85 s; queimada 14,72 s; porta 24,7 s. Braço de ferro 29,6-38,9 s. "
            "Bolada no Kadu 40,37 s; trava solta 40,75 s; casquinha no chão 42,11 s. Falha digital 44,2 s. Interrogação 11,0 / 54,93 s.\n")
print(open(os.path.join(OUT, "cues.md")).read())
