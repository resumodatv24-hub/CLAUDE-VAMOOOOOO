# Junta os pacotes de cada vídeo (feitos pelo pacote.py) num ZIP só da série, com o calendário de postagem.
# uso: python scripts/pacote_serie.py --saida ../entregas --nome serie-nessa-cidade --calendario CALENDARIO.md \
#          cidade-dos-sonhos menor-a-cada-risada o-meia-noite o-amigo-imaginario
# Cada vídeo vira uma pasta (vídeo, capa, redes, legenda, roteiro); a skill entra uma vez só, na raiz.
import argparse, os, shutil, zipfile

ap = argparse.ArgumentParser()
ap.add_argument("videos", nargs="+"); ap.add_argument("--saida", default="entregas"); ap.add_argument("--nome", default="serie-nessa-cidade")
ap.add_argument("--calendario", required=True)
A = ap.parse_args()
raiz = os.path.join(A.saida, A.nome); pasta = os.path.join(raiz, "pacote")
shutil.rmtree(pasta, ignore_errors=True); os.makedirs(pasta)
skill = None
for k, nome in enumerate(A.videos, 1):
    src = os.path.join(A.saida, nome, "pacote")
    assert os.path.isfile(os.path.join(src, f"{nome}.mp4")), f"falta o pacote de {nome}: rode o pacote.py antes"
    dst = os.path.join(pasta, f"{k}-{nome}")
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("skill", "LEIA-ME.txt"))
    if skill is None and os.path.isdir(os.path.join(src, "skill")): skill = os.path.join(src, "skill")
if skill: shutil.copytree(skill, os.path.join(pasta, "skill"))
shutil.copy(A.calendario, os.path.join(pasta, "CALENDARIO.md"))
with open(os.path.join(pasta, "LEIA-ME.txt"), "w", encoding="utf-8") as f:
    f.write("Série \"Nessa cidade\": todos os vídeos num pacote só.\n\n")
    f.write("CALENDARIO.md   a ordem e o dia de postar cada um (sempre às 8h), com o vídeo relacionado de cada um\n")
    for k, nome in enumerate(A.videos, 1):
        f.write(f"{k}-{nome}/   {nome}.mp4 (1440x2560, 60 s), capa.png, redes/postagem.md, redes/legenda.srt, roteiro/\n")
    f.write("skill/          a skill desenho-animado usada pra fazer os vídeos\n\n")
    f.write("Em cada vídeo: suba o .mp4 pelo YouTube Studio no computador, copie o título de redes/postagem.md, deixe a descrição\n"
            "e as tags em branco, suba capa.png como miniatura, escolha o vídeo relacionado, marque \"Não\" no uso de IA e\n"
            "programe pras 8h. O vídeo já vem com a legenda chamativa; a legenda.srt é opcional.\n")
zp = os.path.join(raiz, f"{A.nome}_pacote.zip")
with zipfile.ZipFile(zp, "w") as z:
    for d, _, fs in os.walk(pasta):
        for fn in sorted(fs):
            p = os.path.join(d, fn); arc = os.path.join(A.nome, os.path.relpath(p, pasta))
            z.write(p, arc, compress_type=zipfile.ZIP_STORED if fn.endswith((".mp4", ".png", ".jpg", ".zip")) else zipfile.ZIP_DEFLATED)
print(zp, f"{os.path.getsize(zp) / 1e6:.0f} MB")
