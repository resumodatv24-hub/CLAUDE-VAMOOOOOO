import sys, wave, json, numpy as np, stable_whisper
wav, txtp, outp = sys.argv[1:4]
w = wave.open(wav); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
L = [l.strip() for l in open(txtp)]
# seções (linhas do arquivo do usuário, 1-based inclusive) e janela de áudio em segundos
secs = [((1, 25), 13.3, 75.4), ((27, 28), 75.0, 87.4), ((30, 40), 87.0, 113.0), ((42, 54), 135.5, 172.0), ((56, 56), 171.6, 176.3)]
model = stable_whisper.load_faster_whisper('large-v3', device='cpu', compute_type='int8', cpu_threads=4)
out = []
for (l0, l1), t0, t1 in secs:
    text = ' '.join(x for x in L[l0 - 1:l1] if x)
    seg = a[int(t0 * 16000):int(t1 * 16000)].copy()
    f = 800; seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    res = model.align(seg, text, language='pt')
    ws = [dict(word=x.word, start=round(x.start + t0, 3), end=round(x.end + t0, 3), probability=x.probability)
          for s in res.segments for x in s.words]
    print(f'seção {l0}-{l1}: {len(ws)} palavras, {ws[0]["start"]:.2f}-{ws[-1]["end"]:.2f}', flush=True)
    out += ws
json.dump(dict(words=out), open(outp, 'w'), ensure_ascii=False, indent=1)
