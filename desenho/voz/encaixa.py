# Encaixa a narração gravada (ElevenLabs) no vídeo já pronto: acha os trechos de fala pelos silêncios, corta os
# silêncios e põe cada trecho no tempo em que a voz de referência (Piper, words_piper.json) falava as mesmas palavras.
# Uso: python encaixa.py narracao.mp3 words_piper.json saida_dir
import sys, json, re, subprocess, numpy as np, soundfile as sf
SRC, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
SR = 48000
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", SRC, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).copy()
# trechos de fala: entre os silêncios que o ffmpeg acha (-40 dB, >= 0,18 s)
log = subprocess.run(["ffmpeg", "-i", SRC, "-af", "silencedetect=n=-40dB:d=0.18", "-f", "null", "-"], capture_output=True, text=True).stderr
st_ = [float(v) for v in re.findall(r"silence_start: ([\d.]+)", log)]; en_ = [float(v) for v in re.findall(r"silence_end: ([\d.]+)", log)]
segs = list(zip(en_, st_[1:] if st_ and st_[0] < en_[0] else st_))
segs = [s for s in segs if s[1] - s[0] > 0.2]
W = json.load(open(REF))
# palavras de cada trecho (a gravação segue o roteiro; os cortes caem nas vírgulas/pontos)
GROUPS = ["Nessa cidade tudo que você sonha vira realidade", "Mas só por vinte e quatro horas",
          "Uma noite o Caio sonhou com a menina dos sonhos dele", "E quando abriu a porta de manhã", "lá estava ela do outro lado da rua",
          "Ele passou o dia inteiro criando coragem pra dar oi", "Mas quando o sol começou a ir embora", "o Caio ficou triste",
          "Vinte e quatro horas", "Ela ia sumir", "No dia seguinte ele abriu a porta devagar", "E ela continuava lá",
          "Aí ela atravessou a rua e disse", "eu sonhei com você", "E foi aí que o Caio entendeu",
          "Quando duas pessoas sonham o mesmo sonho", "ele dura pra sempre"]
assert len(segs) == len(GROUPS), (len(segs), segs)
# trechos que não podem começar antes da troca de cena (s)
MINSTART = {"No dia seguinte ele abriu a porta devagar": 21.98}
vow = lambda w: max(1, len(re.findall(r"[aeiouáéíóúâêôãõà]+", w.lower())))
y = np.zeros(int(40.0 * SR), np.float32)
words, k, prev_end, rows = [], 0, 0.0, []
for (s, e_), g in zip(segs, GROUPS):
    ws = g.split(); ref = W[k:k + len(ws)]; k += len(ws)
    assert [w["w"] for w in ref] == ws, (ref, ws)
    d = e_ - s; wt = [vow(w) for w in ws]; tot = sum(wt); c = 0.0; est = []
    for w, q in zip(ws, wt): est.append((c, c + d * q / tot)); c += d * q / tot
    off = float(np.mean([r["s"] - a for r, (a, b) in zip(ref, est)]))   # melhor encaixe das palavras
    t0 = max(off, prev_end + 0.08, 0.05, MINSTART.get(g, 0))
    a0, a1 = int((s - 0.03) * SR), int((e_ + 0.08) * SR)
    piece = x[a0:a1].copy(); f = int(0.01 * SR)
    piece[:f] *= np.linspace(0, 1, f); piece[-int(0.04 * SR):] *= np.linspace(1, 0, int(0.04 * SR))
    p0 = int((t0 - 0.03) * SR); y[p0:p0 + len(piece)] += piece[: len(y) - p0]
    for w, (a, b) in zip(ws, est): words.append({"w": w, "s": round(t0 + a, 3), "e": round(t0 + b, 3), "frase": len(rows)})
    rows.append((g, ref[0]["s"], t0, d)); prev_end = t0 + d
y = y / np.max(np.abs(y)) * 0.89
sf.write(f"{OUT}/voice_el.wav", y, SR)
json.dump(words, open(f"{OUT}/words.json", "w"), ensure_ascii=False, indent=0)
for g, r, t0, d in rows: print(f"{r:6.2f} -> {t0:6.2f} ({d:4.2f}s) {g}")
print("fim da fala", round(prev_end, 2))
