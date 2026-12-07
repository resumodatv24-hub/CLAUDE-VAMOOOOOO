import numpy as np, librosa, soundfile as sf, json, sys
from PIL import Image, ImageDraw
d='/tmp/claude-0/s/555298223519/scratchpad/chart/in/'
chart=json.load(open(sys.argv[1]))['song']; t0,t1=float(sys.argv[2]),float(sys.argv[3]); out=sys.argv[4]
v,sr=sf.read(d+'Voices.ogg'); m=librosa.resample(v.mean(1),orig_sr=sr,target_sr=22050); sr=22050
seg=m[int(t0*sr):int(t1*sr)]
S=librosa.amplitude_to_db(np.abs(librosa.stft(seg,n_fft=2048,hop_length=128)),ref=np.max)
H=300; fr=np.linspace(0,sr/2,S.shape[0]); lf=np.geomspace(100,4000,H); S=S[np.searchsorted(fr,lf).clip(0,S.shape[0]-1)][::-1]
W=1800; im=Image.new('RGB',(W,H+200),(20,20,30))
im.paste(Image.fromarray((((S+70)/70).clip(0,1)*255).astype(np.uint8)).convert('RGB').resize((W,H)),(0,0))
dr=ImageDraw.Draw(im); X=lambda ms:(ms/1000-t0)/(t1-t0)*W
beat=60/160
for b in range(int(t0/beat),int(t1/beat)+1):
    x=X(b*beat*1000); dr.line([(x,0),(x,H+200)],fill=(200,0,0) if b%4==0 else (60,60,90),width=2 if b%4==0 else 1)
    if b%4==0: dr.text((x+3,H+2),str(b//4),fill=(255,255,0))
cols=[(194,75,153),(0,255,255),(18,250,5),(249,57,63)]
for sec in chart['notes']:
    for t,l,su in [n[:3] for n in sec['sectionNotes']]:
        if not (t0*1000<=t<=t1*1000): continue
        y=H+20+(l%4)*20+(0 if l>=4 else 95); x=X(t)
        if su: dr.rectangle([x,y+6,X(t+su),y+12],fill=cols[l%4])
        dr.ellipse([x-6,y,x+6,y+16],fill=cols[l%4])
dr.text((4,H+20),'OPP',fill=(255,255,255)); dr.text((4,H+115),'BF',fill=(255,255,255))
im.save(out)
