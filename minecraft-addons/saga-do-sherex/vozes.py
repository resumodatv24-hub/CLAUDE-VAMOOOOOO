"""Grava as falas do Claude e do Grok e converte os sons oficiais do ShareX (pasta sons/).
Uso: python3 vozes.py <pasta com as vozes do Piper>   (precisa de ffmpeg e `pip install piper-tts`)
Vozes: https://huggingface.co/rhasspy/piper-voices, pt_BR faber e cadu (CC0). São vozes sintéticas genéricas.
Mude um texto aqui e rode de novo: áudio, legenda e duração saem juntos."""
import json, subprocess, sys, tempfile, wave
from pathlib import Path
from piper_tts import PiperVoice, SynthesisConfig

AQUI = Path(__file__).parent
RP = AQUI / "resource_packs/saga_sherex"
SONS = RP / "sounds/saga_sherex"
FALAS = {
    "claude_chegou": "Cheguei! Só que ele diz que é processo do sistema. Preciso do Grok para achar onde ele se esconde.",
    "claude_luta": "Permissão concedida. Desinstalando!",
    "claude_bateu_1": "Você tem toda razão!",
    "claude_bateu_2": "Agora sim está 100% corrigido. Igual às outras 7 vezes.",
    "claude_bateu_3": "Não fui eu que instalei. Eu acho.",
    "claude_caiu": "Limite do plano atingido... Pega o meu chip e me liga de novo!",
    "claude_fim": "Pronto! Para não acontecer de novo, instalei o Sherex 2.",
    "grok_chegou": "Cheguei, chefe. Já sei quem é o culpado, mas quem pode apagar é o Claude. Faz ele aí.",
    "grok_luta": "Achei o processo escondido. É o Sherex!",
    "grok_bateu_1": "Eu avisei, chefe.",
    "grok_bateu_2": "Olhei os registros. A culpa é do Claude.",
    "grok_bateu_3": "28 gigas! Vinte e oito!",
    "grok_caiu": "Fui desligado! Pega o meu chip e me liga de novo, chefe!",
    "grok_fim": "Eu me demito.",
}
# Como se fala, quando a leitura ao pé da letra sai errada.
PRONUNCIA = {"Claude": "Clódi", "Grok": "Gróqui", "Sherex": "xerécs", "chip": "tchipe", "100%": "cem por cento", "7": "sete", "28 gigas": "Vinte e oito gigas", "Sherex 2": "xerécs dois"}
VOZES = {
    "claude": ("pt_BR-faber-medium", 0.95, "asetrate=22050*1.05,aresample=44100,highpass=f=120"),
    # Mais grave e com um eco curtíssimo, de robô.
    "grok": ("pt_BR-cadu-medium", 1.05, "asetrate=22050*0.93,aresample=44100,aecho=0.9:0.5:7:0.25,highpass=f=90,treble=g=3"),
}
SHAREX = {"print": "CaptureSound", "erro": "ErrorSound", "tarefa": "TaskCompletedSound"}


def converter(entrada, nome, filtro):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", entrada, "-af", filtro, "-ac", "1", "-ar", "44100",
                    "-map_metadata", "-1", "-c:a", "libvorbis", "-q:a", "4", SONS / f"{nome}.ogg"], check=True)


SONS.mkdir(parents=True, exist_ok=True)
defs, falas = {}, {}
for nome, arquivo in SHAREX.items():
    converter(AQUI / f"sons/{arquivo}.wav", nome, "loudnorm=I=-15:TP=-1.5")
    defs[f"saga_sherex.{nome}"] = {"category": "player", "min_distance": 12.0, "max_distance": 48.0, "sounds": [f"sounds/saga_sherex/{nome}"]}
carregadas = {q: PiperVoice.load(Path(sys.argv[1]) / f"{v[0]}.onnx") for q, v in VOZES.items()}
for id_, texto in FALAS.items():
    quem = id_.split("_")[0]
    dito = texto
    for a in sorted(PRONUNCIA, key=len, reverse=True):
        dito = dito.replace(a, PRONUNCIA[a])
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        with wave.open(t.name, "wb") as w:
            carregadas[quem].synthesize_wav(dito, w, syn_config=SynthesisConfig(length_scale=VOZES[quem][1]))
        converter(t.name, id_, VOZES[quem][2] + ",loudnorm=I=-15:TP=-1.5:LRA=7")
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", SONS / f"{id_}.ogg"]))
    falas[id_] = {"texto": texto, "ticks": round(dur * 20) + 6}
    # Perto ou longe do jogador, a fala tem o mesmo volume.
    defs[f"saga_sherex.{id_}"] = {"category": "player", "min_distance": 48.0, "max_distance": 64.0, "sounds": [{"name": f"sounds/saga_sherex/{id_}", "stream": True}]}
(RP / "sounds/sound_definitions.json").write_text(json.dumps({"format_version": "1.20.20", "sound_definitions": defs}, indent=2) + "\n")
(AQUI / "behavior_packs/saga_sherex/scripts/falas.js").write_text(
    "// Gerado por vozes.py: mude os textos lá, para o áudio e a legenda continuarem iguais.\n"
    "// Paródia: as falas foram inventadas para o addon, não são citações.\n"
    "/** @type {Record<string, { texto: string, ticks: number }>} */\nexport const FALAS = "
    + json.dumps(falas, indent=2, ensure_ascii=False) + ";\n")
