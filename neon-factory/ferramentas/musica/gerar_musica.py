"""
Gera as músicas originais da Neon Factory Zone e o audio_replacements.json.

    python3 ferramentas/musica/gerar_musica.py

Saída (em NeonFactoryZone/audio/):
  nfz_musica_ato1.ogg / nfz_musica_ato1_fast.ogg   (Ato 1, normal e com tênis de velocidade)
  nfz_musica_ato2.ogg / nfz_musica_ato2_fast.ogg   (Ato 2)
  audio_replacements.json                           (chaves + ponto de loop em amostras)
E uma imagem de conferência em preview/musica/ (forma de onda e espectro).

A versão "_fast" é a mesma partitura tocada 25% mais rápido, sem mudar a altura
das notas: é o que o jogo pede quando o jogador pega o tênis de velocidade
(standalone/audio.lemon: Audio.enableAudioModifier(0, 0, "_fast", 1.25f)).

Precisa de: numpy, Pillow e o programa ffmpeg (com libvorbis).
"""

import json
import os
import subprocess
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import partituras as P  # noqa: E402
import sintetizador as S  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PASTA_AUDIO = os.path.join(RAIZ, "NeonFactoryZone", "audio")
PASTA_PREVIEW = os.path.join(RAIZ, "preview", "musica")
VELOCIDADE_FAST = 1.25


# ------------------------------------------------------------------ arranjo

def notas_acorde(nome):
    grave, notas = P.ACORDES[nome]
    return P.midi(grave), [P.midi(n) for n in notas]


def arranjar(m):
    """Transforma a partitura em uma lista de eventos:
    (tempo_em_tempos, duracao_em_tempos, instrumento, nota_midi, volume, pan)."""
    ev = []
    intro = m["intro_compassos"]
    total = intro + m["loop_compassos"]
    tenso = m["estilo"] == "tenso"

    # Melodias por parte (cada parte tem 8 compassos = 32 tempos)
    melodias = {}
    for parte, texto in m["melodias"].items():
        notas, dur = P.melodia(texto)
        assert abs(dur - 32) < 1e-6, f"{m['nome']} parte {parte}: {dur} tempos (tem que ser 32)"
        melodias[parte] = notas
    melodias["D"] = melodias["A"]

    for c in range(total):
        t0 = c * 4.0
        acorde = m["acordes"][c % 4]
        grave, tons = notas_acorde(acorde)
        no_loop = c >= intro
        parte = m["partes"][(c - intro) // 8] if no_loop else None
        pos = (c - intro) % 8 if no_loop else c   # compasso dentro da parte

        # ---- pad (acordes longos)
        vol_pad = 0.05 if tenso else 0.075
        if not (tenso and not no_loop):
            for n in tons:
                ev.append((t0, 4.0, "pad", n, vol_pad, 0.0))

        # ---- baixo
        if tenso:
            padrao = [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 7, 0, 12, 10]
            for i, d in enumerate(padrao):
                if parte == "C" and pos < 4 and i % 4 != 0:
                    continue
                ev.append((t0 + i * 0.25, 0.2, "baixo", grave + 12 + d, 0.30, 0.0))
        else:
            if c >= 2 or no_loop:
                if parte == "C" and pos < 4:
                    ev.append((t0, 2.0, "baixo", grave + 12, 0.32, 0.0))
                    ev.append((t0 + 2, 2.0, "baixo", grave + 12, 0.32, 0.0))
                else:
                    padrao = [0, 0, 12, 0, 0, 0, 12, 0]
                    for i, d in enumerate(padrao):
                        ev.append((t0 + i * 0.5, 0.42, "baixo", grave + 12 + d, 0.32, 0.0))

        # ---- arpejo do PSG (16 notas por compasso)
        com_arpejo = (not no_loop) if not tenso else False
        com_arpejo = com_arpejo or parte in (("B", "C") if tenso else ("C", "D"))
        if com_arpejo:
            ordem = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 3]
            notas = tons + [tons[0] + 12]
            for i, k in enumerate(ordem):
                pan = -0.45 if i % 2 == 0 else 0.45
                ev.append((t0 + i * 0.25, 0.2, "arpejo", notas[k] + 12, 0.05, pan))

        # ---- bateria
        ev += bateria(c, t0, parte, pos, no_loop, tenso)

    # ---- melodia principal (só no loop)
    for k, parte in enumerate(m["partes"]):
        base = (intro + k * 8) * 4.0
        for (t, dur, nota) in melodias[parte]:
            if nota is None:
                continue
            inst = "lead_curto" if tenso else "lead"
            ev.append((base + t, dur * 0.92, inst, nota, 0.20, 0.1))
            if parte == "D":
                # na volta do tema, uma segunda voz uma oitava abaixo
                ev.append((base + t, dur * 0.92, inst, nota - 12, 0.09, -0.3))
    return ev, total


def bateria(c, t0, parte, pos, no_loop, tenso):
    ev = []

    def toque(t, inst, vol, pan=0.0):
        ev.append((t0 + t, 0.1, inst, 0, vol, pan))

    if not no_loop:
        # introdução: chimbal entra, e uma virada da caixa no fim
        if tenso or c >= 2:
            passo = 0.25 if tenso else 0.5
            for i in range(int(4 / passo)):
                toque(i * passo, "chimbal", 0.07, 0.3)
        if tenso:
            toque(0, "bumbo", 0.45)
            toque(2, "bumbo", 0.45)
        ultimo = c == (1 if tenso else 3)
        if ultimo:
            for i in range(8):
                toque(2 + i * 0.25, "caixa", 0.12 + i * 0.03)
        return ev

    pausa = parte == "C" and pos < 4
    virada = pos == 7 and parte in ("B", "D") or (parte == "C" and pos == 7)

    # chimbal
    passo = 0.25 if tenso else 0.5
    for i in range(int(4 / passo)):
        t = i * passo
        if pausa and t % 1 != 0.5:
            continue
        aberto = (not tenso) and parte in ("B", "D") and t % 1 == 0.5
        toque(t, "chimbal_aberto" if aberto else "chimbal", 0.06 if aberto else 0.07, 0.3)

    # bumbo
    if pausa:
        if tenso or pos >= 2:
            toque(0, "bumbo", 0.4)
    elif tenso or parte in ("B", "D") or (parte == "C"):
        for t in (0, 1, 2, 3):
            toque(t, "bumbo", 0.45)
    else:
        for t in (0, 1.5, 2):
            toque(t, "bumbo", 0.45)

    # caixa
    if not pausa:
        if virada:
            toque(1, "caixa", 0.3)
            for i in range(8):
                toque(2 + i * 0.25, "caixa", 0.15 + i * 0.025)
        else:
            toque(1, "caixa", 0.3)
            toque(3, "caixa", 0.3)
    return ev


# ------------------------------------------------------------------ render

def render(m, velocidade=1.0):
    """Devolve (amostras estéreo int16 [n, 2], ponto_de_loop_em_amostras)."""
    eventos, compassos = arranjar(m)
    seg_por_tempo = 60.0 / (m["bpm"] * velocidade)
    total_s = compassos * 4 * seg_por_tempo
    fita = S.Fita(total_s)
    fita_lead = S.Fita(total_s)

    cache = {}
    for (t, dur, inst, nota, vol, pan) in eventos:
        ini = t * seg_por_tempo
        d = dur * seg_por_tempo
        f = S.freq_midi(nota)
        if inst == "pad":
            a, b = S.pad(f, d)
            fita.somar(ini, a, vol, -0.7)
            fita.somar(ini, b, vol, 0.7)
        elif inst in ("lead", "lead_curto"):
            fn = S.lead if inst == "lead" else S.lead_curto
            fita_lead.somar(ini, fn(f, d), vol, pan)
        elif inst == "baixo":
            fita.somar(ini, S.baixo(f, d), vol, pan)
        elif inst == "arpejo":
            fita.somar(ini, S.arpejo(f, d), vol, pan)
        else:
            if inst not in cache:
                cache[inst] = {"bumbo": S.bumbo, "caixa": S.caixa,
                               "chimbal": S.chimbal,
                               "chimbal_aberto": lambda: S.chimbal(True)}[inst]()
            fita.somar(ini, cache[inst], vol, pan)

    # eco no lead (atraso de 3/4 de tempo)
    le, ld = S.eco(fita_lead.esq, fita_lead.dir, 0.75 * seg_por_tempo, 0.45, 0.45)
    esq = fita.esq + le
    dir_ = fita.dir + ld

    # Loop sem emenda: o que passa do fim (finais das notas, eco) volta
    # para o começo do loop, que é exatamente o que se ouve ao repetir.
    n_total = int(round(total_s * S.TAXA))
    n_loop = int(round(m["intro_compassos"] * 4 * seg_por_tempo * S.TAXA))
    for canal in (esq, dir_):
        resto = canal[n_total:].copy()
        canal[n_loop:n_loop + len(resto)] += resto
    esq = esq[:n_total]
    dir_ = dir_[:n_total]

    # Volume: deixa o pico em -1 dB, com um limitador suave
    pico = max(np.max(np.abs(esq)), np.max(np.abs(dir_)), 1e-9)
    esq = np.tanh(esq / pico * 1.2) / np.tanh(1.2) * 0.89
    dir_ = np.tanh(dir_ / pico * 1.2) / np.tanh(1.2) * 0.89
    estereo = np.stack([esq, dir_], axis=1)
    return (estereo * 32767).astype(np.int16), n_loop


def salvar_ogg(amostras, caminho_ogg):
    wav = caminho_ogg[:-4] + ".tmp.wav"
    with wave.open(wav, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(S.TAXA)
        w.writeframes(amostras.tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav,
                    "-c:a", "libvorbis", "-q:a", "5", caminho_ogg], check=True)
    os.remove(wav)


def imagem_conferencia(amostras, loop, caminho):
    """Forma de onda (em cima) e espectro (embaixo), com o ponto de loop em vermelho."""
    from PIL import Image, ImageDraw
    mono = amostras.mean(axis=1) / 32768.0
    largura, alt_onda, alt_esp = 1200, 160, 200
    img = Image.new("RGB", (largura, alt_onda + alt_esp), (10, 8, 24))
    d = ImageDraw.Draw(img)
    por_coluna = len(mono) // largura
    for x in range(largura):
        trecho = mono[x * por_coluna:(x + 1) * por_coluna]
        if len(trecho) == 0:
            continue
        a = float(np.max(np.abs(trecho)))
        h = int(a * (alt_onda / 2 - 4))
        d.line([(x, alt_onda / 2 - h), (x, alt_onda / 2 + h)], fill=(0, 230, 255))
    # espectro: FFT de janelas, 120 faixas de frequência em escala log
    janela = 4096
    faixas = np.geomspace(40, 16000, alt_esp + 1)
    bins = (faixas / S.TAXA * janela).astype(int)
    for x in range(largura):
        i = x * por_coluna
        trecho = mono[i:i + janela]
        if len(trecho) < janela:
            break
        esp = np.abs(np.fft.rfft(trecho * np.hanning(janela)))
        for y in range(alt_esp):
            v = esp[bins[y]:max(bins[y + 1], bins[y] + 1)].mean()
            v = np.clip((np.log10(v + 1e-6) + 1) / 3, 0, 1)
            img.putpixel((x, alt_onda + alt_esp - 1 - y), (int(255 * v), int(60 * v), int(200 * v)))
    xl = int(loop / len(mono) * largura)
    d.line([(xl, 0), (xl, alt_onda + alt_esp)], fill=(255, 40, 40))
    img.save(caminho)


def main():
    os.makedirs(PASTA_AUDIO, exist_ok=True)
    os.makedirs(PASTA_PREVIEW, exist_ok=True)
    substituicoes = {}
    for chave, m in P.MUSICAS.items():
        for sufixo, vel in (("", 1.0), ("_fast", VELOCIDADE_FAST)):
            amostras, loop = render(m, vel)
            nome = chave + sufixo
            salvar_ogg(amostras, os.path.join(PASTA_AUDIO, nome + ".ogg"))
            substituicoes[nome] = {
                "Name": "Neon Factory - " + m["nome"] + (" (fast)" if sufixo else ""),
                "File": nome + ".ogg",
                "Type": "Music",
                "LoopStart": str(loop),
            }
            if not sufixo:
                imagem_conferencia(amostras, loop, os.path.join(PASTA_PREVIEW, nome + ".png"))
            seg = len(amostras) / S.TAXA
            print(f"  {nome}.ogg: {seg:.1f} s, loop volta para {loop} ({loop / S.TAXA:.2f} s)")

    with open(os.path.join(PASTA_AUDIO, "audio_replacements.json"), "w", encoding="utf-8") as f:
        json.dump(substituicoes, f, indent="\t", ensure_ascii=False)
        f.write("\n")
    print("  audio_replacements.json gravado")


if __name__ == "__main__":
    main()
