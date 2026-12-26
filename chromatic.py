"""Gera um chromatic (FNF) a partir da voz de um personagem.

  python chromatic.py analisar entrada/video.mp4 --trechos 0:12-0:18 0:40-0:45
  (ouça os arquivos de amostras/ e escolha)
  python chromatic.py gerar 3 7
"""
import argparse
import csv
import re
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np
import pyworld
import soundfile as sf

SR = 44100
HOP = 441  # 10 ms
F0_MIN, F0_MAX = 60, 1000
AMOSTRAS, SAIDA = Path("amostras"), Path("saida")


def segundos(texto):
    """'12.5', '0:12' ou '1:02:03' em segundos."""
    if not re.fullmatch(r"(\d+:){0,2}\d+(\.\d+)?", texto):
        raise argparse.ArgumentTypeError(f"tempo inválido: {texto!r} (use 0:12)")
    total = 0.0
    for parte in texto.split(":"):
        total = total * 60 + float(parte)
    return total


def trecho(texto):
    ini, _, fim = texto.partition("-")
    ini, fim = segundos(ini), segundos(fim)
    if fim <= ini:
        raise argparse.ArgumentTypeError(f"o fim vem antes do início: {texto!r}")
    return ini, fim


def nota_midi(texto):
    """'C3' ou '48' em número MIDI (C4 = 60)."""
    try:
        midi = int(texto) if texto.isdigit() else int(librosa.note_to_midi(texto))
    except Exception:
        raise argparse.ArgumentTypeError(f"nota inválida: {texto!r} (use C3 ou 48)")
    if not 24 <= midi <= 108:
        raise argparse.ArgumentTypeError(f"nota fora de C1 a C8: {texto!r}")
    return midi


def positivo(texto):
    valor = float(texto)
    if not 0.05 <= valor <= 10:
        raise argparse.ArgumentTypeError("a duração deve ficar entre 0.05 e 10 s")
    return valor


def espaco(texto):
    valor = float(texto)
    if not 0 <= valor <= 10:
        raise argparse.ArgumentTypeError("o espaçamento deve ficar entre 0 e 10 s")
    return valor


def nome_nota(midi):
    return librosa.midi_to_note(midi, unicode=False)


def detectar_f0(x):
    """f0 em Hz a cada 10 ms; NaN onde não há voz."""
    return librosa.pyin(x, fmin=F0_MIN, fmax=F0_MAX, sr=SR,
                        frame_length=2048, hop_length=HOP)[0]


def hnr_db(x, f0):
    """Relação harmônico/ruído por quadro: compara cada período com o seguinte."""
    hnr = np.full(len(f0), -20.0)
    for i in np.flatnonzero(~np.isnan(f0)):
        periodo = SR / f0[i]
        n = int(max(2 * periodo, 0.02 * SR))
        ini = max(0, i * HOP - n // 2)
        a = x[ini:ini + n]
        melhor = 0.0
        for atraso in range(int(periodo) - 1, int(periodo) + 3):
            b = x[ini + atraso:ini + atraso + n]
            if len(b) == n:
                melhor = max(melhor, a @ b / (np.sqrt((a @ a) * (b @ b)) + 1e-12))
        r = np.clip(melhor, 0.01, 0.999)
        hnr[i] = 10 * np.log10(r / (1 - r))
    return hnr


def clipado(som):
    """Pico no teto, ou onda de topo achatado (clipping em vídeo que depois teve o volume baixado).

    O AAC derruba o pico clipado de 1.0 para uns 0.95. Uma senoide fica 29% do tempo
    acima de 90% do pico; mais que 33% só com o topo cortado."""
    nivel = np.abs(som)
    return nivel.max() >= 0.94 or np.mean(nivel >= 0.9 * nivel.max()) > 0.33


def candidatos(x, deslocamento):
    """Janelas sonoras, afinadas, limpas e sem clipping: (nota, início, fim, f0)."""
    f0 = detectar_f0(x)
    cents = 1200 * np.log2(f0 / 440)
    hnr = hnr_db(x, f0)
    achados = []
    for dur in (0.15, 0.2, 0.3, 0.4, 0.6):
        n = round(dur * SR / HOP)
        for i in range(0, len(f0) - n, 2):
            c = cents[i:i + n]
            if np.isnan(c).any() or c.std() > 80 or hnr[i:i + n].mean() < 5:
                continue
            som = x[i * HOP:(i + n) * HOP]
            if clipado(som):
                continue
            pontos = hnr[i:i + n].mean() - c.std() / 5 + 5 * np.log2(dur / 0.15)
            ini = deslocamento + i * HOP
            achados.append((pontos, ini, ini + n * HOP, np.median(f0[i:i + n]),
                            np.sqrt(np.mean(som ** 2))))
    return achados


def analisar(args):
    if not args.arquivo.is_file():
        sys.exit(f"Arquivo não encontrado: {args.arquivo}")
    AMOSTRAS.mkdir(exist_ok=True)
    wav = AMOSTRAS / "audio_completo.wav"
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", args.arquivo, "-map", "0:a:0",
                        "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", wav],
                       capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"O ffmpeg não conseguiu extrair o áudio:\n{r.stderr}")
    x, _ = sf.read(wav)

    achados = []
    for ini, fim in args.trechos or [(0, len(x) / SR)]:
        if ini >= len(x) / SR:
            sys.exit(f"O trecho em {ini:g}s começa depois do fim do áudio ({len(x) / SR:.1f}s).")
        # shortcut: blocos de 30 s limitam a memória; uma sílaba no corte entre blocos se perde
        for bloco in range(int(ini * SR), min(int(fim * SR), len(x)), 30 * SR):
            pedaco = x[bloco:min(bloco + 30 * SR, int(fim * SR))]
            if len(pedaco) > 0.2 * SR:
                achados += candidatos(pedaco, bloco)

    # descarta o que está mais de 25 dB abaixo do trecho mais forte (vozes de fundo, reverb)
    piso = max((a[4] for a in achados), default=0) * 10 ** (-25 / 20)
    escolhidos = []
    for a in sorted(achados, reverse=True):
        if a[4] >= piso and all(a[2] <= b[1] or a[1] >= b[2] for b in escolhidos):
            escolhidos.append(a)
        if len(escolhidos) == 10:
            break
    if not escolhidos:
        sys.exit("Nenhum trecho afinado, limpo e sem clipping. Tente outros --trechos; "
                 "se houver música por baixo, separe a voz antes.")

    for antigo in AMOSTRAS.glob("[0-9][0-9]_*.wav"):
        antigo.unlink()
    print(f"{'nº':>2}  {'origem':>9}  {'nota':<4}  {'duração':>7}  arquivo")
    for n, (_, ini, fim, f0, _) in enumerate(escolhidos, 1):
        t, dur, nota = ini / SR, (fim - ini) / SR, nome_nota(librosa.hz_to_midi(f0))
        origem = f"{int(t // 60)}m{t % 60:05.2f}s"
        arquivo = AMOSTRAS / f"{n:02d}_{origem}_{nota}_{dur:.2f}s.wav"
        sf.write(arquivo, x[ini:fim], SR)
        print(f"{n:>2}  {origem:>9}  {nota:<4}  {dur:>6.2f}s  {arquivo}")
    if len(escolhidos) < 10:
        print(f"Só {len(escolhidos)} trechos passaram nos critérios.")
    print("\nOuça as amostras e gere com os números escolhidos, por exemplo:\n"
          "  python chromatic.py gerar 1 4")


def ciclo(x):
    """Um período da voz, de pico a pico, do ponto em que a onda mais se repete.

    É o loop que se faz à mão no Edison: sustenta a vogal pelo tempo que for, sem esticar."""
    melhor, nota = None, -1.0
    f0 = detectar_f0(x)
    for i in np.flatnonzero(~np.isnan(f0)):
        t = SR / f0[i]
        busca = x[i * HOP:i * HOP + int(t)]
        if len(busca) < int(t):
            break
        p1 = i * HOP + np.argmax(busca)
        ini = p1 + int(0.8 * t)
        proximo = x[ini:p1 + int(1.2 * t)]
        if not len(proximo):
            break
        p2 = ini + np.argmax(proximo)
        a, b = x[p1:p2], x[p2:2 * p2 - p1]
        if len(b) < len(a):
            break
        # a semelhança pesa mais; a energia evita escolher o fim apagado da sílaba
        pontos = a @ b / (np.sqrt((a @ a) * (b @ b)) + 1e-12) * np.sqrt(np.mean(a ** 2)) ** 0.1
        if pontos > nota:
            melhor, nota = a, pontos
    if melhor is None:
        sys.exit("Não achei afinação em uma das amostras escolhidas; escolha outra.")
    return melhor


def decompor(x, duracao):
    """Envelope (formantes) e aperiodicidade do ciclo em loop, pela duração da nota."""
    periodo = ciclo(x)
    som = np.tile(periodo, int(0.3 * SR / len(periodo)))
    t = np.arange(0.1, 0.2, 0.005)
    f0 = np.full(len(t), SR / len(periodo))
    envelope = pyworld.cheaptrick(som, f0, t, SR, f0_floor=F0_MIN)
    # threshold=0: o loop é todo sonoro
    ruido = pyworld.d4c(som, f0, t, SR, threshold=0.0, fft_size=(envelope.shape[1] - 1) * 2)
    quadros = int(duracao / 0.005) + 2
    return tuple(np.repeat(m.mean(axis=0)[None], quadros, axis=0) for m in (envelope, ruido))


def gerar(args):
    if args.fim < args.inicio:
        sys.exit("A nota final vem antes da inicial.")
    amostras = []
    for n in args.amostras:
        achado = sorted(AMOSTRAS.glob(f"{n:02d}_*.wav"))
        if not achado:
            sys.exit(f"Não existe a amostra {n} em {AMOSTRAS}/. Rode 'analisar' antes.")
        x, _ = sf.read(achado[0])
        amostras.append((achado[0].name, *decompor(x, args.duracao)))

    tamanho = round(args.duracao * SR)
    fade = np.ones(tamanho)
    rampa = np.linspace(0, 1, round(0.01 * SR))
    fade[:len(rampa)] = rampa
    fade[-len(rampa):] = rampa[::-1]

    notas = []
    for i, midi in enumerate(range(args.inicio, args.fim + 1)):
        nome, envelope, ruido = amostras[i % len(amostras)]
        f0 = np.full(len(envelope), 440 * 2 ** ((midi - 69) / 12))
        y = pyworld.synthesize(f0, envelope, ruido, SR)[:tamanho] * fade
        notas.append((midi, nome, y / np.sqrt(np.mean(y ** 2))))  # mesmo RMS em todas
    ganho = 0.89 / max(np.abs(y).max() for _, _, y in notas)  # pico em -1 dBFS

    pasta = SAIDA / "notas"
    pasta.mkdir(parents=True, exist_ok=True)
    for antigo in pasta.glob("[0-9]*_*.wav"):
        antigo.unlink()
    passo = tamanho + round(args.espaco * SR)
    tudo = np.zeros(passo * len(notas))
    with open(SAIDA / "notas.csv", "w", newline="", encoding="utf-8") as f:
        tabela = csv.writer(f)
        tabela.writerow(["nota", "midi", "inicio_s", "amostra"])
        for i, (midi, nome, y) in enumerate(notas):
            tudo[i * passo:i * passo + tamanho] = y * ganho
            sf.write(pasta / f"{midi}_{nome_nota(midi)}.wav", y * ganho, SR)
            tabela.writerow([nome_nota(midi), midi, f"{i * passo / SR:.4f}", nome])
    sf.write(SAIDA / "chromatic.wav", tudo, SR)
    print(f"{len(notas)} notas ({nome_nota(args.inicio)} a {nome_nota(args.fim)}) em {SAIDA}/")


def main():
    p = argparse.ArgumentParser(description="Gera um chromatic (FNF) a partir de uma voz.")
    sub = p.add_subparsers(required=True)
    a = sub.add_parser("analisar", help="acha as 10 melhores amostras de voz")
    a.add_argument("arquivo", type=Path, help="vídeo ou áudio, ex.: entrada/video.mp4")
    a.add_argument("--trechos", type=trecho, nargs="+", help="onde ele fala, ex.: 0:12-0:18")
    a.set_defaults(func=analisar)
    g = sub.add_parser("gerar", help="gera o chromatic com as amostras escolhidas")
    g.add_argument("amostras", type=int, nargs="+", help="números das amostras, na ordem de uso")
    g.add_argument("--inicio", type=nota_midi, default=48, help="nota inicial (padrão C3)")
    g.add_argument("--fim", type=nota_midi, default=84, help="nota final (padrão C6)")
    g.add_argument("--duracao", type=positivo, default=0.5, help="segundos por nota (padrão 0.5)")
    g.add_argument("--espaco", type=espaco, default=0.5,
                   help="silêncio entre as notas, em segundos (padrão 0.5)")
    g.set_defaults(func=gerar)
    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
