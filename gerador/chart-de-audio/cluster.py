import numpy as np, librosa, soundfile as sf
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.mixture import GaussianMixture
d='/tmp/claude-0/s/555298223519/scratchpad/chart/in/'
v,sr=sf.read(d+'Voices.ogg'); m=librosa.resample(v.mean(1), orig_sr=sr, target_sr=22050); sr=22050
hop=256; beat=60/160
mf=librosa.feature.mfcc(y=m,sr=sr,n_mfcc=20,hop_length=hop)
rms=librosa.feature.rms(y=m,hop_length=hop)[0]
con=librosa.feature.spectral_contrast(y=m,sr=sr,hop_length=hop)
flat=librosa.feature.spectral_flatness(y=m,hop_length=hop)[0]
t=librosa.times_like(rms,sr=sr,hop_length=hop)
nb=int(t[-1]/beat)
X=[];B=[]
for b in range(nb):
    k=(t>=b*beat)&(t<(b+1)*beat)&(rms>0.03)
    if k.sum()<8: continue
    X.append(np.concatenate([mf[1:,k].mean(1), mf[1:,k].std(1), con[:,k].mean(1), [np.log(flat[k].mean())]])); B.append(b)
X=StandardScaler().fit_transform(np.array(X))
for K in (2,3,4):
    lab=KMeans(K,n_init=20,random_state=0).fit_predict(X)
    lm=dict(zip(B,lab))
    print('K',K)
    line=''
    for s in range(nb//4+1):
        line+=''.join(str(lm[b]) if b in lm else '.' for b in range(s*4,s*4+4))+(' ' )
        if s%8==7: print(f'{s-7:3d}',line); line=''
    print(f'{s - s%8:3d}', line)
