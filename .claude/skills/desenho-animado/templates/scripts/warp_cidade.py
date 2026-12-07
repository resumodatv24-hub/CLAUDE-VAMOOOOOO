# Mapa de tempo da "Cidade dos Sonhos" v3: o tempo real da voz nova (60 s) -> o tempo da coreografia.
# As cenas antigas (v2) ficam no tempo da voz antiga (voz/words.json, 0-40 s); as cenas novas moram em 100-135 s.
# Cada frase nova vai pra um trecho da coreografia; dentro dela, cada palavra igual à da voz antiga vira âncora.
# uso: python warp_cidade.py novo_words.json roteiro.txt velho_words.json saida.json saida.ts [--gancho 1.6]
import sys, json, re, argparse, unicodedata, difflib

ap = argparse.ArgumentParser()
ap.add_argument("novo"); ap.add_argument("roteiro"); ap.add_argument("velho"); ap.add_argument("json_out"); ap.add_argument("ts_out")
ap.add_argument("--gancho", type=float, default=1.6); ap.add_argument("--dur", type=float, default=60.0)
A = ap.parse_args()
norm = lambda w: unicodedata.normalize("NFC", re.sub(r"[^\wÀ-ÿ'-]", "", w)).lower()
N = json.load(open(A.novo, encoding="utf-8")); O = json.load(open(A.velho, encoding="utf-8"))
linhas = [l.strip() for l in open(A.roteiro, encoding="utf-8") if l.strip()]
conta = [len([w for w in l.split() if norm(w)]) for l in linhas]
assert sum(conta) == len(N), f"roteiro {sum(conta)} palavras x voz {len(N)}"
ini = [sum(conta[:k]) for k in range(len(conta))]   # índice da primeira palavra de cada linha

# trecho da coreografia de cada linha (a linha 5 tem duas partes: o espelho e o meio da rua)
TRECHO = {0: (1.2, 3.118), 1: (3.118, 5.352), 2: (5.352, 8.62), 3: (8.62, 12.55), 4: (12.55, 15.5),
          6: (15.6, 19.0), 7: (19.0, 21.9), 8: (120.0, 124.35), 9: (21.95, 24.72), 10: (24.72, 26.55),
          11: (26.55, 30.4), 12: (30.4, 32.65), 13: (32.65, 36.0), 14: (130.0, 133.15), 15: (36.0, 40.0)}
partes = []   # (índice da primeira palavra, índice depois da última, coreografia a, b)
for k in range(len(linhas)):
    a_i, b_i = ini[k], ini[k] + conta[k]
    if k == 5: partes += [(a_i, a_i + 3, 100.0, 101.45), (a_i + 3, b_i, 110.0, 114.15)]
    else: partes.append((a_i, b_i, *TRECHO[k]))
voz, guia = [0.0], [0.0]
for j, (a_i, b_i, ca, cb) in enumerate(partes):
    t0 = A.gancho if j == 0 else N[a_i]["s"]
    t1 = N[partes[j + 1][0]]["s"] if j + 1 < len(partes) else A.dur
    pares = [(t0, ca)]
    velhas = [w for w in O if ca + 0.03 < w["s"] < cb - 0.03]
    sm = difflib.SequenceMatcher(None, [norm(w["w"]) for w in N[a_i:b_i]], [norm(w["w"]) for w in velhas], autojunk=False)
    for m in sm.get_matching_blocks():
        for q in range(m.size):
            v, g = N[a_i + m.a + q]["s"], velhas[m.b + q]["s"]
            if v > pares[-1][0] + 0.05 and g > pares[-1][1] + 0.02 and v < t1 - 0.05: pares.append((v, g))
    pares.append((t1 - 0.001, cb))
    for v, g in pares:
        if v > voz[-1]: voz.append(round(v, 4)); guia.append(round(g, 4))
voz[0], guia[0] = 0.0, 0.0
json.dump({"voz": voz, "guia": guia}, open(A.json_out, "w"))
open(A.ts_out, "w").write(f"""// Mapa de tempo da v3: o tempo real da voz nova -> o tempo da coreografia (as cenas antigas em 0-40 s, as novas em
// 100-135 s). Gerado por scripts/warp_cidade.py a partir de {A.novo.split('/')[-1]}.
const VOZ = {json.dumps(voz)};
const GUIA = {json.dumps(guia)};
/** tempo real do vídeo (s) -> tempo da coreografia (s); entre duas âncoras de trechos diferentes ele pula (corte) */
export const warp = (t: number) => {{
  if (t <= VOZ[0]) return GUIA[0];
  for (let i = 1; i < VOZ.length; i++) if (t <= VOZ[i]) {{
    if (VOZ[i] - VOZ[i - 1] < 0.01) return GUIA[i];
    const u = (t - VOZ[i - 1]) / (VOZ[i] - VOZ[i - 1]); return GUIA[i - 1] + (GUIA[i] - GUIA[i - 1]) * u;
  }}
  return GUIA[GUIA.length - 1];
}};
/** quadro real -> quadro da coreografia (fracionado) */
export const gf = (f: number) => warp(f / 30) * 30;
""")
for v, g in zip(voz, guia): print(f"{v:6.2f} -> {g:7.2f}")
