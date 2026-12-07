"""Per-16th-step vocal features -> feats.npz"""
import numpy as np, librosa, soundfile as sf
from scipy.ndimage import maximum_filter, median_filter
d='/tmp/claude-0/s/555298223519/scratchpad/chart/in/'
v,sr0=sf.read(d+'Voices.ogg'); m=librosa.resample(v.mean(1), orig_sr=sr0, target_sr=22050); sr=22050
hop=128; fr=sr/hop; step=60/160/4
S=librosa.power_to_db(librosa.feature.melspectrogram(y=m,sr=sr,hop_length=hop,n_mels=96,fmax=8000))
Sm=maximum_filter(S,size=(3,1))
flux=np.maximum(0,S[:,2:]-Sm[:,:-2]).mean(0); flux=np.concatenate([[0,0],flux])
rms=librosa.feature.rms(y=m,hop_length=hop)[0]
C=librosa.feature.chroma_cqt(y=m,sr=sr,hop_length=hop)
f0,vf,vp=librosa.pyin(m,fmin=80,fmax=1000,sr=sr,hop_length=hop,frame_length=2048)
t=np.arange(len(flux))/fr
n=int(t[-1]/step)
F=dict(flux=np.zeros(n),rms=np.zeros(n),cnov=np.zeros(n),pc=np.zeros(n,int),midi=np.full(n,np.nan),chroma=np.zeros((n,12)))
prevc=None
for i in range(n):
    c0=i*step
    w=(t>=c0-0.03)&(t<c0+0.04); F['flux'][i]=flux[w].max()
    b=(t>=c0)&(t<c0+step); F['rms'][i]=rms[b].mean()
    cc=C[:,b].mean(1); F['chroma'][i]=cc; F['pc'][i]=int(np.argmax(cc))
    ff=f0[b]; ff=ff[~np.isnan(ff)]
    if len(ff)>=2: F['midi'][i]=np.median(librosa.hz_to_midi(ff))
    if prevc is not None:
        F['cnov'][i]=1-np.dot(cc,prevc)/(np.linalg.norm(cc)*np.linalg.norm(prevc)+1e-9)
    prevc=cc
np.savez('feats.npz',**F)
print('steps',n)
