# Voz-guia: lê o roteiro (o mesmo .txt mandado pro ElevenLabs) com o Piper pt_BR e tira o tempo de cada palavra.
# O vídeo é cronometrado nessa voz enquanto a narração de verdade não chega; depois o encaixa.py põe a voz do
# ElevenLabs nesses mesmos tempos.
# uso: python voz_guia.py <pasta do modelo pt_BR-faber-medium> roteiro.txt <saida> [--dur 60] [--vel 0.95]  (10 % mais lenta que a 1,05 de antes: o ritmo do vídeo ficou 10 % mais calmo)
#   cada linha do roteiro é uma frase; linha em branco = pausa maior (troca de bloco).
# saída: <saida>/voice_guia.wav e <saida>/words_guia.json  [{"w", "s", "e", "frase"}]
import sys, json, re, argparse
import numpy as np, soundfile as sf
from piper_tts import PiperVoice, SynthesisConfig

ap = argparse.ArgumentParser()
ap.add_argument("modelo"); ap.add_argument("roteiro"); ap.add_argument("saida")
ap.add_argument("--dur", type=float, default=60.0); ap.add_argument("--vel", type=float, default=0.95)
ap.add_argument("--pausa", type=float, default=0.45); ap.add_argument("--pausa-bloco", type=float, default=0.8)
A = ap.parse_args()

linhas = open(A.roteiro, encoding="utf-8").read().splitlines()
FR = []
for i, l in enumerate(linhas):
    if not l.strip(): continue
    prox_branca = i + 1 < len(linhas) and not linhas[i + 1].strip()
    FR.append((l.strip(), A.pausa_bloco if prox_branca else A.pausa))
voice = PiperVoice.load(f"{A.modelo}/pt_BR-faber-medium.onnx", config_path=f"{A.modelo}/pt_BR-faber-medium.onnx.json")
SC = SynthesisConfig(length_scale=1 / A.vel, noise_scale=0.6, noise_w_scale=0.7)
sil = lambda w: max(1, len(re.findall(r"[aeiouáéíóúâêôãõày]+", w.lower())))
PONT = r"[.,:;?!…\"“”]"
pieces, words, t, sr = [], [], 0.25, None
for i, (txt, gap) in enumerate(FR):
    ch = list(voice.synthesize(txt, syn_config=SC)); sr = ch[0].sample_rate
    x = np.concatenate([c.audio_float_array for c in ch]).astype(np.float32)
    idx = np.where(np.abs(x) > 0.01)[0]; x = x[max(0, idx[0] - int(.02 * sr)): idx[-1] + int(.04 * sr)]
    dur = len(x) / sr
    ws = [w for w in txt.split() if re.sub(PONT, "", w)]
    wt = [sil(w) + (0.6 if re.search(PONT + "$", w) else 0) for w in ws]
    tot = sum(wt); c = t
    for w, k in zip(ws, wt):
        d = dur * k / tot
        words.append({"w": re.sub(PONT, "", w), "s": round(c, 3), "e": round(c + d, 3), "frase": i}); c += d
    if not pieces: pieces.append(np.zeros(int(0.25 * sr), np.float32))
    pieces.append(x); pieces.append(np.zeros(int(gap * sr), np.float32)); t += dur + gap
y = np.concatenate(pieces); y = y / np.max(np.abs(y)) * 0.89
if len(y) / sr > A.dur: print(f"AVISO: a voz-guia tem {len(y) / sr:.1f} s, mais que {A.dur} s: corte o roteiro")
y = np.concatenate([y, np.zeros(max(0, int(A.dur * sr) - len(y)), np.float32)])[: int(A.dur * sr)]
sf.write(f"{A.saida}/voice_guia.wav", y, sr)
json.dump(words, open(f"{A.saida}/words_guia.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"fim da fala {words[-1]['e']:.2f} s de {A.dur} s; {len(words)} palavras")
for i, (txt, _) in enumerate(FR): print(f"{[w['s'] for w in words if w['frase'] == i][0]:6.2f}  {txt[:60]}")
