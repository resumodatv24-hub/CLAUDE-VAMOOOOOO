# Mapa de tempo entre duas falas com palavras parecidas (roteiro encurtado ou voz nova) pra reaproveitar uma coreografia
# já cronometrada: cada palavra que existe nas duas vira uma âncora (tempo novo -> tempo da coreografia).
# Trechos cortados do roteiro ficam mais curtos; trechos com mais pausa ficam mais longos (mais calmos).
# uso: python warp_gen.py novo_words.json coreografia_words.json saida.json saida.ts [--ancora "Se=53.99"] [--dur 60]
#   --ancora "Palavra=t": a primeira palavra nova com esse texto (depois da última âncora) vai pro tempo t da coreografia
#                         (pra frases trocadas, que não casam palavra a palavra)
import sys, json, re, argparse, unicodedata, difflib

ap = argparse.ArgumentParser()
ap.add_argument("novo"); ap.add_argument("coreo"); ap.add_argument("json_out"); ap.add_argument("ts_out")
ap.add_argument("--ancora", action="append", default=[]); ap.add_argument("--dur", type=float, default=60.0); ap.add_argument("--max", type=float, default=1.35)
ap.add_argument("--gancho", default=None, help="'1.6=2.2': os primeiros 1,6 s são o gancho (rosto + título, fora da coreografia); a coreografia volta em 2,2 s")
A = ap.parse_args()
norm = lambda w: unicodedata.normalize("NFC", re.sub(r"[^\wÀ-ÿ'-]", "", w)).lower()
N = json.load(open(A.novo, encoding="utf-8")); C = json.load(open(A.coreo, encoding="utf-8"))
a, b = [norm(w["w"]) for w in N], [norm(w["w"]) for w in C]
pares = []
for m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
    for k in range(m.size): pares.append((N[m.a + k]["s"], C[m.b + k]["s"]))
for an in A.ancora:
    txt, t = an.rsplit("=", 1)
    last = max((p[0] for p in pares if p[1] < float(t)), default=0)
    w = next(w for w in N if norm(w["w"]) == norm(txt) and w["s"] > last)
    pares.append((w["s"], float(t)))
if A.gancho:
    gv, gg = map(float, A.gancho.split("="))
    pares = [p for p in pares if p[0] > gv + 1.4 and p[1] > gg] + [(gv, gg)]
pares = sorted(pares)
# o começo de cada frase nova fica preso (é onde a cena troca); só as âncoras do meio da frase podem sair
fixo = {w["s"] for i, w in enumerate(N) if i == 0 or w.get("frase") != N[i - 1].get("frase")} | {float(an.rsplit("=", 1)[1]) for an in []}
if A.gancho: fixo.add(float(A.gancho.split("=")[0]))
fixo |= {p[0] for p in pares if any(abs(p[1] - float(an.rsplit("=", 1)[1])) < 1e-6 for an in A.ancora)}
voz, guia = [0.0], [0.0]
for v, g in pares:
    if v > voz[-1] + 0.02 and g > guia[-1] + 0.02: voz.append(v); guia.append(g)
voz.append(A.dur); guia.append(A.dur)
# nada mais rápido que --max (corte no roteiro): tira as âncoras que apertam e espalha o trecho pela frase em volta
vel = lambda i: (guia[i] - guia[i - 1]) / (voz[i] - voz[i - 1])
while True:
    g0 = float(A.gancho.split("=")[0]) if A.gancho else 0
    ks = [vel(i) if voz[i] > g0 + 1e-6 and not (voz[i - 1] in fixo and voz[i] in fixo) else 0 for i in range(1, len(voz))]
    i = 1 + max(range(len(ks)), key=lambda j: ks[j])
    if ks[i - 1] <= A.max: break
    cand = [j for j in (i - 1, i) if 0 < j < len(voz) - 1 and voz[j] not in fixo]
    if not cand: break
    def pior(j):
        v2, g2 = voz[:j] + voz[j + 1:], guia[:j] + guia[j + 1:]
        return max((g2[k] - g2[k - 1]) / (v2[k] - v2[k - 1]) for k in range(max(1, j - 1), min(len(v2), j + 2)))
    j = min(cand, key=pior); del voz[j], guia[j]
voz = [round(x, 3) for x in voz]; guia = [round(x, 3) for x in guia]
json.dump({"voz": voz, "guia": guia}, open(A.json_out, "w"))
open(A.ts_out, "w").write(f"""// Mapa de tempo: a fala nova ({A.novo.split('/')[-1]}) -> a fala em que as cenas foram cronometradas
// ({A.coreo.split('/')[-1]}), uma âncora por palavra igual. Gerado por scripts/warp_gen.py.
const VOZ = {json.dumps(voz)};
const GUIA = {json.dumps(guia)};
/** tempo real do vídeo (s) -> tempo da coreografia (s) */
export const warp = (t: number) => {{
  if (t <= VOZ[0]) return GUIA[0];
  for (let i = 1; i < VOZ.length; i++) if (t <= VOZ[i]) {{ const u = (t - VOZ[i - 1]) / (VOZ[i] - VOZ[i - 1]); return GUIA[i - 1] + (GUIA[i] - GUIA[i - 1]) * u; }}
  return GUIA[GUIA.length - 1];
}};
/** quadro real -> quadro da coreografia (fracionado) */
export const gf = (f: number) => warp(f / 30) * 30;
""")
# trechos mais rápidos que a coreografia (o que foi cortado do roteiro)
for i in range(2 if A.gancho else 1, len(voz)):
    k = (guia[i] - guia[i - 1]) / (voz[i] - voz[i - 1])
    if k > 1.25: print(f"  {voz[i-1]:6.2f}-{voz[i]:6.2f} s anda {k:.2f}x mais rápido (coreografia {guia[i-1]:.2f}-{guia[i]:.2f})")
print(f"{len(voz)} âncoras; {len(pares)} palavras casadas de {len(a)} novas")
