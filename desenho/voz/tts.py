# Gera voice.wav frase por frase (Piper pt_BR faber via sherpa-onnx) e words.json com o tempo de cada palavra.
# Uso: python tts.py <pasta_do_modelo> <saida_dir>
import sys, json, re, numpy as np, soundfile as sf
from piper_tts import PiperVoice, SynthesisConfig
M, OUT = sys.argv[1], sys.argv[2]
SPEED = 1.05
# (frase, pausa depois em s)
FR = [
 ("Nessa cidade, tudo que você sonha vira realidade.", 0.12),
 ("Mas só por vinte e quatro horas.", 0.35),
 ("O padeiro sonhou que voava, e passou o dia entregando pão pela janela.", 0.25),
 ("A dona Cida sonhou com um dinossauro, e o prédio inteiro teve que levar ele pra passear.", 0.25),
 ("O Léo sonhou que chovia sorvete.", 0.12),
 ("Por sorte, ele tava com fome.", 0.1),
 ("Por azar, era sorvete de jiló.", 0.4),
 ("Até que uma noite, o seu Tião, o relojoeiro da praça, sonhou que o relógio da torre parava.", 0.25),
 ("E parou.", 0.45),
 ("Sabe o que isso quer dizer?", 0.08),
 ("Se o relógio não anda, as vinte e quatro horas nunca acabam.", 0.3),
 ("Agora o padeiro voa pra sempre, o dinossauro virou morador, e o Léo continua comendo jiló.", 0.3),
 ("E é por isso que ninguém nunca vai embora dessa cidade.", 0.6),
]
voice = PiperVoice.load(f"{M}/pt_BR-faber-medium.onnx", config_path=f"{M}/pt_BR-faber-medium.onnx.json")
SC = SynthesisConfig(length_scale=1/SPEED, noise_scale=0.6, noise_w_scale=0.7)
def vowels(w):  # peso de cada palavra ~ número de sílabas
    return max(1, len(re.findall(r"[aeiouáéíóúâêôãõà]+", w.lower())))
pieces, words, t = [], [], 0.25
sr = None
pieces.append(None)
for i, (txt, gap) in enumerate(FR):
    ch = list(voice.synthesize(txt, syn_config=SC)); sr = ch[0].sample_rate
    x = np.concatenate([c.audio_float_array for c in ch]).astype(np.float32)
    # corta silêncio das pontas
    env = np.abs(x) > 0.01
    idx = np.where(env)[0]; x = x[max(0, idx[0]-int(.02*sr)): idx[-1]+int(.04*sr)]
    dur = len(x)/sr
    ws = txt.split(); wt = [vowels(w) + (0.6 if re.search(r"[,.?]$", w) else 0) for w in ws]
    tot = sum(wt); c = t
    for w, k in zip(ws, wt):
        d = dur * k / tot
        words.append({"w": re.sub(r"[,.?]", "", w), "s": round(c, 3), "e": round(c + d, 3), "frase": i}); c += d
    pieces.append(x); pieces.append(np.zeros(int(gap*sr), np.float32)); t += dur + gap
pieces[0] = np.zeros(int(0.25*sr), np.float32)
y = np.concatenate(pieces); y = y / np.max(np.abs(y)) * 0.89
y = np.concatenate([y, np.zeros(max(0, int(40.0*sr) - len(y)), np.float32)])[: int(40.0*sr)]
sf.write(f"{OUT}/voice_raw.wav", y, sr)
json.dump(words, open(f"{OUT}/words.json", "w"), ensure_ascii=False, indent=0)
print("dur", len(y)/sr, "sr", sr)
for i in range(len(FR)): print(i, [w["s"] for w in words if w["frase"]==i][0], FR[i][0][:40])
