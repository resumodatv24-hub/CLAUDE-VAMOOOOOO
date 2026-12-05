#!/usr/bin/env python3
"""
FNF Visualizer — renderizador de teste (primeiros 30 segundos).

Uso:
    python3 render.py                 # renderiza output/fnf_visualizer_30s.mp4
    python3 render.py --preview 3 19  # salva só alguns quadros PNG (em segundos) para conferir
    python3 render.py --bf-entry 18.28

Requisitos: Python 3, numpy, Pillow e ffmpeg (com libx264 e aac) no PATH.

Arquivos esperados (relativos a esta pasta):
    Audio/Voices_30s.ogg  (ou Audio/Voices.ogg, que será cortado)  -> barra de VOCAIS (inferior)
    Audio/Inst.ogg        (opcional)                               -> barra INSTRUMENTAL (superior)
    Imagens/F.png         oponente
    Imagens/B.png         Boyfriend (BF)
"""
import argparse
import os
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# ----------------------------------------------------------------------------
# CONFIGURAÇÃO — edite aqui
# ----------------------------------------------------------------------------
# Momento (em segundos) em que o BF começa a cantar. Medido no áudio:
# a voz passa do canal esquerdo (oponente, ~175-250 Hz) para o direito
# (BF, ~450-650 Hz), com ataque de nota nítido em 18,28 s.
BF_ENTRY_SECONDS = 18.28

DURATION = 30.0          # não ultrapassar 00:30.000
WIDTH, HEIGHT, FPS = 1920, 1080, 60

FADE_IN_SECONDS = 1.6    # abertura: revelação a partir do preto
F_ENTER_START = 0.4      # F começa a deslizar para dentro
F_ENTER_DURATION = 1.4
SWAP_OUT_DURATION = 0.45 # F sai (termina exatamente em BF_ENTRY_SECONDS)
B_ENTER_DURATION = 0.9   # B entra (começa exatamente em BF_ENTRY_SECONDS)

# Personagem: canto inferior esquerdo
CHAR_MAX_H = 600
CHAR_MAX_W = 620
CHAR_MARGIN_X = 70
CHAR_MARGIN_Y = 50

# Barras
BAR_COUNT = 72
BARS_X0, BARS_X1 = 780, 1850
INST_CENTER_Y = 400
VOCAL_CENTER_Y = 690
BAR_MAX_HALF = 105       # meia altura máxima (barras espelhadas)
BAR_MIN_HALF = 3
INST_COLOR = (176, 120, 255)   # roxo suave
VOCAL_COLOR = (64, 196, 235)   # ciano
NEUTRAL_COLOR = (90, 90, 110)  # barra instrumental sem faixa

# Análise de áudio
FFT_SIZE = 4096
FREQ_MIN, FREQ_MAX = 80.0, 12000.0
DB_RANGE = 55.0
ATTACK = 0.55            # suavização temporal (0..1, maior = reage mais rápido)
RELEASE = 0.14
# ----------------------------------------------------------------------------

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(HERE, "Audio")
IMG_DIR = os.path.join(HERE, "Imagens")
OUT_DIR = os.path.join(HERE, "output")
SR = 44100


def find_voices():
    for name in ("Voices_30s.ogg", "Voices.ogg"):
        p = os.path.join(AUDIO_DIR, name)
        if os.path.isfile(p):
            return p
    return None


def find_inst():
    for name in ("Inst_30s.ogg", "Inst.ogg"):
        p = os.path.join(AUDIO_DIR, name)
        if os.path.isfile(p):
            return p
    return None


def decode(path):
    """Decodifica os primeiros DURATION segundos em mono float32 a 44,1 kHz."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-t", f"{DURATION:.3f}",
         "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        check=True, stdout=subprocess.PIPE).stdout
    x = np.frombuffer(raw, dtype=np.float32).copy()
    n = int(round(DURATION * SR))
    if len(x) < n:
        x = np.pad(x, (0, n - len(x)))
    return x[:n]


def analyze(x, nframes):
    """FFT por quadro -> bandas log -> dB normalizado -> suavização."""
    edges = np.geomspace(FREQ_MIN, FREQ_MAX, BAR_COUNT + 1)
    freqs = np.fft.rfftfreq(FFT_SIZE, 1 / SR)
    idx = [np.where((freqs >= edges[i]) & (freqs < edges[i + 1]))[0] for i in range(BAR_COUNT)]
    centers = np.sqrt(edges[:-1] * edges[1:])
    tilt = 2.0 * np.log2(centers / 1000.0)  # +2 dB/oitava: agudos visíveis
    win = np.hanning(FFT_SIZE).astype(np.float32)
    pad = np.pad(x, (FFT_SIZE // 2, FFT_SIZE // 2))

    db = np.empty((nframes, BAR_COUNT), dtype=np.float32)
    for f in range(nframes):
        c = int(round(f / FPS * SR))  # janela centrada no instante do quadro
        seg = pad[c:c + FFT_SIZE] * win
        p = np.abs(np.fft.rfft(seg)) ** 2
        for b in range(BAR_COUNT):
            ii = idx[b]
            if len(ii) == 0:  # banda mais estreita que um bin: usa o bin mais próximo
                ii = [int(np.argmin(np.abs(freqs - centers[b])))]
            db[f, b] = 10 * np.log10(p[ii].mean() + 1e-12)
    db += tilt
    ref = np.percentile(db[db > -100], 99.5) if np.any(db > -100) else 0.0
    lv = np.clip((db - (ref - DB_RANGE)) / DB_RANGE, 0, 1) ** 1.4

    # suavização entre barras vizinhas
    k = np.array([0.2, 0.6, 0.2], dtype=np.float32)
    lv = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 1, mode="edge"), k, "valid"), 1, lv)
    # suavização temporal (ataque/decaimento)
    out = np.zeros_like(lv)
    cur = np.zeros(BAR_COUNT, dtype=np.float32)
    for f in range(nframes):
        tgt = lv[f]
        a = np.where(tgt > cur, ATTACK, RELEASE)
        cur = cur + (tgt - cur) * a
        out[f] = cur
    return out


def load_character(name):
    p = os.path.join(IMG_DIR, name)
    if not os.path.isfile(p):
        print(f"AVISO: {p} não encontrado — o personagem não será desenhado.", file=sys.stderr)
        return None
    im = Image.open(p).convert("RGBA")
    bbox = im.getchannel("A").getbbox()  # remove só a margem 100% transparente
    if bbox:
        im = im.crop(bbox)
    s = min(CHAR_MAX_H / im.height, CHAR_MAX_W / im.width)
    size = (max(1, round(im.width * s)), max(1, round(im.height * s)))
    # reamostragem com alfa pré-multiplicado: preserva cores nas bordas
    return im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def char_home(im):
    return CHAR_MARGIN_X, HEIGHT - CHAR_MARGIN_Y - im.height


def char_offscreen(im):
    # fora da tela, pelo canto inferior esquerdo
    return -im.width - 40, HEIGHT + 40


def ease_out(t):
    t = min(max(t, 0.0), 1.0)
    return 1 - (1 - t) ** 3


def ease_in(t):
    t = min(max(t, 0.0), 1.0)
    return t ** 3


def lerp(a, b, t):
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def char_state(t, F, B, bf_entry):
    """Retorna (imagem, (x, y)) do personagem visível no tempo t, ou None."""
    out_start = bf_entry - SWAP_OUT_DURATION
    if t < out_start or B is None:
        if F is None:
            return None
        k = ease_out((t - F_ENTER_START) / F_ENTER_DURATION)
        return F, lerp(char_offscreen(F), char_home(F), k)
    if t < bf_entry:
        if F is None:
            return None
        k = ease_in((t - out_start) / SWAP_OUT_DURATION)
        return F, lerp(char_home(F), char_offscreen(F), k)
    k = ease_out((t - bf_entry) / B_ENTER_DURATION)
    return B, lerp(char_offscreen(B), char_home(B), k)


def make_background():
    y = np.linspace(0, 1, HEIGHT)[:, None]
    x = np.linspace(0, 1, WIDTH)[None, :]
    top = np.array([16, 14, 26], dtype=np.float32)
    bot = np.array([9, 8, 14], dtype=np.float32)
    g = top + (bot - top) * y[..., None]
    d = np.sqrt(((x - 0.6) / 0.9) ** 2 + ((y - 0.45) / 0.8) ** 2)
    vign = np.clip(1.15 - 0.5 * d, 0.55, 1.0)[..., None]
    # dither estático leve: evita faixas (banding) no degradê escuro
    noise = np.random.default_rng(7).uniform(-0.5, 0.5, (HEIGHT, WIDTH, 1))
    img = np.floor(g * vign + noise + 0.5).clip(0, 255).astype(np.uint8)
    bg = Image.fromarray(img, "RGB").convert("RGBA")
    d = ImageDraw.Draw(bg)
    for cy in (INST_CENTER_Y, VOCAL_CENTER_Y):  # linha-base discreta
        d.line([(BARS_X0, cy), (BARS_X1, cy)], fill=(255, 255, 255, 18), width=1)
    return bg


def bar_geometry():
    pitch = (BARS_X1 - BARS_X0) / BAR_COUNT
    w = max(2, int(pitch * 0.62))
    xs = [int(BARS_X0 + i * pitch + (pitch - w) / 2) for i in range(BAR_COUNT)]
    return xs, w


def draw_strip(draw, xs, w, cy, levels, color, scale=1.0, alpha=255):
    for x, v in zip(xs, levels):
        h = (BAR_MIN_HALF + v * (BAR_MAX_HALF - BAR_MIN_HALF)) * scale
        draw.rounded_rectangle(
            [x * scale, cy * scale - h, (x + w) * scale, cy * scale + h],
            radius=max(1, w * scale / 2), fill=color + (alpha,))


def render_frame(t, f, bg, F, B, inst_lv, voc_lv, xs, w, bf_entry):
    frame = bg.copy()

    # brilho suave das barras (camada em 1/4 da resolução)
    gs = 0.25
    glow = Image.new("RGBA", (int(WIDTH * gs), int(HEIGHT * gs)), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    if inst_lv is not None:
        draw_strip(gd, xs, w, INST_CENTER_Y, inst_lv[f], INST_COLOR, gs, 110)
    draw_strip(gd, xs, w, VOCAL_CENTER_Y, voc_lv[f], VOCAL_COLOR, gs, 110)
    glow = glow.filter(ImageFilter.GaussianBlur(4)).resize((WIDTH, HEIGHT), Image.BILINEAR)
    frame.alpha_composite(glow)

    d = ImageDraw.Draw(frame)
    if inst_lv is not None:
        draw_strip(d, xs, w, INST_CENTER_Y, inst_lv[f], INST_COLOR)
    else:  # sem Inst.ogg: estado neutro, barras paradas
        draw_strip(d, xs, w, INST_CENTER_Y, np.zeros(BAR_COUNT), NEUTRAL_COLOR, alpha=140)
    draw_strip(d, xs, w, VOCAL_CENTER_Y, voc_lv[f], VOCAL_COLOR)

    st = char_state(t, F, B, bf_entry)
    if st is not None:
        im, (px, py) = st
        px, py = int(round(px)), int(round(py))
        # recorta a parte visível (alpha_composite não aceita posição negativa)
        sx, sy = max(0, -px), max(0, -py)
        ex, ey = min(im.width, WIDTH - px), min(im.height, HEIGHT - py)
        if ex > sx and ey > sy:
            frame.alpha_composite(im, (px + sx, py + sy), (sx, sy, ex, ey))

    rgb = frame.convert("RGB")
    if t < FADE_IN_SECONDS:
        k = (t / FADE_IN_SECONDS) ** 2 * (3 - 2 * t / FADE_IN_SECONDS)  # smoothstep
        arr = (np.asarray(rgb, dtype=np.float32) * k).astype(np.uint8)
        rgb = Image.fromarray(arr, "RGB")
    return rgb


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bf-entry", type=float, default=BF_ENTRY_SECONDS)
    ap.add_argument("--preview", type=float, nargs="*", help="salva PNGs nesses instantes (s) em vez do vídeo")
    ap.add_argument("--out", default=os.path.join(OUT_DIR, "fnf_visualizer_30s.mp4"))
    ap.add_argument("--crf", type=int, default=16)
    ap.add_argument("--preset", default="medium")
    args = ap.parse_args()

    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg não encontrado no PATH.")
    voices = find_voices()
    if not voices:
        sys.exit("Faltando Audio/Voices_30s.ogg ou Audio/Voices.ogg.")
    inst = find_inst()
    if not (0 < args.bf_entry < DURATION):
        sys.exit("--bf-entry precisa estar dentro dos 30 segundos.")

    print(f"Vocais (barra inferior): {os.path.relpath(voices, HERE)}")
    print(f"Instrumental (barra superior): {os.path.relpath(inst, HERE) if inst else 'AUSENTE — barra em estado neutro'}")
    print(f"Entrada do BF: {args.bf_entry:.3f} s")

    nframes = int(round(DURATION * FPS))
    voc_lv = analyze(decode(voices), nframes)
    inst_lv = analyze(decode(inst), nframes) if inst else None

    F = load_character("F.png")
    B = load_character("B.png")
    bg = make_background()
    xs, w = bar_geometry()
    os.makedirs(OUT_DIR, exist_ok=True)

    if args.preview is not None:
        for t in args.preview:
            f = min(nframes - 1, int(round(t * FPS)))
            p = os.path.join(OUT_DIR, f"preview_{t:06.2f}s.png")
            render_frame(f / FPS, f, bg, F, B, inst_lv, voc_lv, xs, w, args.bf_entry).save(p)
            print(p)
        return

    cmd = ["ffmpeg", "-v", "error", "-y",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-",
           "-i", voices]
    if inst:
        cmd += ["-i", inst, "-filter_complex",
                "[1:a][2:a]amix=inputs=2:normalize=0:duration=longest[a]", "-map", "0:v", "-map", "[a]"]
    else:
        cmd += ["-map", "0:v", "-map", "1:a"]
    cmd += ["-t", f"{DURATION:.3f}",
            "-c:v", "libx264", "-preset", args.preset, "-crf", str(args.crf),
            "-pix_fmt", "yuv420p", "-profile:v", "high",
            "-c:a", "aac", "-b:a", "256k", "-ar", "44100",
            "-movflags", "+faststart", args.out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(nframes):
        proc.stdin.write(render_frame(f / FPS, f, bg, F, B, inst_lv, voc_lv, xs, w, args.bf_entry).tobytes())
        if f % 300 == 0:
            print(f"  quadro {f}/{nframes}", flush=True)
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("ffmpeg falhou.")
    print(f"OK: {args.out}")


if __name__ == "__main__":
    main()
