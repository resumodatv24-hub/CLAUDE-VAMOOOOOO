# Monta o pacote de entrega em ZIP: o vídeo, a capa, os textos pra postar, a legenda .srt, o roteiro e a skill.
# uso:
#   python scripts/pacote.py --nome cidade-dos-sonhos --video final.mp4 --redes redes.md --roteiro narracao.txt \
#       --words voz/words.json --capa 34.5 --skill ~/.claude/skills/desenho-animado --saida entregas [--script SCRIPT.md] [--com-referencias]
# Saída: <saida>/<nome>/<nome>_pacote.zip (e a pasta aberta ao lado, pra conferir).
#
# Conteúdo do ZIP:
#   <nome>.mp4                 o vídeo final (1440x2560)
#   capa.png                   a capa feita da série (--capa-img), pra subir no campo Miniatura do YouTube Studio
#   capa.jpg / capa_1080.jpg   sem --capa-img: o quadro da capa (--capa em segundos)
#   redes/postagem.md          título, descrição, legendas e hashtags de cada rede (escrito pelo Claude, ver redes_modelo.md)
#   redes/legenda.srt          a narração em legenda, pra subir como legenda da plataforma (o vídeo já tem a legenda chamativa queimada; a .srt é opcional)
#   roteiro/                   o texto da narração (o mesmo do ElevenLabs) e o SCRIPT.md
#   skill/desenho-animado/     a skill usada (sem os quadros e folhas dos vídeos de referência, que não são nossos)
#   LEIA-ME.txt
import argparse, json, os, re, shutil, subprocess, sys, zipfile

ap = argparse.ArgumentParser()
ap.add_argument("--nome", required=True); ap.add_argument("--video", required=True); ap.add_argument("--redes", required=True)
ap.add_argument("--roteiro", required=True); ap.add_argument("--words"); ap.add_argument("--capa", type=float, default=None)
ap.add_argument("--skill", default=os.path.expanduser("~/.claude/skills/desenho-animado")); ap.add_argument("--saida", default="entregas")
ap.add_argument("--script"); ap.add_argument("--com-referencias", action="store_true"); ap.add_argument("--capa-img")
A = ap.parse_args()

def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_frames", "-show_entries", "format=duration",
                        "-of", "json", path], capture_output=True, text=True, check=True)
    j = json.loads(r.stdout); s = j["streams"][0]
    return int(s["width"]), int(s["height"]), float(j["format"]["duration"])

avisos = []
w, h, dur = probe(A.video)
if (w, h) != (1440, 2560): avisos.append(f"o vídeo é {w}x{h}, não 1440x2560")
if abs(dur - 60) > 0.6: avisos.append(f"o vídeo tem {dur:.1f} s (o padrão é 60 s)")
redes = open(A.redes, encoding="utf-8").read()
for chave in ["YouTube", "TikTok", "Instagram", "Título", "Descrição", "Vídeo relacionado", "Uso de IA", "Programar", "Comentário fixado"]:
    if chave.lower() not in redes.lower(): avisos.append(f"redes: falta a parte '{chave}'")
if re.search(r"\{\{|<preencher|TODO", redes): avisos.append("redes: ainda tem campo do modelo sem preencher")
m = re.search(r"\*\*Título\*\*[^:]*:\s*(.+)", redes)
if m:
    tit = m.group(1).strip()
    if len(tit) > 50: avisos.append(f"título do YouTube com {len(tit)} caracteres (máximo 50): {tit}")
    if "#" in tit: avisos.append("título do YouTube com hashtag (tire)")
if not A.capa_img: avisos.append("sem --capa-img: a capa vai ser um quadro do vídeo; faça a capa da série")

base = os.path.join(A.saida, A.nome); pasta = os.path.join(base, "pacote")
shutil.rmtree(pasta, ignore_errors=True); os.makedirs(os.path.join(pasta, "redes")); os.makedirs(os.path.join(pasta, "roteiro"))
shutil.copy2(A.video, os.path.join(pasta, f"{A.nome}.mp4"))
# capa
t = A.capa if A.capa is not None else dur * 0.6
if A.capa_img:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", A.capa_img, "-vf", "scale=1080:1920", os.path.join(pasta, "capa.png")], check=True)
for nome, esc in ([] if A.capa_img else [("capa.jpg", None), ("capa_1080.jpg", "1080:1920")]):
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", A.video, "-frames:v", "1", "-q:v", "2"]
    if esc: cmd += ["-vf", f"scale={esc}"]
    subprocess.run(cmd + [os.path.join(pasta, nome)], check=True)
shutil.copy2(A.redes, os.path.join(pasta, "redes", "postagem.md"))
# legenda .srt a partir dos tempos das palavras (frases curtas: até 32 letras ou 2,2 s, quebra no fim da frase)
if A.words:
    W = json.load(open(A.words, encoding="utf-8"))
    blocos, cur = [], []
    for i, x in enumerate(W):
        cur.append(x)
        txt = " ".join(y["w"] for y in cur)
        fim = i == len(W) - 1 or W[i + 1].get("frase") != x.get("frase") or W[i + 1]["s"] - x["e"] > 0.25
        if fim or len(txt) > 32 or cur[-1]["e"] - cur[0]["s"] > 2.2: blocos.append(cur); cur = []
    ts = lambda s: f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{int(s % 60):02d},{int(round((s % 1) * 1000)) % 1000:03d}"
    with open(os.path.join(pasta, "redes", "legenda.srt"), "w", encoding="utf-8") as f:
        for k, b in enumerate(blocos, 1):
            fim = min(b[-1]["e"] + 0.25, blocos[k][0]["s"] - 0.02) if k < len(blocos) else b[-1]["e"] + 0.4
            f.write(f"{k}\n{ts(b[0]['s'])} --> {ts(fim)}\n{' '.join(y['w'] for y in b)}\n\n")
shutil.copy2(A.roteiro, os.path.join(pasta, "roteiro", "narracao_elevenlabs.txt"))
if A.script: shutil.copy2(A.script, os.path.join(pasta, "roteiro", "SCRIPT.md"))
# a skill
fora = {"node_modules", "__pycache__", ".git", "out"}
if not A.com_referencias: fora |= {"frames", "sheets"}
destino = os.path.join(pasta, "skill", os.path.basename(os.path.normpath(A.skill)))
shutil.copytree(A.skill, destino, ignore=lambda d, fs: [f for f in fs if f in fora or f.endswith((".mp4", ".mov", ".webm"))])
with open(os.path.join(pasta, "LEIA-ME.txt"), "w", encoding="utf-8") as f:
    f.write(f"""{A.nome}
{'=' * len(A.nome)}
{A.nome}.mp4           o vídeo ({w}x{h}, {dur:.1f} s), pronto pra postar
{"capa.png                a capa feita da série (1080x1920): suba no campo Miniatura do YouTube Studio" if A.capa_img else f"capa.jpg / capa_1080.jpg  a capa (quadro de {t:.1f} s)"}
redes/postagem.md       título, legendas e hashtags pro YouTube Shorts, TikTok e Instagram Reels
redes/legenda.srt       legenda da narração pra subir na plataforma (opcional)
roteiro/                o texto da narração e o roteiro com as cenas
skill/                  a skill de desenho animado usada pra fazer o vídeo (instale em ~/.claude/skills/)

Pra postar no YouTube (pelo YouTube Studio, no computador)
- Título: o de redes/postagem.md (até 50 caracteres, sem hashtag).
- Miniatura: capa.png.   Descrição, hashtags e tags: as de redes/postagem.md.   Categoria: Filmes e animação.
- Vídeo relacionado: o vídeo anterior da série.
- Uso de IA: a resposta está em redes/postagem.md.
- Programe pras 8h (sempre o mesmo horário), não publique na hora.
- 48 horas depois: continuaram assistindo (meta 75 %), duração média e o segundo em que a curva cai.
  Não apague short que travou.
""")
zp = os.path.join(base, f"{A.nome}_pacote.zip")
with zipfile.ZipFile(zp, "w", zipfile.ZIP_DEFLATED) as z:
    for raiz, _, fs in os.walk(pasta):
        for fn in fs:
            p = os.path.join(raiz, fn)
            z.write(p, os.path.join(A.nome, os.path.relpath(p, pasta)), compress_type=zipfile.ZIP_STORED if fn.endswith((".mp4", ".jpg", ".png")) else zipfile.ZIP_DEFLATED)
print(zp, f"{os.path.getsize(zp) / 1e6:.1f} MB")
for a in avisos: print("AVISO:", a)
