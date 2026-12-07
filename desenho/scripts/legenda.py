# Legenda chamativa queimada no vídeo: 1 a 3 palavras por vez, maiúsculas grossas com contorno preto e sombra, a palavra
# que está sendo falada em amarelo e um pouco maior, e um pulinho quando o grupo aparece. Vai por cima do vídeo já
# renderizado (não precisa renderizar o desenho de novo).
# uso: python scripts/legenda.py video.mp4 mix.wav words.json roteiro.txt saida.mp4 --fim 55.1 [--y 0.66] [--teste 12.5,30]
#   words.json: tempo de cada palavra na voz final (voz/encaixa.py); roteiro.txt: o mesmo texto (acentos e pontuação)
#   --fim:  some a legenda quando o "Comenta <palavra>" aparece escrito na tela
#   --desde: a legenda só entra depois do gancho (o rosto + o título dos primeiros 1,6 s ficam limpos)
#   --y:    centro da legenda, em fração da altura (0,66: abaixo do meio, longe dos botões e do título do Shorts)
#   --teste: em vez do vídeo, salva fotos desses segundos (saida vira prefixo .png)
import argparse, json, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
for a in ("video", "mix", "words", "roteiro", "saida"): ap.add_argument(a)
ap.add_argument("--fim", type=float, required=True); ap.add_argument("--desde", type=float, default=1.6); ap.add_argument("--y", type=float, default=0.66)
ap.add_argument("--teste", default=None); ap.add_argument("--fonte", default="/usr/share/fonts/opentype/inter/InterDisplay-Black.otf")
A = ap.parse_args()

W, H, FPS = 1440, 2560, 30
BAND = 520                                   # altura da faixa da legenda (só ela é desenhada, por velocidade)
Y0 = int(A.y * H - BAND / 2)
F0, MAXW = 138, 1150                          # tamanho da letra (px a 1440) e largura máxima (longe dos botões da direita)
AMARELO, BRANCO, PRETO = (255, 210, 58), (255, 255, 255), (10, 10, 22)

words = json.load(open(A.words))
toks = [t for t in open(A.roteiro, encoding="utf-8").read().split() if re.search(r"\w", t)]
assert len(toks) == len(words), f"roteiro {len(toks)} palavras x voz {len(words)}"

# grupos de até 3 palavras; quebra na pontuação, em pausa da fala e quando a próxima palavra não cabe no tamanho cheio
_f = ImageFont.truetype(A.fonte, int(F0 * 1.12))
cabe = lambda js: sum(_f.getlength(re.sub(r"[.,:;]+$", "", toks[j]).upper()) for j in js) + _f.getlength(" ") * (len(js) - 1) <= MAXW
grupos, cur = [], []
for i, (w, t) in enumerate(zip(words, toks)):
    cur.append(i)
    prox = words[i + 1]["s"] if i + 1 < len(words) else 1e9
    if re.search(r"[.,!?:;]$", t) or len(cur) == 3 or prox - w["e"] > 0.28 or (i + 1 < len(toks) and not cabe(cur + [i + 1])):
        grupos.append(cur); cur = []
if cur: grupos.append(cur)
txt = lambda j: re.sub(r"[.,:;]+$", "", toks[j]).upper()
ini = [words[g[0]]["s"] - 0.04 for g in grupos]
fim = []
for k, g in enumerate(grupos):
    e = words[g[-1]]["e"]; nxt = ini[k + 1] if k + 1 < len(grupos) else 1e9
    fim.append(min(nxt, e + 0.35) if nxt - e > 0.5 else nxt)

fontes = {}
def fonte(px):
    px = max(20, int(round(px)))
    if px not in fontes: fontes[px] = ImageFont.truetype(A.fonte, px)
    return fontes[px]

def back(k):  # sobe passando um pouco do tamanho e volta (pulinho)
    c1 = 1.70158; c3 = c1 + 1; k = min(max(k, 0), 1)
    return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2

def quadro(t):
    img = Image.new("RGBA", (W, BAND), (0, 0, 0, 0))
    if t >= A.fim - 0.05 or t < A.desde: return img
    k = next((k for k in range(len(grupos)) if ini[k] <= t < fim[k]), None)
    if k is None: return img
    g = grupos[k]
    ativa = max((j for j in g if words[j]["s"] - 0.04 <= t), default=g[0])
    esc = 0.62 + 0.38 * back((t - max(ini[k], A.desde)) / 0.16)
    F = F0
    larg = lambda F: sum(fonte(F * (1.12 if j == ativa else 1)).getlength(txt(j)) for j in g) + fonte(F).getlength(" ") * (len(g) - 1)
    while larg(F) > MAXW and F > 60: F -= 4
    F *= esc
    d = ImageDraw.Draw(img)
    x = W / 2 - larg(F) / 2; base = BAND / 2 + F * 0.36
    for j in g:
        f = fonte(F * (1.12 if j == ativa else 1)); s = txt(j)
        sw = max(3, int(F * 0.12))
        d.text((x + F * 0.03, base + F * 0.075), s, font=f, fill=PRETO, anchor="ls", stroke_width=sw, stroke_fill=PRETO)   # sombra
        d.text((x, base), s, font=f, fill=AMARELO if j == ativa else BRANCO, anchor="ls", stroke_width=sw, stroke_fill=PRETO)
        x += f.getlength(s) + fonte(F).getlength(" ")
    return img

if A.teste:
    for ts in A.teste.split(","):
        ts = float(ts)
        fr = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(ts), "-i", A.video, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
        import io
        bg = Image.open(io.BytesIO(fr)).convert("RGBA"); bg.alpha_composite(quadro(ts), (0, Y0))
        bg.convert("RGB").save(f"{A.saida}_{ts:05.2f}.png")
    sys.exit()

n = int(round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", A.video], capture_output=True, text=True).stdout) * FPS))
cmd = ["ffmpeg", "-y", "-v", "error", "-i", A.video, "-i", A.mix, "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{BAND}", "-r", str(FPS), "-i", "-",
       "-filter_complex", f"[0:v][2:v]overlay=0:{Y0}:format=auto,format=yuvj420p[v]", "-map", "[v]", "-map", "1:a:0",
       "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-color_range", "pc", "-colorspace", "bt470bg",
       "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", A.saida]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
vazio = np.zeros((BAND, W, 4), np.uint8).tobytes()
for f in range(n):
    t = f / FPS
    im = quadro(t)
    p.stdin.write(im.tobytes() if im.getbbox() else vazio)
p.stdin.close(); p.wait()
print(A.saida, len(grupos), "grupos de legenda", "ok" if p.returncode == 0 else f"ERRO {p.returncode}")
