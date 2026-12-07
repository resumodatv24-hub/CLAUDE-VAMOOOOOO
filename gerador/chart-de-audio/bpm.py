import numpy as np, librosa
d='/tmp/claude-0/s/555298223519/scratchpad/chart/in/'
y, sr = librosa.load(d+'Inst.ogg', sr=44100, mono=True)
hop=128
o = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, aggregate=np.median)
fr = sr/hop
o = o - o.mean()
def score(bpm, sub=1):
    period = 60/bpm/sub*fr
    n = int(len(o)/period)
    best=(-1e9,0)
    for ph in np.linspace(0, period, 64, endpoint=False):
        idx = (ph + np.arange(n)*period).astype(int)
        s = o[idx].mean()
        if s>best[0]: best=(s, ph/fr)
    return best
res=[]
for bpm in np.arange(100,180,0.05):
    s,ph = score(bpm)
    res.append((s,bpm,ph))
res.sort(reverse=True)
for r in res[:10]: print(round(r[1],2), round(r[0],4), round(r[2],4))
