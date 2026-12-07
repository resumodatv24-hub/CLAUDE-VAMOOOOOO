"""Build Easy/Normal/Hard psych_v1 charts from feats.npz."""
import numpy as np, json, os, sys
BPM=160; BEAT=60000/BPM; STEP=BEAT/4; SEC=BEAT*4
F=np.load('feats.npz'); n=len(F['flux'])
OUT=sys.argv[1]; SONG=sys.argv[2]; KEY=sys.argv[3]
# --- who sings: 4-section blocks starting with the opponent, the last extra section joins the previous (BF) block
parts=[(9,25),(33,73),(81,97)]
who={}
for a,b in parts:
    for s in range(a,b+1):
        blk=(min(s,b-1 if (b-a+1)%4==1 else b)-a)//4
        who[s]='opp' if blk%2==0 else 'bf'
# --- step score
flux=F['flux']; rms=F['rms']; cnov=F['cnov']
score=np.zeros(n)
for s in who:
    i0,i1=s*16,min(n,s*16+16)
    w=slice(max(0,i0-32),min(n,i1+32))
    fz=(flux[i0:i1]-np.median(flux[w]))/(np.std(flux[w])+1e-6)
    cz=(cnov[i0:i1]-np.median(cnov[w]))/(np.std(cnov[w])+1e-6)
    rise=np.maximum(0,np.log(rms[i0:i1]+1e-4)-np.log(np.r_[rms[i0-1:i0],rms[i0:i1-1]]+1e-4))
    score[i0:i1]=fz+0.6*cz+2.0*rise
    score[i0:i1][rms[i0:i1]<0.02]=-9
# beat-position bonus: on-beat 8ths more likely in FNF charts
pos=np.arange(n)%4
score+=np.where(pos==0,0.6,np.where(pos==2,0.3,-0.2))
def pick(maxper, grid, thr, mingap):
    sel=[]
    for s in sorted(who):
        idx=[i for i in range(s*16,min(n,s*16+16)) if i%grid==0 and score[i]>thr]
        idx=sorted(idx,key=lambda i:-score[i])
        keep=[]
        for i in idx:
            if len(keep)>=maxper: break
            if all(abs(i-k)>=mingap for k in keep): keep.append(i)
        # every sung section gets at least its strongest grid step
        if not keep:
            cand=[i for i in range(s*16,min(n,s*16+16)) if i%grid==0 and rms[i]>0.03]
            if cand: keep=[max(cand,key=lambda i:score[i])]
        sel+=sorted(keep)
    return sel
# --- pitch per step (continuous where pyin works, otherwise chroma pitch class near the previous pitch)
def pitch_at(i,prev):
    if not np.isnan(F['midi'][i]): return F['midi'][i]
    pc=int(F['onpitch'][i])%12 if np.isfinite(F['onpitch'][i]) else F['pc'][i]
    if prev is None: return 60+pc
    c=prev-((prev-pc)%12); cands=[c,c+12,c-12]; return min(cands,key=lambda x:abs(x-prev))
def lanes_for(steps):
    # per 4-section phrase: rank pitches into 4 lanes (L<D<U<R), equal pitch -> same lane
    out={}
    blocks={}
    for i in steps: blocks.setdefault((who[i//16], (i//16 - next(a for a,b in parts if a<=i//16<=b))//4, next(a for a,b in parts if a<=i//16<=b)),[]).append(i)
    for key,idx in blocks.items():
        prev=None; ps=[]
        for i in idx:
            p=pitch_at(i,prev); ps.append(p); prev=p
        ps=np.array(ps); q=np.quantile(ps,[0.25,0.5,0.75])
        lane=[int(np.searchsorted(q,p)) for p in ps]
        # avoid long same-lane runs when pitch moves a little: nudge by contour
        for k in range(1,len(lane)):
            d=ps[k]-ps[k-1]
            if lane[k]==lane[k-1] and abs(d)>=0.7: lane[k]=min(3,max(0,lane[k]+(1 if d>0 else -1))) if 0<lane[k]+(1 if d>0 else -1)<3 or True else lane[k]
        # playability: no 16th jacks, no runs of 3+ on one arrow (alternate with a neighbour
        # in the direction the melody moves next)
        for k in range(1,len(lane)):
            gap=idx[k]-idx[k-1]
            run=1
            while k-run>=0 and lane[k-run]==lane[k]: run+=1
            if lane[k]==lane[k-1] and (gap<2 or run>=3):
                up = (k+1<len(ps) and ps[k+1]>ps[k]) or lane[k]==0
                cand=lane[k]+(1 if up else -1)
                if not 0<=cand<=3: cand=lane[k]-(1 if up else -1)
                lane[k]=cand
        for i,l in zip(idx,lane): out[i]=l
    return out
def sustains(steps, minlen):
    out={}
    for k,i in enumerate(steps):
        nxt=steps[k+1] if k+1<len(steps) else i+16
        j=i+1
        while j<min(nxt,n) and j//16 in who and rms[j]>0.04 and np.dot(F['chroma'][j],F['chroma'][i])/(np.linalg.norm(F['chroma'][j])*np.linalg.norm(F['chroma'][i])+1e-9)>0.8 and flux[j]<np.median(flux)*2.5: j+=1
        L=j-i
        out[i]=(L-1)*STEP if L>=minlen else 0
    return out
cfg={'easy':dict(maxper=4,grid=4,thr=0.3,mingap=4,minsus=6,speed=2.1),
     'normal':dict(maxper=7,grid=2,thr=0.4,mingap=2,minsus=4,speed=2.5),
     'hard':dict(maxper=11,grid=1,thr=0.5,mingap=1,minsus=4,speed=2.9)}
stats={}
for diff,c in cfg.items():
    steps=pick(c['maxper'],c['grid'],c['thr'],c['mingap'])
    lanes=lanes_for(steps); sus=sustains(steps,c['minsus'])
    sections=[]
    for s in range(int(n/16)+1):
        w=who.get(s)
        notes=[]
        for i in steps:
            if i//16==s:
                lane=lanes[i]+(0 if w=='bf' else 4)
                notes.append([round(i*STEP,3), lane, round(sus[i],3)])
        sections.append(dict(sectionNotes=notes,sectionBeats=4,mustHitSection=(w=='bf') if w else (sections[-1]['mustHitSection'] if sections else False),
                             gfSection=False,altAnim=False,changeBPM=False,bpm=BPM))
    events=[[round(a*SEC,3),[["Add Camera Zoom","0.03","0.06"]]] for a,b in parts]
    events.append([round((parts[-1][1]+1)*SEC - BEAT,3),[["Hey!","bf","0.6"]]])
    song=dict(song=SONG,notes=sections,events=events,bpm=BPM,needsVoices=True,speed=c['speed'],offset=0,
              player1='bf',player2='dad',gfVersion='gf',stage='stage',format='psych_v1')
    suf='' if diff=='normal' else '-'+diff
    os.makedirs(f'{OUT}/data/{KEY}',exist_ok=True)
    json.dump({'song':song},open(f'{OUT}/data/{KEY}/{KEY}{suf}.json','w'),separators=(',',':'))
    pl=sum(1 for i in steps if who[i//16]=='bf'); stats[diff]=(len(steps),pl,len(steps)-pl,sum(1 for i in steps if sus[i]>0))
print('who:',''.join('O' if who.get(s)=='opp' else ('B' if who.get(s)=='bf' else '.') for s in range(100)))
for k,v in stats.items(): print(k,'total',v[0],'player',v[1],'opp',v[2],'sustains',v[3])
