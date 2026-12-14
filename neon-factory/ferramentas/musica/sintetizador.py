"""
Sintetizador FM simples, no estilo do chip YM2612 do Mega Drive (+ PSG e bateria).

Tudo é feito com numpy, nota por nota, numa "fita" estéreo de 48000 Hz
(a mesma taxa das músicas remasterizadas do S3AIR).

Instrumentos (todos originais, feitos aqui):
  baixo    FM com modulador 1:1 e brilho que cai rápido (o "slap" de synthwave)
  lead     FM 1:1 com vibrato, + um operador 2:1 bem baixinho para o brilho
  pad      FM suave, duas vozes desafinadas (uma em cada lado) = som largo
  arpejo   onda quadrada do PSG (o chip de 3 vozes + ruído do Mega Drive)
  bumbo    seno com a altura caindo rápido
  caixa    ruído + um tom curto
  chimbal  ruído com o grave cortado

Quem escreve as notas é o partituras.py. Este arquivo só sabe tocar.
"""

import numpy as np

TAXA = 48000


def freq_midi(nota):
    """Frequência em Hz de uma nota MIDI (69 = Lá 440 Hz)."""
    return 440.0 * 2.0 ** ((nota - 69) / 12.0)


def envelope(n, ataque, decaimento, sustentacao, soltura, duracao_n):
    """Envelope ADSR com n amostras: sobe em 'ataque', cai até 'sustentacao'
    e, depois de 'duracao_n' amostras (a nota solta), some em 'soltura'.
    Tempos em segundos."""
    t = np.arange(n) / TAXA
    a = max(ataque, 1e-4)
    d = max(decaimento, 1e-4)
    env = np.where(t < a, t / a, sustentacao + (1 - sustentacao) * np.exp(-(t - a) / d))
    t_solta = duracao_n / TAXA
    depois = t >= t_solta
    if np.any(depois):
        nivel = env[min(duracao_n, n - 1)]
        env = np.where(depois, nivel * np.exp(-(t - t_solta) / max(soltura, 1e-4) * 4.0), env)
    return env


def fm(freq, n, razao, indice, indice_queda, vibrato=0.0, fase0=0.0):
    """Um par portadora + modulador (o bloco básico do YM2612).
    'indice' é o brilho no começo; ele cai com o tempo 'indice_queda' (s)."""
    t = np.arange(n) / TAXA
    f = freq * (1.0 + vibrato * np.sin(2 * np.pi * 5.5 * t) * np.clip(t * 3 - 0.3, 0, 1))
    fase = 2 * np.pi * np.cumsum(f) / TAXA + fase0
    idx = indice * np.exp(-t / max(indice_queda, 1e-4))
    return np.sin(fase + idx * np.sin(fase * razao))


def quadrada(freq, n, ciclo=0.5):
    t = np.arange(n) / TAXA
    fase = (t * freq) % 1.0
    onda = np.where(fase < ciclo, 1.0, -1.0)
    # suaviza um pouco (o PSG real tem um filtro na saída)
    return np.convolve(onda, np.ones(4) / 4, mode="same")


class Fita:
    """Buffer estéreo onde as notas são somadas."""

    def __init__(self, segundos):
        self.n = int(segundos * TAXA) + TAXA * 3  # sobra para os finais das notas
        self.esq = np.zeros(self.n)
        self.dir = np.zeros(self.n)

    def somar(self, inicio_s, sinal, volume, pan=0.0):
        """pan: -1 = esquerda, 0 = meio, +1 = direita."""
        i = int(round(inicio_s * TAXA))
        if i >= self.n:
            return
        sinal = sinal[: self.n - i] * volume
        ge = np.sqrt((1 - pan) / 2)
        gd = np.sqrt((1 + pan) / 2)
        self.esq[i:i + len(sinal)] += sinal * ge
        self.dir[i:i + len(sinal)] += sinal * gd


# ---------------------------------------------------------------- instrumentos

def baixo(freq, dur):
    n = int((dur + 0.08) * TAXA)
    env = envelope(n, 0.002, 0.18, 0.55, 0.05, int(dur * TAXA))
    s = fm(freq, n, 1.0, 3.2, 0.07) * 0.8 + fm(freq * 0.5, n, 1.0, 1.0, 0.2) * 0.4
    return s * env


def lead(freq, dur):
    n = int((dur + 0.35) * TAXA)
    env = envelope(n, 0.01, 0.35, 0.7, 0.3, int(dur * TAXA))
    s = fm(freq, n, 1.0, 1.6, 0.5, vibrato=0.006) * 0.8
    s += fm(freq, n, 2.0, 0.8, 0.15) * 0.25
    return s * env


def lead_curto(freq, dur):
    """Lead do Ato 2: mais seco e agressivo (modulador 3:1)."""
    n = int((dur + 0.15) * TAXA)
    env = envelope(n, 0.003, 0.12, 0.5, 0.1, int(dur * TAXA))
    s = fm(freq, n, 3.0, 2.2, 0.12, vibrato=0.004) * 0.6 + fm(freq, n, 1.0, 1.2, 0.3) * 0.5
    return s * env


def pad(freq, dur):
    n = int((dur + 0.6) * TAXA)
    env = envelope(n, 0.25, 0.8, 0.8, 0.5, int(dur * TAXA))
    a = fm(freq * 1.004, n, 1.0, 0.7, 2.0)
    b = fm(freq * 0.996, n, 1.0, 0.7, 2.0, fase0=1.3)
    return a * env, b * env


def arpejo(freq, dur):
    n = int((dur + 0.04) * TAXA)
    env = envelope(n, 0.001, 0.06, 0.3, 0.03, int(dur * TAXA))
    return quadrada(freq, n, 0.25) * env


_ruido = np.random.default_rng(1234).uniform(-1, 1, TAXA * 2)


def bumbo():
    n = int(0.3 * TAXA)
    t = np.arange(n) / TAXA
    f = 45 + 110 * np.exp(-t / 0.03)
    fase = 2 * np.pi * np.cumsum(f) / TAXA
    return np.sin(fase) * np.exp(-t / 0.11)


def caixa():
    n = int(0.22 * TAXA)
    t = np.arange(n) / TAXA
    tom = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04)
    ruido = _ruido[:n] * np.exp(-t / 0.07)
    ruido = ruido - np.convolve(ruido, np.ones(6) / 6, mode="same") * 0.6
    return tom * 0.6 + ruido * 0.8


def chimbal(aberto=False):
    n = int((0.25 if aberto else 0.05) * TAXA)
    t = np.arange(n) / TAXA
    r = _ruido[TAXA:TAXA + n]
    r = r - np.convolve(r, np.ones(3) / 3, mode="same")  # tira o grave
    return r * np.exp(-t / (0.08 if aberto else 0.015))


def eco(esq, dir_, atraso_s, retorno, mistura):
    """Eco (delay) cruzado entre os lados: bem típico de synthwave."""
    d = int(atraso_s * TAXA)
    se, sd = esq.copy(), dir_.copy()
    for _ in range(4):
        se2 = np.zeros_like(se)
        sd2 = np.zeros_like(sd)
        se2[d:] = sd[:-d] * retorno
        sd2[d:] = se[:-d] * retorno
        se, sd = se2, sd2
        esq = esq + se * mistura
        dir_ = dir_ + sd * mistura
    return esq, dir_
