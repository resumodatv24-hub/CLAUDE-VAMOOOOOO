"""Gera um chromatic (FNF) a partir da voz de um personagem.

  python chromatic.py analisar entrada/video.mp4 --trechos 0:12-0:18 0:40-0:45
  (ouça os arquivos de amostras/ e escolha)
  python chromatic.py gerar 3 7
  python chromatic.py dwp Cleitin   (instrumento do DirectWave, do FL Studio)
  python chromatic.py dwp Sons --sons 1.ogg 2.ogg   (sons originais, um por tecla)
"""
import argparse
import csv
import re
import struct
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
        amostras.append((achado[0].name, *decompor(x, args.duracao + 0.1)))

    tamanho = round(args.duracao * SR)
    tranco = round(0.1 * SR)  # o começo da síntese do WORLD estala nas notas agudas
    fade = np.ones(tamanho)
    rampa = np.linspace(0, 1, round(0.01 * SR))
    fade[:len(rampa)] = rampa
    fade[-len(rampa):] = rampa[::-1]

    notas = []
    for i, midi in enumerate(range(args.inicio, args.fim + 1)):
        nome, envelope, ruido = amostras[i % len(amostras)]
        f0 = np.full(len(envelope), 440 * 2 ** ((midi - 69) / 12))
        y = pyworld.synthesize(f0, envelope, ruido, SR)[tranco:tranco + tamanho] * fade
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


def em_loop(y, hz):
    """Corta a nota em até 1 s e emenda o fim no meio: (som, início do loop)."""
    rampa = round(0.01 * SR)
    n = min(len(y) - rampa, SR) // 512 * 512  # o DirectWave guarda o áudio em blocos de 512
    # loop com número inteiro de períodos que caia o mais perto possível de amostras inteiras
    tamanhos = np.arange(1, int(n / 2 * hz / SR) + 1) * SR / hz
    if not len(tamanhos):
        sys.exit("As notas são curtas demais para o DWP; gere com --duracao maior.")
    tamanhos = tamanhos[len(tamanhos) // 2:]
    ini = n - round(tamanhos[np.argmin(np.abs(tamanhos - np.round(tamanhos)))])
    x, k = y[:n].copy(), min(ini - rampa, 4410)
    mistura = np.linspace(0, 1, k)
    x[n - k:] = x[n - k:] * (1 - mistura) + x[ini - k:ini] * mistura
    return x, ini


def bloco(tag, dados=b""):
    return struct.pack("<III", tag, len(dados), 0) + dados


def montar_dwp(nome, caminho, zonas):
    """Programa monolítico do DirectWave (versão 37), igual aos que o próprio FL salva.

    zonas: (nome, caminho, raiz, tecla mais baixa, mais alta, início do loop, planos int16 L e R, taxa).
    Com início do loop None, o som toca uma vez, do começo ao fim.
    Formato: github.com/git-moss/ConvertWithMoss, documentation/design/DIRECTWAVE_DWP_FORMAT.md"""
    um = struct.pack("<f", 1)
    corpo = [bloco(0x66, nome.encode()), bloco(0x67, caminho.encode())]
    corpo += [bloco(t, bytes(n)) for t, n in
              ((0x68, 10), (0x69, 18), (0x6A, 17), (0x6B, 17), (0x6C, 20), (0x6C, 20))]
    corpo += [bloco(0x6D, bytes(4))] * 4
    corpo += [bloco(0x6E, struct.pack("<IBfI", i, 0, 1, 0)) for i in range(100)]
    for zona, arquivo, raiz, baixa, alta, ini, planos, taxa in zonas:
        n = len(planos[0])
        loop = (0, 0, 0) if ini is None else (2, ini, n - 1)
        # sem loop, a soltura longa evita cortar o som quando a nota é curta
        soltura = 0.8 if ini is None else 0.18
        corpo.append(bloco(0x03, b"".join([
            bloco(0x1F4, struct.pack("<5B4xffB4xB2x", raiz, baixa, alta, 0, 127, 1, 0.5, 1, 2)),
            bloco(0x1F5, zona.encode()), bloco(0x1F6, arquivo.encode()),
            # quadros, canais, bytes por quadro, taxa, loop para frente, início, fim (inclusivo), bits
            bloco(0x1F7, struct.pack("<IIIIfIIIII", n, 0, 2, 4, taxa, *loop, 0, 16)),
            bloco(0x1F8, struct.pack("<fbbBB", 0.5, 0, 0, 100, 0)), bloco(0x1F9, bytes(14)),
            bloco(0x1FA, bytes(12) + um + bytes(32)), bloco(0x1FB, bytes(20)) * 2,
            bloco(0x1FC, bytes(2)), bloco(0x1FD, struct.pack("<4f", 0, 1, 1, soltura)),
            *(bloco(t, bytes(9)) for t in range(0x1FE, 0x202)),
            bloco(0x202, bytes(16)) * 2, bloco(0x203, bytes(20)) * 2,
            bloco(0x204, struct.pack("<HHf", 2, 2, 0)), bloco(0x204, bytes(8)) * 15,
            bloco(0x205, b"".join(bytes(512) + p.tobytes() + bytes(512) for p in planos)),
            bloco(0x04)])))
    corpo = b"".join(corpo) + bloco(0x02)
    # o programa é um bloco 0x01 que começa com os parâmetros globais e a contagem de zonas
    globais = struct.pack("<II10xf4xI12x", 100, 30, 1, len(zonas))
    return (b"DwPr" + struct.pack("<5I12x", 37, 6, 16, 0, 16) + bloco(0x01, globais + corpo))


def nome_dwp(texto):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]{0,29}", texto):
        raise argparse.ArgumentTypeError("use até 30 letras sem acento, números, espaço, _ ou -")
    return texto


def zona_original(nome, i, arquivo):
    """O som como ele é, em uma tecla só: sem afinar, esticar, repetir nem mudar o volume."""
    try:
        x, taxa = sf.read(arquivo, always_2d=True)
    except sf.LibsndfileError as erro:
        sys.exit(f"Não consegui abrir {arquivo}: {erro}")
    if x.shape[1] > 2 or not len(x):
        sys.exit(f"{arquivo} precisa ter som, em mono ou estéreo.")
    x = np.pad(x, ((0, -len(x) % 512), (0, 0)))  # silêncio no fim: o DirectWave exige blocos de 512
    x = np.clip(np.round(x * 32768), -32768, 32767).astype("<i2")
    tecla = 60 + i
    zona = f"{nome}_{nome_nota(tecla + 12)}_127"
    return (zona, f"C:\\{nome}\\{zona}.wav", tecla, tecla, tecla, None, (x[:, 0], x[:, -1]), taxa)


def salvar_dwp(nome, zonas):
    SAIDA.mkdir(exist_ok=True)
    destino = SAIDA / f"{nome}.dwp"
    destino.write_bytes(montar_dwp(nome, f"C:\\{nome}\\{nome}.dwp", zonas))
    print(f"{len(zonas)} notas em {destino}")


def dwp(args):
    if args.sons:
        if len(args.sons) > 68:
            sys.exit("Do C5 para cima só cabem 68 sons.")
        return salvar_dwp(args.nome, [zona_original(args.nome, i, a) for i, a in enumerate(args.sons)])
    arquivos = sorted((SAIDA / "notas").glob("[0-9]*_*.wav"), key=lambda a: int(a.stem.split("_")[0]))
    if not arquivos:
        sys.exit(f"Não há notas em {SAIDA}/notas/. Rode 'gerar' antes.")
    if len(arquivos) > 68:
        sys.exit("Do C5 para cima só cabem 68 notas; gere uma faixa menor.")
    zonas = []
    for i, arquivo in enumerate(arquivos):
        y, _ = sf.read(arquivo)
        x, ini = em_loop(y, librosa.midi_to_hz(int(arquivo.stem.split("_")[0])))
        # como no Slicex e nos packs de FNF, a primeira nota fica no C5 do FL (MIDI 60)
        tecla = 60 + i
        zona = f"{args.nome}_{nome_nota(tecla + 12)}_127"  # o FL chama o MIDI 60 de C5
        plano = np.round(x * 32767).astype("<i2")
        zonas.append((zona, f"C:\\{args.nome}\\{zona}.wav", tecla, tecla if i else 0,
                      tecla if i < len(arquivos) - 1 else 127, ini, (plano, plano), SR))
    salvar_dwp(args.nome, zonas)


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
    d = sub.add_parser("dwp", help="monta um instrumento do DirectWave com as notas geradas")
    d.add_argument("nome", type=nome_dwp, help="nome do instrumento, ex.: Cleitin")
    d.add_argument("--sons", type=Path, nargs="+",
                   help="usa estes arquivos sem modificar, um por tecla a partir do C5")
    d.set_defaults(func=dwp)
    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
