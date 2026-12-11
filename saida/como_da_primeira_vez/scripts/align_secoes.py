import sys, wave, json, numpy as np, stable_whisper
wav, layout, secp, outp = sys.argv[1:5]
w = wave.open(wav); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
import re
L = [re.sub(r'\(.*?\)', ' ', l.strip().lstrip('+ ').replace('|', ' ')) for l in open(layout) if l.strip()]
model = stable_whisper.load_faster_whisper('large-v3', device='cpu', compute_type='int8', cpu_threads=4)
out = []
for l0, l1, t0, t1 in json.load(open(secp)):
    text = ' '.join(' '.join(x.split()) for x in L[l0 - 1:l1])
    seg = a[int(t0 * 16000):int(t1 * 16000)].copy()
    f = 800; seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    res = model.align(seg, text, language='pt')
    ws = [dict(word=x.word, start=round(x.start + t0, 3), end=round(x.end + t0, 3), probability=x.probability)
          for s in res.segments for x in s.words]
    print(f'seção {l0}-{l1}: {len(ws)} palavras, {ws[0]["start"]:.2f}-{ws[-1]["end"]:.2f}', flush=True)
    out += ws
json.dump(dict(words=out), open(outp, 'w'), ensure_ascii=False, indent=1)
