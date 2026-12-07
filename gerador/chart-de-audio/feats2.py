import numpy as np, librosa, soundfile as sf
d='/tmp/claude-0/s/555298223519/scratchpad/chart/in/'
v,sr0=sf.read(d+'Voices.ogg'); m=librosa.resample(v.mean(1), orig_sr=sr0, target_sr=22050); sr=22050
hop=128; fr=sr/hop; step=60/160/4
C=np.abs(librosa.cqt(m,sr=sr,hop_length=hop,fmin=librosa.note_to_hz('C2'),n_bins=60,bins_per_octave=12))
C=librosa.amplitude_to_db(C,ref=np.max)
D=np.maximum(0,C[:,3:]-C[:,:-3]); D=np.concatenate([np.zeros((60,3)),D],1)
t=np.arange(C.shape[1])/fr
F=dict(np.load('feats.npz'))
n=len(F['flux']); on_pitch=np.full(n,np.nan); on_str=np.zeros(n)
for i in range(n):
    w=(t>=i*step-0.02)&(t<i*step+0.05)
    dd=D[:,w].max(1)
    # new energy, weighted by the note's level, low notes favoured less (drone)
    sc=dd*np.clip((C[:,w].max(1)+60)/60,0,1)
    k=int(np.argmax(sc)); on_str[i]=sc[k]
    on_pitch[i]=36+k if sc[k]>3 else np.nan
F['onpitch']=on_pitch; F['onstr']=on_str
np.savez('feats.npz',**F)
print('steps with onset pitch', np.isfinite(on_pitch).sum(), 'of', n)
