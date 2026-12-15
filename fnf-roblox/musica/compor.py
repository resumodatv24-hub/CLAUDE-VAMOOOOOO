"""Compõe "Estática" (30 s, 128 BPM, Ré menor) e gera o chart no formato Psych Engine (psych_v1).

Saída (nesta pasta):
  Inst.ogg, Voices-Opponent.ogg, Voices-Player.ogg   faixas separadas da música
  mix-previa.mp3                                      as três juntas, para ouvir
  sfx/*.ogg                                           contagem, erro, menu
  estatica.json                                       chart (Psych v1) gerado das melodias

Rode: python3 compor.py
"""
import json
import os
import subprocess

import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 44100
BPM = 128
BEAT = 60 / BPM
STEP = BEAT / 4
BARS = 16
SONG_LEN = BARS * 4 * BEAT  # 30.0 s
TAIL = 1.6
N = int((SONG_LEN + TAIL) * SR)
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

D = 50  # Ré3 (midi)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t_of(bar, step=0.0):
    return (bar * 16 + step) * STEP


def env(n, a=0.005, r=0.05, sustain=1.0):
    e = np.ones(n) * sustain
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na) * sustain if na < n else e[:na]
    if nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def add(buf, start_s, sig):
    i = int(start_s * SR)
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[: j - i]


def saw(f, n, phase=0.0):
    t = np.arange(n) / SR
    return 2 * ((f * t + phase) % 1.0) - 1


def lowpass(x, fc, order=2):
    sos = butter(order, min(fc, SR / 2 - 100), btype="low", fs=SR, output="sos")
    return sosfilt(sos, x)


def highpass(x, fc, order=2):
    sos = butter(order, fc, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x)


def bandpass(x, f, q):
    bw = f / q
    lo, hi = max(30, f - bw / 2), min(SR / 2 - 200, f + bw / 2)
    sos = butter(2, [lo, hi], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


# ---------------------------------------------------------------- harmonia
#              0     1     2     3     4     5     6    7    8    9   10    11    12    13   14   15
CHORDS = ["Dm", "Dm", "Dm", "Bb", "Dm", "Bb", "C", "A", "C", "A", "Dm", "Bb", "Dm", "Bb", "C", "A"]
CHORD_NOTES = {"Dm": [0, 3, 7], "Bb": [-4, 0, 3], "C": [-2, 2, 5], "A": [-5, -1, 2]}

# ---------------------------------------------------------------- melodias (passo, duração, semitom acima de Ré)
PHRASE_A = [(0, 2, 0), (2, 2, 0), (4, 2, 3), (6, 2, 5), (8, 4, 7), (12, 2, 5), (14, 2, 3),
            (16, 2, 8), (18, 2, 7), (20, 2, 3), (22, 2, 5), (24, 6, 3)]
PHRASE_B = [(0, 2, 10), (2, 2, 10), (4, 2, 7), (6, 2, 5), (8, 2, 2), (10, 2, 5), (12, 4, 7),
            (16, 2, 7), (18, 2, 11), (20, 2, 14), (22, 2, 11), (24, 6, 7)]
PHRASE_C = [(0, 2, 12), (2, 1, 10), (3, 1, 7), (4, 2, 10), (6, 2, 12), (8, 2, 15), (10, 2, 12), (12, 4, 7),
            (16, 2, 8), (18, 1, 7), (19, 1, 3), (20, 2, 7), (22, 2, 8), (24, 2, 10), (26, 2, 8), (28, 4, 7)]
PHRASE_D_OPP = [(0, 2, 10), (2, 2, 7), (4, 2, 5), (6, 2, 2), (8, 8, 0)]
PHRASE_D_BF = [(0, 2, 7), (2, 2, 11), (4, 2, 14), (6, 2, 11), (8, 6, 12)]

# (compasso inicial, frase, quem canta, oitava)
SCHEDULE = [
    (2, PHRASE_A, "opp"), (4, PHRASE_A, "bf"),
    (6, PHRASE_B, "opp"), (8, PHRASE_B, "bf"),
    (10, PHRASE_C, "opp"), (12, PHRASE_C, "bf"),
    (14, PHRASE_D_OPP, "opp"), (15, PHRASE_D_BF, "bf"),
]
OCT = {"opp": D, "bf": D + 12}

VOWELS = {  # formantes (F1, F2, F3)
    "a": (800, 1150, 2900), "o": (450, 800, 2830), "e": (400, 1600, 2700), "i": (300, 2200, 3000), "u": (325, 700, 2530),
}
SYLLABLES = ["a", "o", "e", "a", "i", "o", "u", "a"]


def voice_note(f, dur, who, k):
    n = int(dur * SR)
    t = np.arange(n) / SR
    # entrada com "scoop" (sobe de um pouco abaixo) e vibrato no fim
    scoop = 1 - 0.06 * np.exp(-t / 0.035)
    vib = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.18) / 0.15, 0, 1)
    inst_f = f * scoop * vib
    ph = np.cumsum(inst_f) / SR
    if who == "opp":
        src = (2 * (ph % 1) - 1) + 0.6 * (2 * ((ph * 1.007) % 1) - 1)
        src = np.tanh(src * 2.2)
    else:
        duty = 0.32
        src = np.where((ph % 1) < duty, 1.0, -1.0) * 0.7 + 0.5 * (2 * (ph % 1) - 1)
    v = VOWELS[SYLLABLES[k % len(SYLLABLES)]]
    out = sum(bandpass(src, fm, 6 if i == 0 else 9) * g for i, (fm, g) in enumerate(zip(v, (1.0, 0.6, 0.25))))
    out += 0.15 * lowpass(src, 1200)
    # consoante ("b"/"d") no ataque: estalo curto de ruído
    nc = min(n, int(0.012 * SR))
    out[:nc] += rng.normal(0, 0.6, nc) * np.linspace(1, 0, nc)
    e = env(n, 0.008, min(0.06, dur * 0.4))
    out *= e
    if who == "opp":
        # corrupção: retenção de amostras (bitcrush) e cortes aleatórios
        hold = 5
        out = np.repeat(out[::hold], hold)[:n]
        if rng.random() < 0.35 and n > SR * 0.12:
            a = int(n * 0.45)
            seg = out[a:a + int(0.03 * SR)].copy()
            for r in range(3):
                add_at = a + r * len(seg)
                out[add_at:add_at + len(seg)] = seg[: max(0, min(len(seg), n - add_at))]
    return out / (np.max(np.abs(out)) + 1e-9)


voices = {"opp": np.zeros(N), "bf": np.zeros(N)}
chart_notes = []  # (tempo_ms, quem, pista, sustain_ms, tipo)


def lane_map(phrase):
    pitches = sorted({p for _, _, p in phrase})
    # distribui as alturas em 4 grupos: grave -> esquerda ... aguda -> direita
    m = {}
    for i, p in enumerate(pitches):
        m[p] = min(3, int(i * 4 / len(pitches)))
    return m


for bar0, phrase, who in SCHEDULE:
    lanes = lane_map(phrase)
    prev_lane = None
    for k, (st, ln, semi) in enumerate(phrase):
        start = t_of(bar0, st)
        dur = ln * STEP
        f = hz(OCT[who] + semi)
        sig = voice_note(f, dur * 0.95, who, k + bar0)
        add(voices[who], start, sig * (0.55 if who == "opp" else 0.5))
        lane = lanes[semi]
        if lane == prev_lane and ln == 1:
            lane = (lane + 1) % 4  # 16 avos seguidos na mesma pista ficam difíceis no toque
        prev_lane = lane
        sus = (ln - 1) * STEP * 1000 if ln >= 4 else 0
        chart_notes.append((start * 1000, who, lane, sus, ""))

# notas especiais na parte do jogador
SPECIAL = [  # cada uma cai junto de uma nota normal em outra pista
    (t_of(8, 30) * 1000, "bf", 1, 0, "Dodge"),
    (t_of(12, 4) * 1000, "bf", 0, 0, "Glitch Note"),
    (t_of(12, 12) * 1000, "bf", 3, 0, "Glitch Note"),
    (t_of(12, 22) * 1000, "bf", 3, 0, "Glitch Note"),
    (t_of(12, 24) * 1000, "bf", 0, 0, "Glitch Note"),
]
chart_notes += SPECIAL

# ---------------------------------------------------------------- instrumental
inst = np.zeros(N)


def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t / 0.04)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    s[: int(0.003 * SR)] += 0.6
    return np.tanh(s * 2.5) * 0.9


def snare():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    nz = highpass(rng.normal(0, 1, n), 1500) * np.exp(-t / 0.07)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
    return (nz * 0.7 + tone * 0.5) * 0.8


def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    return highpass(rng.normal(0, 1, n), 7000, 4) * np.exp(-t / (0.06 if open_ else 0.012)) * 0.35


def bass_note(f, dur):
    n = int(dur * SR)
    s = saw(f, n) + 0.5 * saw(f * 0.5, n)
    t = np.arange(n) / SR
    k = np.exp(-t / 0.05)  # filtro abre no ataque e fecha logo depois
    s = lowpass(s, 1200) * k + lowpass(s, 300) * (1 - k)
    return np.tanh(s * 1.6) * env(n, 0.003, 0.03) * 0.55


def pad_chord(names, dur):
    n = int(dur * SR)
    s = np.zeros(n)
    for semi in names:
        for det in (-0.12, 0.0, 0.11):
            s += saw(hz(D + 12 + semi + det), n, rng.random())
    s = lowpass(s, 1400)
    return s * env(n, 0.25, 0.3) * 0.045


K, S, H = kick(), snare(), hat()
for bar in range(BARS):
    ch = CHORD_NOTES[CHORDS[bar]]
    add(inst, t_of(bar), pad_chord(ch, 4 * BEAT + 0.3))
    if bar >= 1:
        for s8 in range(8):
            add(inst, t_of(bar, s8 * 2), hat(open_=(s8 % 2 == 1 and bar >= 6)))
    if bar >= 2:
        for b in range(4):
            add(inst, t_of(bar, b * 4), K)
        if bar >= 10:
            add(inst, t_of(bar, 14), K * 0.7)
        for b in (1, 3):
            add(inst, t_of(bar, b * 4), S)
        root = hz(D - 12 + ch[0])
        pattern = [0, 2, 4, 6, 8, 10, 12, 14] if bar < 10 else list(range(0, 16))
        for st in pattern:
            octave = 2 if (st % 4 == 2 and bar >= 6) else 1
            add(inst, t_of(bar, st), bass_note(root * octave, STEP * (1.8 if bar < 10 else 0.9)))
    else:
        # intro: zumbido grave + ruído subindo
        n = int(4 * BEAT * SR)
        t = np.arange(n) / SR
        drone = np.sin(2 * np.pi * hz(D - 12) * t) * 0.25 + 0.1 * saw(hz(D - 24), n)
        add(inst, t_of(bar), lowpass(drone, 400) * env(n, 0.5, 0.2))
        if bar == 1:
            riser = highpass(rng.normal(0, 1, n), 2000) * np.linspace(0, 0.35, n) ** 2
            add(inst, t_of(bar), riser)
    # glitch: repete um pedaço curto no fim de algumas seções
    if bar in (5, 9, 11, 13):
        a = int(t_of(bar, 12) * SR)
        seg = inst[a:a + int(STEP * SR / 2)].copy()
        for r in range(8):
            j = a + r * len(seg)
            inst[j:j + len(seg)] = seg * (1 - r / 10)

# batida final
n = int(TAIL * SR)
t = np.arange(n) / SR
hit = K[: n] if len(K) >= n else np.pad(K, (0, n - len(K)))
boom = pad_chord(CHORD_NOTES["Dm"], TAIL) * 3 + hit + np.sin(2 * np.pi * hz(D - 12) * t) * np.exp(-t / 0.6) * 0.5
add(inst, SONG_LEN, boom * env(n, 0.002, 0.8))


def finish(x, gain_db=-1.0):
    x = np.tanh(x * 1.2)
    x = x / (np.max(np.abs(x)) + 1e-9) * 10 ** (gain_db / 20)
    return x.astype(np.float32)


def write_ogg(path, x):
    raw = path + ".f32"
    x.astype(np.float32).tofile(raw)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", raw,
                    "-c:a", "libvorbis", "-q:a", "6", path], check=True)
    os.remove(raw)


inst_f = finish(inst, -2)
opp_f = finish(voices["opp"], -3)
bf_f = finish(voices["bf"], -3)
write_ogg(os.path.join(HERE, "Inst.ogg"), inst_f)
write_ogg(os.path.join(HERE, "Voices-Opponent.ogg"), opp_f)
write_ogg(os.path.join(HERE, "Voices-Player.ogg"), bf_f)
mix = finish(inst_f * 0.8 + opp_f * 0.6 + bf_f * 0.6, -1)
raw = os.path.join(HERE, "mix.f32")
mix.tofile(raw)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", raw,
                "-b:a", "160k", os.path.join(HERE, "mix-previa.mp3")], check=True)
os.remove(raw)

# ---------------------------------------------------------------- efeitos
sfx_dir = os.path.join(HERE, "sfx")
os.makedirs(sfx_dir, exist_ok=True)


def beep(f, dur, kind="sq"):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sign(np.sin(2 * np.pi * f * t)) if kind == "sq" else np.sin(2 * np.pi * f * t)
    return lowpass(s, 4000) * env(n, 0.003, dur * 0.6) * 0.6


write_ogg(os.path.join(sfx_dir, "intro3.ogg"), finish(beep(hz(62), 0.25)))
write_ogg(os.path.join(sfx_dir, "intro2.ogg"), finish(beep(hz(65), 0.25)))
write_ogg(os.path.join(sfx_dir, "intro1.ogg"), finish(beep(hz(69), 0.25)))
go = np.concatenate([beep(hz(74), 0.12), beep(hz(81), 0.35)])
write_ogg(os.path.join(sfx_dir, "introGo.ogg"), finish(go))
n = int(0.3 * SR)
tt = np.arange(n) / SR
miss = np.sin(2 * np.pi * np.cumsum(220 * np.exp(-tt / 0.15)) / SR) + 0.4 * rng.normal(0, 1, n)
write_ogg(os.path.join(sfx_dir, "missnote.ogg"), finish(lowpass(miss, 2500) * env(n, 0.002, 0.2), -6))
write_ogg(os.path.join(sfx_dir, "scrollMenu.ogg"), finish(beep(hz(84), 0.05, "sine"), -8))
write_ogg(os.path.join(sfx_dir, "confirmMenu.ogg"), finish(np.concatenate([beep(hz(79), 0.07), beep(hz(86), 0.2)]), -4))
glitch = np.repeat(rng.normal(0, 1, int(0.25 * SR / 40)), 40)
write_ogg(os.path.join(sfx_dir, "glitchHit.ogg"), finish(lowpass(glitch, 6000) * env(len(glitch), 0.001, 0.1), -4))
write_ogg(os.path.join(sfx_dir, "dodgeWarn.ogg"), finish(np.concatenate([beep(hz(88), 0.08), np.zeros(int(0.05 * SR)), beep(hz(88), 0.08)]), -4))

# ---------------------------------------------------------------- chart (Psych v1: pistas 0-3 = jogador, 4-7 = rival)
must_hit = {}
for bar0, phrase, who in SCHEDULE:
    span = 2 if len(phrase) > 6 else 1
    for b in range(bar0, bar0 + span):
        must_hit[b] = who == "bf"
sections = []
for bar in range(BARS):
    lo, hi = t_of(bar) * 1000, t_of(bar + 1) * 1000
    notes = []
    for ms, who, lane, sus, typ in sorted(chart_notes):
        if lo - 0.01 <= ms < hi - 0.01:
            data = lane if who == "bf" else lane + 4
            notes.append([round(ms, 3), data, round(sus, 3)] + ([typ] if typ else []))
    sections.append({"sectionNotes": notes, "sectionBeats": 4, "mustHitSection": must_hit.get(bar, False),
                     "gfSection": False, "altAnim": False, "changeBPM": False, "bpm": BPM})
events = [
    [round(t_of(2) * 1000, 3), [["Screen Flash", "ffffff", "0.5"]]],
    [round(t_of(6) * 1000, 3), [["Stage Mode", "alarme", ""], ["Cam Zoom", "1.12", "0.6"]]],
    [round(t_of(10) * 1000, 3), [["Screen Flash", "b040ff", "0.6"], ["Glitch", "0.6", "0.5"], ["Cam Zoom", "1.25", "0.4"]]],
    [round(t_of(12) * 1000, 3), [["Glitch", "0.3", "0.3"]]],
    [round(t_of(14) * 1000, 3), [["Stage Mode", "noite", ""], ["Cam Zoom", "1.0", "0.8"]]],
    [round(t_of(15, 12) * 1000, 3), [["Screen Flash", "ffffff", "1.0"], ["Glitch", "1.0", "0.8"]]],
]
chart = {"song": "Estatica", "bpm": BPM, "speed": 2.4, "offset": 0, "needsVoices": True,
         "player1": "tide", "player2": "hollow", "gfVersion": "spark", "stage": "lab",
         "format": "psych_v1", "events": events, "notes": sections}
with open(os.path.join(HERE, "estatica.json"), "w") as fh:
    json.dump(chart, fh, separators=(",", ":"))
total = sum(len(s["sectionNotes"]) for s in sections)
print("ok", round(SONG_LEN, 3), "s;", total, "notas;", sum(1 for n in chart_notes if n[1] == "bf"), "do jogador")
