import json, subprocess, sys, wave, numpy as np
video, js, wav = sys.argv[1:4]
L = json.load(open(js))['lines']
cands = []
for l in L:
    ws = l['words']
    for i in range(1, len(ws)):
        if ws[i]['start'] - ws[i-1]['end'] >= 0.2 and ws[i]['start'] - l['start'] > 0.3:
            cands.append((ws[i]['start'], ws[i]['text'], l['n']))
pick = [cands[int(k)] for k in np.linspace(0, len(cands) - 1, 6)]
w = wave.open(wav); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
def purple(t0, dur):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t0:.3f}', '-i', video, '-t', f'{dur:.3f}',
                          '-vf', 'crop=1920:110:0:595', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, 110, 1920, 3).astype(int)
    m = (f[..., 0] > 235) & (f[..., 1] > 212) & (f[..., 2] < 90)
    return m.sum((1, 2))
print(f"{'palavra':14s} {'JSON':>8s} {'amarelo começa':>12s} {'dif':>7s} {'voz começa':>11s} {'dif':>7s}")
for t, txt, n in pick:
    t0 = t - 0.4
    c = purple(t0, 0.8)
    base = c[:10].max()
    k = next(i for i in range(10, len(c)) if c[i] > base + 40)
    # interpola o instante entre o último quadro "parado" e o primeiro que cresceu
    tv = t0 + (k - 1) / 30 + (1 / 30) * (1 - (c[k] - base) / max(1, c[k] - c[k-1])) if c[k] > c[k-1] else t0 + k / 30
    tv = t0 + (k - 1) / 30 + 1 / 30 * max(0, min(1, 1 - (c[k] - base) / max(1, c[k] - c[k - 1])))
    seg = a[int((t - 0.4) * 16000):int((t + 0.4) * 16000)]
    e = 20 * np.log10(np.sqrt(np.convolve(seg ** 2, np.ones(160) / 160, 'valid')) + 1e-9)
    floor = np.percentile(e[:3000], 20)
    on = next(i for i in range(len(e)) if i > 2400 and e[i] > floor + 10) if (e[2400:] > floor + 10).any() else None
    ta = t - 0.4 + on / 16000 if on is not None else float('nan')
    print(f"{txt:14s} {t:8.2f} {tv:12.2f} {(tv - t) * 1000:+6.0f}ms {ta:11.2f} {(ta - t) * 1000:+6.0f}ms  (linha {n})")
