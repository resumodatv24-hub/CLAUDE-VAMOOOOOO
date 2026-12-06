# Encaixa a narração gravada pelo usuário (ElevenLabs ou qualquer outra) no vídeo cronometrado na voz-guia:
#   1. acha os trechos de fala pelos silêncios (ffmpeg silencedetect) e corta 85 % de cada silêncio (sobra 15 % da
#      pausa original: cortar tudo deixa a fala corrida e o vídeo acelerado demais);
#   2. descobre sozinho quais frases do roteiro cada trecho fala (programação dinâmica: duração do trecho x sílabas);
#   3. põe cada trecho no instante em que a voz-guia falava as mesmas palavras (melhor encaixe palavra a palavra);
#   4. segura os picos da voz (vozes do ElevenLabs têm picos muito altos: sem isso a mixagem fica baixa).
# Saída: <saida>/voice_el.wav (48 kHz, duração exata do vídeo) e <saida>/words.json (tempo de cada palavra, na voz nova).
#
# uso: python encaixa.py narracao.mp3 roteiro.txt words_guia.json <saida> [--dur 60] [--depois "No dia seguinte=21.98" ...]
#   roteiro.txt     o mesmo texto mandado pro ElevenLabs (pontuação importa: os cortes caem em . , : ; ? !)
#   words_guia.json tempos das palavras da voz-guia (o vídeo foi cronometrado nela): [{"w": "Nessa", "s": 0.25, "e": 0.53}, ...]
#   --depois        o trecho que começa com esse texto não pode começar antes desse tempo (troca de cena)
import sys, json, re, subprocess, argparse, unicodedata
import numpy as np, soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d

ap = argparse.ArgumentParser()
ap.add_argument("audio"); ap.add_argument("roteiro"); ap.add_argument("guia"); ap.add_argument("saida")
ap.add_argument("--dur", type=float, default=60.0)
ap.add_argument("--depois", action="append", default=[])
ap.add_argument("--silencio", type=float, default=0.18, help="pausa mínima (s) que separa trechos")
ap.add_argument("--db", type=float, default=-40, help="nível de silêncio (dB)")
ap.add_argument("--corta", type=float, default=0.85, help="quanto de cada pausa entre frases é cortado (0,85 = sobra 15 %%)")
A = ap.parse_args()
SR = 48000

raw = subprocess.run(["ffmpeg", "-v", "error", "-i", A.audio, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).copy()
log = subprocess.run(["ffmpeg", "-i", A.audio, "-af", f"silencedetect=n={A.db}dB:d={A.silencio}", "-f", "null", "-"], capture_output=True, text=True).stderr
st_ = [float(v) for v in re.findall(r"silence_start: ([\d.]+)", log)]; en_ = [float(v) for v in re.findall(r"silence_end: ([\d.]+)", log)]
if not st_ or st_[0] > 0.05: en_ = [0.0] + en_                    # começa falando
if len(en_) > len(st_): st_ = st_ + [len(x) / SR]                    # termina falando
segs = [(a, b) for a, b in zip(en_, st_[1:] if st_ and st_[0] < en_[0] else st_) if b - a > 0.2]

# pedaços do roteiro (entre pontuações) com as palavras normalizadas
norm = lambda w: unicodedata.normalize("NFC", re.sub(r"[^\wÀ-ÿ'-]", "", w)).lower()
texto = open(A.roteiro, encoding="utf-8").read()
# cada pedaço guarda se termina em ponto (pausa certa na gravação) ou em vírgula (pausa que pode não vir)
partes = re.split(r"([.,:;?!…]+|\n)", texto)
pedacos, forte = [], []
for i in range(0, len(partes), 2):
    ws = [w for w in partes[i].split() if norm(w)]
    sep = partes[i + 1] if i + 1 < len(partes) else "."
    if ws: pedacos.append(ws); forte.append(bool(re.search(r"[.:?!…\n]", sep)))
    elif pedacos and re.search(r"[.:?!…\n]", sep): forte[-1] = True
W = json.load(open(A.guia, encoding="utf-8"))
gw = [norm(w["w"]) for w in W]
flat = [norm(w) for p in pedacos for w in p]
if flat != gw:
    i = next((k for k, (a, b) in enumerate(zip(flat, gw)) if a != b), min(len(flat), len(gw)))
    sys.exit(f"o roteiro e a voz-guia não têm as mesmas palavras (palavra {i}: roteiro {flat[i:i+4]} x guia {gw[i:i+4]})")
sil = lambda w: max(1, len(re.findall(r"[aeiouáéíóúâêôãõày]+", w.lower())))
psil = [sum(sil(w) for w in p) for p in pedacos]
D = [b - a for a, b in segs]
rate = sum(D) / sum(psil)

# alinhamento: grupos contíguos de trechos <-> grupos contíguos de pedaços
n, m = len(segs), len(pedacos)
INF = 1e9
dp = np.full((n + 1, m + 1), INF); bk = {}
dp[0, 0] = 0
for i in range(n + 1):
    for j in range(m + 1):
        if dp[i, j] >= INF: continue
        for a in range(1, 4):
            for b in range(1, 6):
                if i + a > n or j + b > m: continue
                dd = segs[i + a - 1][1] - segs[i][0]; ss = sum(psil[j:j + b]) * rate
                c = dp[i, j] + np.log(dd / ss) ** 2 + 0.35 * (a - 1) + sum(1.5 if forte[q] else 0.04 for q in range(j, j + b - 1))
                if c < dp[i + a, j + b]: dp[i + a, j + b] = c; bk[(i + a, j + b)] = (i, j)
if dp[n, m] >= INF: sys.exit(f"não consegui casar {n} trechos com {m} pedaços do roteiro: confira se a gravação segue o texto")
grupos, ij = [], (n, m)
while ij != (0, 0):
    pi, pj = bk[ij]; grupos.append(((segs[pi][0], segs[ij[0] - 1][1]), [w for p in pedacos[pj:ij[1]] for w in p])); ij = (pi, pj)
grupos.reverse()

depois = {}
for d in A.depois:
    k, v = d.rsplit("=", 1); depois[" ".join(norm(w) for w in k.split())] = float(v)

# segura os picos: teto 14 dB acima do RMS da fala
spk = np.concatenate([x[int(a * SR):int(b * SR)] for a, b in segs])
rms = float(np.sqrt(np.mean(spk ** 2))) + 1e-9
ceil_ = rms * 10 ** (14 / 20)
for _ in range(3):
    need = np.minimum(1.0, ceil_ / (np.abs(x) + 1e-9))
    x = x * uniform_filter1d(minimum_filter1d(need, int(0.012 * SR)), int(0.006 * SR))

y = np.zeros(int(A.dur * SR), np.float32)
words, k, prev_end, rows, fim_orig = [], 0, 0.0, [], None
for (s, e_), ws in grupos:
    ref = W[k:k + len(ws)]; k += len(ws)
    d = e_ - s; wt = [sil(w) for w in ws]; tot = sum(wt); c = 0.0; est = []
    for w, q in zip(ws, wt): est.append((c, c + d * q / tot)); c += d * q / tot
    off = float(np.mean([r["s"] - a for r, (a, b) in zip(ref, est)]))   # melhor encaixe nas palavras da guia
    chave = " ".join(norm(w) for w in ws)
    mn = max([v for kk, v in depois.items() if chave.startswith(kk)] or [0])
    pausa = 0.08 if fim_orig is None else max(0.08, (1 - A.corta) * (s - fim_orig))   # sobra 15 % da pausa gravada
    t0 = max(off, prev_end + pausa, 0.05, mn)
    a0, a1 = int(max(0, s - 0.03) * SR), int((e_ + 0.08) * SR)
    piece = x[a0:a1].copy(); f = int(0.01 * SR)
    piece[:f] *= np.linspace(0, 1, f); piece[-int(0.04 * SR):] *= np.linspace(1, 0, int(0.04 * SR))
    p0 = int((t0 - 0.03) * SR)
    if p0 >= len(y): sys.exit(f"a fala passou do fim do vídeo ({A.dur} s): grave mais rápido ou aumente --dur")
    y[p0:p0 + len(piece)] += piece[: len(y) - p0]
    for w, (a, b) in zip(ws, est): words.append({"w": w, "s": round(t0 + a, 3), "e": round(t0 + b, 3), "frase": len(rows)})
    rows.append((" ".join(ws), ref[0]["s"], t0, d)); prev_end = t0 + d; fim_orig = e_
y = y / (np.max(np.abs(y)) + 1e-9) * 0.89
sf.write(f"{A.saida}/voice_el.wav", y, SR)
json.dump(words, open(f"{A.saida}/words.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"{len(segs)} trechos de fala -> {len(grupos)} grupos")
print(" guia  ->  novo  (dur)  texto")
for g, r, t0, d in rows: print(f"{r:6.2f} -> {t0:6.2f} ({d:4.2f}s) {'⚠ ' if abs(t0 - r) > 0.35 else ''}{g}")
print("fim da fala", round(prev_end, 2), "s de", A.dur)
