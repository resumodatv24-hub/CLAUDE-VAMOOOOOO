# "Como da Primeira Vez": linhas de karaokê a partir da letra (layout) + tempos alinhados.
# Trechos entre parênteses = segunda voz (simultânea): mostrados acima da linha, em azul,
# preenchendo ao longo da linha principal. Gera letra_tempos.json, letra.txt e o .ass.
import json, sys, re

aligned, rawtr, layout, out_dir, ass_path = sys.argv[1:6]
OFFSET = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0
DUR = 201.09
TITLE = 'Como da Primeira Vez'

words = json.load(open(aligned))['words']
for w in words:
    w['word'] = w['word'].strip()
raw = [w for s in json.load(open(rawtr))['segments'] for w in s['words']]
norm = lambda s: re.sub(r'[^\wáéíóúâêôãõç]', '', s.lower())

# 1) início de palavra "esticado" até a pausa anterior: usa o início da transcrição independente
for i, w in enumerate(words):
    if w['end'] - w['start'] > 0.8:
        c = [r for r in raw if norm(r['word']) == norm(w['word']) and w['start'] - 0.2 <= r['start'] <= w['end'] - 0.1]
        if c and c[0]['start'] > w['start'] + 0.25:
            w['start'] = c[0]['start']
for w in words:                      # "Deixe" (a transcrição ouviu "Deixa")
    if w['word'] == 'Deixe' and abs(w['start'] - 109.74) < 0.05:
        w['start'] = 109.98
# 2) duração mínima de 0,12 s
for i, w in enumerate(words):
    if w['end'] - w['start'] < 0.12:
        ns = w['end'] - 0.12
        if i > 0:
            p = words[i - 1]
            ns = max(ns, p['start'] + 0.5 * (p['end'] - p['start']))
            p['end'] = min(p['end'], ns)
        w['start'] = ns
        if w['end'] - w['start'] < 0.12:
            w['end'] = w['start'] + 0.12
            if i + 1 < len(words):
                words[i + 1]['start'] = max(words[i + 1]['start'], w['end'])
for w in words:
    w['start'] = round(w['start'] + OFFSET, 3); w['end'] = round(w['end'] + OFFSET, 3)

# 3) casa palavras com o layout ("|" quebra a linha; "(...)" = segunda voz)
k, L = 0, []
for rl in open(layout):
    rl = rl.strip()
    if not rl: continue
    echo = ' '.join(re.findall(r'\(.*?\)', rl)) or None
    main = re.sub(r'\s*\(.*?\)', '', rl)
    parts = main.split('|')
    for pi, part in enumerate(parts):
        ws = []
        for t in part.split():
            assert words[k]['word'] == t, (words[k]['word'], t)
            ws.append(dict(text=t, start=words[k]['start'], end=words[k]['end'])); k += 1
        L.append(dict(start=ws[0]['start'], end=ws[-1]['end'], text=' '.join(w['text'] for w in ws),
                      words=ws, echo=echo if pi == len(parts) - 1 else None))
assert k == len(words), (k, len(words))

# segunda voz: palavras distribuídas (por nº de letras) ao longo da linha principal
for l in L:
    if l['echo']:
        toks = l['echo'].split(); tot = sum(len(t) for t in toks); t0, span = l['start'], l['end'] - l['start']
        acc, ew = 0, []
        for t in toks:
            s = t0 + span * acc / tot; acc += len(t); ew.append(dict(text=t, start=round(s, 3), end=round(t0 + span * acc / tot, 3)))
        l['echo_words'] = ew

def fmt(t): return f"{int(t // 60)}:{t % 60:05.2f}"
txt, pe = [f"{TITLE} — letra com tempos (início → fim de cada linha)", ""], 0
for n, l in enumerate(L, 1):
    l['n'] = n
    if l['start'] - pe > 4: txt.append(f"            ~~ instrumental {l['start'] - pe:.1f} s ~~")
    txt.append(f"{n:02d}  [{fmt(l['start'])} → {fmt(l['end'])}]  {l['text']}" + (f"   ‖ 2ª voz: {l['echo']}" if l['echo'] else ''))
    pe = l['end']
json.dump(dict(source='letra do usuário alinhada aos vocais (stable-ts align, faster-whisper large-v3)',
               offset_aplicado=OFFSET,
               nota='echo = segunda voz (entre parênteses), cantada junto; tempos aproximados ao longo da linha',
               lines=L), open(out_dir + '/letra_tempos.json', 'w'), ensure_ascii=False, indent=1)
open(out_dir + '/letra.txt', 'w').write('\n'.join(txt) + '\n')

# ---------------- ASS ----------------
YEL = '&H001AE1FF'           # #FFE11A
BLUE = '&H00FFD84F'          # #4FD8FF (segunda voz)
CX, YC, YN, YP, YE = 960, 650, 772, 540, 556
NS = 72
def ts(t):
    t = max(0, t); cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"
def esc(s): return s.replace('{', '(').replace('}', ')')
def kara(ws, ev):
    parts, cur = [], int(round(ev * 100))
    for j, w in enumerate(ws):
        s = max(int(round(w['start'] * 100)), cur); e = max(int(round(w['end'] * 100)), s)
        if s > cur: parts.append(f"{{\\k{s - cur}}}")
        parts.append(f"{{\\kf{e - s}}}{esc(w['text'])}" + (' ' if j < len(ws) - 1 else '')); cur = e
    return ''.join(parts)

GLOW = r"\bord13\blur9\3c&H00508C&\3a&H70&\1a&HFF&\shad0"
ev = []
def add(layer, st, en, tx, style='Lyr'):
    if en > st: ev.append(f"Dialogue: {layer},{ts(st)},{ts(en)},{style},,0,0,0,,{tx}")
def both(st, en, pre, glow_txt, main_txt):
    add(0, st, en, '{' + pre + GLOW + '}' + glow_txt); add(1, st, en, '{' + pre + '}' + main_txt)

blocks, b = [], [0]
for i in range(1, len(L)):
    if L[i]['start'] - L[i - 1]['end'] > 4: blocks.append(b); b = [i]
    else: b.append(i)
blocks.append(b)
dots = []
for bl in blocks:
    first = L[bl[0]]
    T = {bl[0]: first['start'] - 1.0}
    for i in bl[1:]:
        T[i] = min(max(L[i - 1]['end'] + 0.08, L[i]['start'] - 1.0), L[i]['start'] - 0.3)
    for p, i in enumerate(bl):
        l = L[i]; st = T[i]; last = p == len(bl) - 1
        en = l['end'] + 0.7 if last else T[bl[p + 1]]
        plain = esc(l['text'])
        if p == 0:
            pre = f"\\an5\\pos({CX},{YC})" + ("\\fad(250,450)" if last else "\\fad(250,0)")
        else:
            pre = (f"\\an5\\move({CX},{YN},{CX},{YC},0,300)\\fscx{NS}\\fscy{NS}\\alpha&H50&"
                   f"\\t(0,300,\\fscx100\\fscy100\\alpha&H00&)" + ("\\fad(0,450)" if last else ""))
        both(st, en, pre, plain, kara(l['words'], st))
        if l['echo']:   # segunda voz acima da linha atual
            ep = f"\\an5\\pos({CX},{YE})\\fscx66\\fscy66\\fad(250,250)"
            add(0, st, en, '{' + ep + GLOW + '}' + esc(l['echo']))
            add(1, st, en, '{' + ep + f"\\1c{BLUE}" + '}' + kara(l['echo_words'], st))
        if not last:
            both(en, en + 0.3, f"\\an5\\move({CX},{YC},{CX},{YP})\\fad(0,300)\\fscx92\\fscy92", plain, kara(l['words'], en))
            nx = L[bl[p + 1]]; fade = "\\fad(300,0)" if p > 0 else "\\fad(250,0)"
            add(0, st, en, f"{{\\an5\\pos({CX},{YN})\\fscx{NS}\\fscy{NS}{fade}{GLOW}}}{esc(nx['text'])}")
            add(1, st, en, f"{{\\an5\\pos({CX},{YN})\\fscx{NS}\\fscy{NS}{fade}\\1c&HFFFFFF&\\alpha&H50&}}{esc(nx['text'])}")
    prev_end = L[bl[0] - 1]['end'] + 0.7 if bl[0] > 0 else 0.0
    if first['start'] - prev_end > 4: dots.append(first['start'])

def circle(r):
    c = 0.5523 * r
    return (f"m 0 {-r} b {c} {-r} {r} {-c} {r} 0 b {r} {c} {c} {r} 0 {r} "
            f"b {-c} {r} {-r} {c} {-r} 0 b {-r} {-c} {-c} {-r} 0 {-r}")
for s in dots:
    for j in range(3):
        add(2, s - 4.0, s - 3.0 + (2 - j) * 1.0, f"{{\\an7\\pos({CX - 70 + 70 * j},{YC})\\fad(300,250)\\p1}}{circle(17)}", 'Dot')

title_end = (dots[0] - 4.0 if dots and dots[0] < 20 else L[0]['start'] - 1.3) - 0.2
tt = r"\an5\pos(960,520)\fad(1200,900)\fscx94\fscy94\t(0,%d,\fscx104\fscy104)" % int((title_end - 0.4) * 1000)
add(2, 0.4, title_end, '{' + tt + r"\bord18\blur16\3c&H1AE1FF&\3a&H40&\1a&HFF&}" + TITLE, 'Title')
add(3, 0.4, title_end, '{' + tt + '}' + TITLE, 'Title')

head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Lyr,Anton,88,{YEL},&H00FFFFFF,&H00000000,&H90000000,0,0,0,0,100,100,1.5,0,1,6,3,5,0,0,0,1
Style: Dot,Anton,10,{YEL},{YEL},&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,2,7,0,0,0,1
Style: Title,Anton,150,&H00FFFFFF,&H00FFFFFF,&H001AE1FF,&H00000000,0,0,0,0,100,100,4,0,1,7,0,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
open(ass_path, 'w').write(head + '\n'.join(ev) + '\n')
print('\n'.join(txt))
print('contagens antes de:', [fmt(s) for s in dots], ' título até', fmt(title_end))
