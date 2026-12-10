# Monta linhas de karaokê a partir da letra do usuário + tempos alinhados por palavra,
# gera letra_tempos.json, letra.txt e karaoke.ass.
import json, sys, math

aligned, lyrics, out_dir, ass_path = sys.argv[1:5]
OFFSET = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
DUR = 176.355
MAXC, MAXW = 40, 9
FUNC = {'o', 'a', 'os', 'as', 'de', 'da', 'do', 'que', 'e', 'é', 'um', 'uma', 'em', 'no',
        'na', 'pra', 'se', 'não', 'eu', 'te', 'me', 'pro', 'essa', 'isso'}

words = json.load(open(aligned))['words']
for w in words:
    w['word'] = w['word'].strip()

# correções manuais (backing vocals onde o alinhamento ficou incerto)
fix = {}
idx = [i for i, w in enumerate(words) if w['word'] in ('Sistemático,', 'oh-oh-oh')]
for i, (s, e) in zip(idx, [(75.22, 77.88), (78.00, 81.80), (82.46, 83.72), (83.80, 85.50)]):
    words[i]['start'], words[i]['end'] = s, e
m = [i for i, w in enumerate(words) if w['word'] == '(Mático)'][0]
words[m]['start'], words[m]['end'] = 173.40, 174.00

# duração mínima de 0,12 s por palavra (pega emprestado da anterior)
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

# casa as palavras com a divisão de linhas (letra do usuário; "|" quebra, "+" junta à anterior)
k, merged = 0, []
for raw in open(lyrics):
    raw = raw.strip()
    if not raw: continue
    join = raw.startswith('+')
    for pi, part in enumerate(raw.lstrip('+ ').split('|')):
        ws = []
        for t in part.split():
            assert words[k]['word'] == t, (words[k]['word'], t)
            ws.append(dict(text=t, start=words[k]['start'], end=words[k]['end'])); k += 1
        if join and pi == 0:
            prev = merged[-1]
            if prev[-1]['text'][-1:] not in ',.!?;:)':
                prev[-1] = dict(prev[-1], text=prev[-1]['text'] + ',')
            ws[0] = dict(ws[0], text=ws[0]['text'][0].lower() + ws[0]['text'][1:]) if ws[0]['text'] != 'Jay' else ws[0]
            merged[-1] = prev + ws
        else:
            merged.append(ws)
assert k == len(words)
def text(ws): return ' '.join(w['text'] for w in ws)
L = [dict(start=ws[0]['start'], end=ws[-1]['end'], text=text(ws), words=ws) for ws in merged]

def fmt(t): return f"{int(t // 60)}:{t % 60:05.2f}"
txt, pe = ["Sistemático — letra com tempos (início → fim de cada linha)", ""], 0
for n, l in enumerate(L, 1):
    l['n'] = n
    if l['start'] - pe > 4: txt.append(f"            ~~ instrumental {l['start'] - pe:.1f} s ~~")
    txt.append(f"{n:02d}  [{fmt(l['start'])} → {fmt(l['end'])}]  {l['text']}"); pe = l['end']
json.dump(dict(source='letra do usuário alinhada aos vocais (stable-ts align, faster-whisper large-v3)',
               offset_aplicado=OFFSET, lines=L), open(out_dir + '/letra_tempos.json', 'w'),
          ensure_ascii=False, indent=1)
open(out_dir + '/letra.txt', 'w').write('\n'.join(txt) + '\n')

# ---------------- ASS ----------------
PURPLE = '&H00FF26B0'        # #B026FF em BGR
CX, YC, YN, YP = 960, 650, 772, 540   # linha atual / próxima / saindo
NS = 72                      # % de escala da próxima linha
def ts(t):
    t = max(0, t); cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"
def esc(s): return s.replace('{', '(').replace('}', ')')

def kara(ws, ev):
    """texto com \\kf a partir do instante ev (tempos absolutos -> sem acúmulo de arredondamento)"""
    parts, cur = [], int(round(ev * 100))
    for j, w in enumerate(ws):
        s = max(int(round(w['start'] * 100)), cur)
        e = max(int(round(w['end'] * 100)), s)
        if s > cur: parts.append(f"{{\\k{s - cur}}}")
        parts.append(f"{{\\kf{e - s}}}{esc(w['text'])}" + (' ' if j < len(ws) - 1 else ''))
        cur = e
    return ''.join(parts)

GLOW = r"\bord13\blur9\3c&H9A1B6A&\3a&H70&\1a&HFF&\shad0"
ev = []
def add(layer, st, en, style, tx):
    if en > st: ev.append(f"Dialogue: {layer},{ts(st)},{ts(en)},{style},,0,0,0,,{tx}")
def both(st, en, pre, body_glow, body_main):
    add(0, st, en, 'Lyr', '{' + pre + GLOW + '}' + body_glow)
    add(1, st, en, 'Lyr', '{' + pre + '}' + body_main)

# blocos separados por pausas > 4 s
blocks, b = [], [0]
for i in range(1, len(L)):
    if L[i]['start'] - L[i - 1]['end'] > 4: blocks.append(b); b = [i]
    else: b.append(i)
blocks.append(b)

dots = []
for bl in blocks:
    first = L[bl[0]]
    appear = first['start'] - 1.0
    # transições dentro do bloco: quando a linha i assume a posição atual
    T = {bl[0]: appear}
    for i in bl[1:]:
        T[i] = min(max(L[i - 1]['end'] + 0.08, L[i]['start'] - 1.0), L[i]['start'] - 0.3)
    for p, i in enumerate(bl):
        l = L[i]; st = T[i]
        last = p == len(bl) - 1
        en = l['end'] + 0.7 if last else T[bl[p + 1]]
        plain = esc(l['text'])
        if p == 0:
            pre = f"\\an5\\pos({CX},{YC})\\fad(250,0)"
        else:
            pre = (f"\\an5\\move({CX},{YN},{CX},{YC},0,300)\\fscx{NS}\\fscy{NS}\\alpha&H50&"
                   f"\\t(0,300,\\fscx100\\fscy100\\alpha&H00&)")
        if last:
            pre += "\\fad(0,450)" if p else ""
            if p == 0: pre = pre.replace("\\fad(250,0)", "\\fad(250,450)")
        both(st, en, pre, plain, kara(l['words'], st))
        # saída (linha sobe e some) quando a próxima assume
        if not last:
            both(en, en + 0.3, f"\\an5\\move({CX},{YC},{CX},{YP})\\fad(0,300)\\fscx92\\fscy92",
                 plain, kara(l['words'], en))
        # prévia da próxima linha (menor e apagada)
        if not last:
            nx = L[bl[p + 1]]
            fade = "\\fad(300,0)" if p > 0 else "\\fad(250,0)"
            add(0, st, en, 'Lyr', f"{{\\an5\\pos({CX},{YN})\\fscx{NS}\\fscy{NS}{fade}{GLOW}}}{esc(nx['text'])}")
            add(1, st, en, 'Lyr', f"{{\\an5\\pos({CX},{YN})\\fscx{NS}\\fscy{NS}{fade}\\1c&HFFFFFF&\\alpha&H50&}}{esc(nx['text'])}")
    # contagem regressiva antes do bloco
    prev_end = L[bl[0] - 1]['end'] + 0.7 if bl[0] > 0 else 0.0
    if first['start'] - prev_end > 4:
        dots.append(first['start'])

def circle(r):
    c = 0.5523 * r
    return (f"m 0 {-r} b {c} {-r} {r} {-c} {r} 0 b {r} {c} {c} {r} 0 {r} "
            f"b {-c} {r} {-r} {c} {-r} 0 b {-r} {-c} {-c} {-r} 0 {-r}")
for s in dots:
    for j in range(3):          # bolinha da direita some primeiro
        x = CX - 70 + 70 * j
        gone = s - 1.0 - (2 - j) * 1.0 if False else s - 3.0 + (2 - j) * 1.0
        add(2, s - 4.0, gone, 'Dot', f"{{\\an7\\pos({x},{YC})\\fad(300,250)\\p1}}{circle(17)}")

# título e legenda fixa
first_dot = dots[0] - 4.0 if dots and dots[0] < 20 else L[0]['start'] - 1.3
add(3, 0.4, first_dot - 0.2, 'Title',
    r"{\an5\pos(960,520)\fad(1200,900)\fscx94\fscy94\t(0,9000,\fscx104\fscy104)}Sistemático")
add(3, 0.0, DUR, 'Legend', r"{\an9\pos(1872,34)}(cor roxa = Jay)")

head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Lyr,Anton,88,{PURPLE},&H00FFFFFF,&H00000000,&H90000000,0,0,0,0,100,100,1.5,0,1,6,3,5,0,0,0,1
Style: Dot,Anton,10,{PURPLE},{PURPLE},&H00FFFFFF,&H80000000,0,0,0,0,100,100,0,0,1,3,2,7,0,0,0,1
Style: Title,Anton,170,&H00FFFFFF,&H00FFFFFF,&H00FF26B0,&H00000000,0,0,0,0,100,100,4,0,1,7,0,5,0,0,0,1
Style: Legend,Montserrat Black,36,{PURPLE},{PURPLE},&H00140014,&H90000000,0,0,0,0,100,100,0,0,1,3.5,2,9,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
# brilho roxo suave atrás do título
ev.insert(0, "Dialogue: 2,{},{},Title,,0,0,0,,{{\\an5\\pos(960,520)\\fad(1200,900)\\fscx94\\fscy94\\t(0,9000,\\fscx104\\fscy104)\\bord18\\blur16\\3c&HFF26B0&\\3a&H40&\\1a&HFF&}}Sistemático".format(ts(0.4), ts(first_dot - 0.2)))
open(ass_path, 'w').write(head + '\n'.join(ev) + '\n')
print('\n'.join(txt))
print('contagens antes de:', [fmt(s) for s in dots], ' título até', fmt(first_dot - 0.2))
