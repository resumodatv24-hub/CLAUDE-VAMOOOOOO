"""Teste completo com voz sintética: python teste_chromatic.py"""
import csv
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import librosa
import numpy as np
import pyworld
import soundfile as sf

SR = 44100
SCRIPT = Path(__file__).with_name("chromatic.py").resolve()
A, I, O = (800, 1200, 2600), (300, 2300, 3000), (450, 850, 2500)


def voz(f0, formantes, ruido=0.003):
    """Pulsos glotais de Rosenberg com a f0 dada, filtrados por três formantes."""
    fase = np.cumsum(f0) / SR % 1
    abrindo = 0.5 * (1 - np.cos(np.pi * fase / 0.4))
    fechando = np.cos(np.pi / 2 * (fase - 0.4) / 0.16)
    y = np.diff(np.select([fase < 0.4, fase < 0.56], [abrindo, fechando]), prepend=0)
    for f in formantes:
        r, w = np.exp(-np.pi * 90 / SR), 2 * np.pi * f / SR
        b1, b2, saida = 0.0, 0.0, np.empty_like(y)
        for n, v in enumerate(y):
            b1, b2 = v + 2 * r * np.cos(w) * b1 - r * r * b2, b1
            saida[n] = b1
        y = saida
    y = y / np.abs(y).max() * 0.5
    return y + np.random.default_rng(0).normal(0, ruido, len(y))


def reta(hz, dur, vibrato=0.004):
    t = np.arange(int(dur * SR)) / SR
    return hz * (1 + vibrato * np.sin(2 * np.pi * 5 * t))


def medir_hz(y):
    """f0 por YIN na faixa toda (pega erro de oitava), refinada pelos harmônicos na FFT.

    Método independente do WORLD, que gerou as notas."""
    meio = y[len(y) // 10:-len(y) // 10]
    f0 = np.median(librosa.yin(meio, fmin=60, fmax=2000, sr=SR, frame_length=4096))
    n = 1 << 20
    esp = np.abs(np.fft.rfft(meio * np.hanning(len(meio)), n))
    medidas, pesos = [], []
    for h in range(1, 6):
        ini, fim = (int(h * f0 * k * n / SR) for k in (0.97, 1.03))
        pico = ini + np.argmax(esp[ini:fim])
        medidas.append(pico * SR / n / h)
        pesos.append(esp[pico])
    return np.average(medidas, weights=pesos)


def rodar(pasta, *args, erro=False):
    r = subprocess.run([sys.executable, SCRIPT, *args], cwd=pasta, capture_output=True, text=True)
    assert (r.returncode != 0) == erro, r.stdout + r.stderr
    return r.stdout + r.stderr


def envelope_db(y, f0):
    t = np.arange(0.1, 0.4, 0.005)
    e = pyworld.cheaptrick(y, np.full(len(t), float(f0)), t, SR, f0_floor=60)
    e = 10 * np.log10(e.mean(axis=0))[: int(4000 * 4096 / SR)]
    return e - e.mean()


def blocos(b):
    pos, lidos = 0, []
    while pos < len(b):
        tag, n, zero = struct.unpack_from("<III", b, pos)
        assert zero == 0 and pos + 12 + n <= len(b)
        lidos.append((tag, b[pos + 12:pos + 12 + n]))
        pos += 12 + n
    return lidos


def conferir_dwp(b, midis):
    """Lê o DWP do zero e toca cada nota em loop por 3 s."""
    assert b[:4] == b"DwPr" and struct.unpack_from("<I", b, 0x28)[0] == len(b) - 48
    zonas = [dict(blocos(d)) for t, d in blocos(b[0x5A:]) if t == 3]
    assert len(zonas) == struct.unpack_from("<I", b, 0x4A)[0] == len(midis)
    cobertas = []
    for i, (z, midi) in enumerate(zip(zonas, midis)):
        raiz, baixa, alta = z[0x1F4][:3]
        assert raiz == 60 + i
        cobertas += range(baixa, alta + 1)
        n, _, canais = struct.unpack_from("<III", z[0x1F7])
        modo, ini, fim = struct.unpack_from("<III", z[0x1F7], 20)
        pcm = np.frombuffer(z[0x205], "<i2").reshape(canais, -1)
        assert (canais, modo, fim, pcm.shape[1]) == (2, 2, n - 1, n + 512) and n % 512 == 0
        assert not pcm[:, :256].any() and not pcm[:, -256:].any()
        x = pcm[0, 256:-256] / 32768
        tocada = np.concatenate([x, np.tile(x[ini:fim + 1], int(3 * SR / (n - ini)))])[:3 * SR]
        erro = 1200 * np.log2(medir_hz(tocada) / (440 * 2 ** ((midi - 69) / 12)))
        assert abs(erro) < 10, f"zona {i}: {erro:.1f} cents"
        # sem estalo: a emenda não salta mais do que a própria onda
        assert abs(x[ini] - x[fim]) <= 1.05 * np.abs(np.diff(x)).max(), f"estalo na zona {i}"
    assert cobertas == list(range(128)), "cada tecla deve ter exatamente uma nota"


def main():
    # o medidor precisa ser confiável antes de julgar as notas
    for hz in (130.81, 440.0, 1046.5):
        assert abs(1200 * np.log2(medir_hz(voz(reta(hz, 0.5, 0), A)) / hz)) < 1

    silencio = np.zeros(int(0.4 * SR))
    partes = {
        "a": voz(reta(220, 0.8), A),
        "i": voz(reta(261.63, 0.7), I),
        "o": voz(reta(174.61, 0.7), O),
        "clipado": np.clip(voz(reta(220, 0.6), A) * 6, -1, 1),
        "clipado baixo": np.clip(voz(reta(220, 0.6), A) * 6, -1, 1) * 0.5,
        "ruidoso": voz(reta(220, 0.6), A, ruido=0.3),
        "deslizando": voz(np.geomspace(110, 440, int(0.6 * SR)), A),
    }
    audio, onde = [silencio], {}
    for nome, y in partes.items():
        ini = sum(map(len, audio)) / SR
        onde[nome] = (ini, ini + len(y) / SR)
        audio += [y, silencio]

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp / "entrada").mkdir()
        sf.write(tmp / "voz.wav", np.concatenate(audio), SR)
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=160x120:r=10",
                        "-i", "voz.wav", "-shortest", "-c:a", "aac", "-b:a", "192k",
                        "entrada/video.mp4"], cwd=tmp, check=True)

        print(rodar(tmp, "analisar", "entrada/video.mp4"))
        info = sf.info(tmp / "amostras/audio_completo.wav")
        assert (info.channels, info.samplerate) == (1, SR)
        amostras = sorted((tmp / "amostras").glob("[0-9]*_*.wav"))
        assert 3 <= len(amostras) <= 10
        assert not (tmp / "saida").exists(), "analisar não pode gerar notas sozinho"
        usadas = {}
        for arq in amostras:
            _, origem, nota, dur = arq.stem.split("_")
            minutos, seg = origem[:-1].split("m")
            ini = int(minutos) * 60 + float(seg)
            fim = ini + float(dur[:-1])
            de = [n for n, (a, b) in onde.items() if a - 0.05 <= ini and fim <= b + 0.05]
            assert de and de[0] in "aio", f"{arq.name} veio de um trecho ruim: {de}"
            assert nota == {"a": "A3", "i": "C4", "o": "F3"}[de[0]], arq.name
            usadas.setdefault(de[0], arq)
        assert set(usadas) == {"a", "i", "o"}

        # --trechos limita a busca; entradas erradas falham
        rodar(tmp, "gerar", erro=True)
        rodar(tmp, "gerar", "99", erro=True)
        rodar(tmp, "analisar", "entrada/video.mp4", "--trechos", "0:09-0:02", erro=True)

        escolha = [usadas[v].name for v in "aio"]
        print(rodar(tmp, "gerar", *(e[:2].lstrip("0") for e in escolha)))
        with open(tmp / "saida/notas.csv", encoding="utf-8") as f:
            linhas = list(csv.DictReader(f))
        assert [int(l["midi"]) for l in linhas] == list(range(48, 85))
        assert (linhas[0]["nota"], linhas[12]["nota"], linhas[-1]["nota"]) == ("C3", "C4", "C6")
        assert [l["amostra"] for l in linhas] == [escolha[i % 3] for i in range(37)]
        tudo, _ = sf.read(tmp / "saida/chromatic.wav")
        assert len(list((tmp / "saida/notas").iterdir())) == 37

        erros, tamanhos, picos, volumes, fmt = [], set(), [], [], []
        for i, l in enumerate(linhas):
            midi = int(l["midi"])
            y, _ = sf.read(tmp / f"saida/notas/{midi}_{l['nota']}.wav")
            alvo = 440 * 2 ** ((midi - 69) / 12)
            erros.append(1200 * np.log2(medir_hz(y) / alvo))
            print(f"{l['nota']:<4} {midi}  alvo {alvo:8.2f} Hz  erro {erros[-1]:+6.2f} cents")
            tamanhos.add(len(y))
            picos.append(np.abs(y).max())
            volumes.append(20 * np.log10(np.sqrt(np.mean(y ** 2))))
            assert abs(y[0]) < 1e-3 and abs(y[-1]) < 1e-3, "sem fade"
            ini = round(float(l["inicio_s"]) * SR)
            assert abs(ini - i * SR) <= 1 and np.array_equal(tudo[ini:ini + len(y)], y)
            if midi <= 60:  # acima disso os harmônicos são poucos para medir formantes
                ref = {n: envelope_db(partes[n], hz) for n, hz in
                       (("a", 220), ("i", 261.63), ("o", 174.61))}
                fmt.append(np.corrcoef(envelope_db(y, alvo), ref["aio"[i % 3]])[0, 1])

        ruins = [(l["nota"], round(e, 1)) for l, e in zip(linhas, erros) if abs(e) > 10]
        print(f"\nnotas: {len(linhas)} | duração: {[t / SR for t in tamanhos]} s"
              f" | pico máximo: {max(picos):.3f} | variação de volume: {np.ptp(volumes):.2f} dB")
        print(f"maior erro: {max(map(abs, erros)):.2f} cents | mais de 10 cents: {ruins or 'nenhuma'}")
        print(f"formantes, correlação mínima com o original (C3 a C4): {min(fmt):.3f}")
        assert tamanhos == {SR // 2} and max(picos) < 0.99 and np.ptp(volumes) < 1
        assert not ruins and min(fmt) > 0.9

        rodar(tmp, "dwp", "a/b", erro=True)
        rodar(tmp, "dwp", "Teste")
        conferir_dwp((tmp / "saida/Teste.dwp").read_bytes(), [int(l["midi"]) for l in linhas])

        rodar(tmp, "gerar", "1", "--inicio", "C4", "--fim", "62", "--duracao", "0.3", "--espaco", "0.2")
        assert sorted(a.name for a in (tmp / "saida/notas").iterdir()) == ["60_C4.wav", "61_C#4.wav", "62_D4.wav"]
        assert sf.info(tmp / "saida/chromatic.wav").frames == 3 * SR // 2

        rodar(tmp, "analisar", "entrada/video.mp4", "--trechos", "0:01.6-0:02.4")
        assert {a.stem.split("_")[2] for a in (tmp / "amostras").glob("[0-9]*_*.wav")} == {"C4"}
    print("OK")


if __name__ == "__main__":
    main()
