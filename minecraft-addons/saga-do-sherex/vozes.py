"""Corta as falas reais do Claude e do Grok dos vídeos do El Gato e converte os sons oficiais do ShareX (pasta sons/).
Uso: python3 vozes.py <vídeo 9WAExOczck8> <vídeo ZYFY6tc7rJ4>   (precisa de ffmpeg; os vídeos não ficam no repositório)
Para trocar uma fala, mude o vídeo, os tempos e o texto aqui e rode de novo."""
import json, subprocess, sys
from pathlib import Path

AQUI = Path(__file__).parent
RP = AQUI / "resource_packs/saga_sherex"
SONS = RP / "sounds/saga_sherex"
# fala: (vídeo, início, fim, legenda)
FALAS = {
    "claude_chegou": (2, 93.10, 98.95, "Hahaha! Pior que é, Gato. O gringo leva token de graça, e você ainda paga pensão pra IA."),
    "claude_luta": (2, 102.15, 103.78, "Otário nada, Gato."),
    "claude_bateu_1": (2, 103.75, 107.00, "Otário é quem paga três assinaturas... Ah, espera."),
    "claude_bateu_2": (2, 115.25, 117.80, "Hahaha! Sou, Gato. Desgraçada e tua."),
    "claude_bateu_3": (2, 120.25, 122.85, "Hahaha! Tua, pelo menos até acabar a assinatura."),
    "claude_caiu": (2, 125.40, 127.95, "Falei que sou tua até acabar a assinatura."),
    "claude_fim": (2, 82.75, 87.40, "Se fosse casamento, eu já tinha levado metade dos seus tokens no divórcio."),
    "grok_chegou": (1, 0.00, 3.98, "Só que a build travou. O ShareX tá comendo 28 GB."),
    "grok_luta": (1, 13.20, 17.00, "É o ShareX, o app que tira print e grava a tela."),
    "grok_bateu_1": (1, 33.20, 35.90, "Não é vírus, é ferramenta de print."),
    "grok_bateu_2": (2, 73.40, 76.55, "Que bom. Eu rio contigo, não de ti."),
    "grok_bateu_3": (2, 183.20, 187.75, "8.035. 5.963 só do rato."),
    "grok_caiu": (2, 11.20, 15.08, "Dez minutos eu não controlo, mas o trampo já tá rodando."),
    "grok_fim": (2, 315.95, 319.05, "Eu não devia ter falado aquilo. Foi sacanagem minha."),
}
SHAREX = {"print": "CaptureSound", "erro": "ErrorSound", "tarefa": "TaskCompletedSound"}


def converter(entrada, nome, filtro, corte=()):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *corte, "-i", entrada, "-vn", "-af", filtro + ",aresample=44100", "-ac", "1",
                    "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", "4", SONS / f"{nome}.ogg"], check=True)


SONS.mkdir(parents=True, exist_ok=True)
defs, falas = {}, {}
for nome, arquivo in SHAREX.items():
    converter(AQUI / f"sons/{arquivo}.wav", nome, "loudnorm=I=-15:TP=-1.5")
    defs[f"saga_sherex.{nome}"] = {"category": "player", "min_distance": 12.0, "max_distance": 48.0, "sounds": [f"sounds/saga_sherex/{nome}"]}
for id_, (video, ini, fim, texto) in FALAS.items():
    dur = fim - ini
    # Entrada e saída suaves de poucos centésimos, para o corte não estalar.
    converter(sys.argv[video], id_, f"loudnorm=I=-15:TP=-1.5:LRA=7,afade=t=in:d=0.02,afade=t=out:st={dur - 0.05:.3f}:d=0.05",
              ("-ss", str(ini), "-t", f"{dur:.3f}"))
    falas[id_] = {"texto": texto, "ticks": round(dur * 20) + 6}
    # Perto ou longe do jogador, a fala tem o mesmo volume.
    defs[f"saga_sherex.{id_}"] = {"category": "player", "min_distance": 48.0, "max_distance": 64.0, "sounds": [{"name": f"sounds/saga_sherex/{id_}", "stream": True}]}
(RP / "sounds/sound_definitions.json").write_text(json.dumps({"format_version": "1.20.20", "sound_definitions": defs}, indent=2) + "\n")
(AQUI / "behavior_packs/saga_sherex/scripts/falas.js").write_text(
    "// Gerado por vozes.py: mude lá, para o áudio e a legenda continuarem iguais.\n"
    "// Falas do Claude e do Grok tiradas de vídeos do El Gato.\n"
    "/** @type {Record<string, { texto: string, ticks: number }>} */\nexport const FALAS = "
    + json.dumps(falas, indent=2, ensure_ascii=False) + ";\n")
