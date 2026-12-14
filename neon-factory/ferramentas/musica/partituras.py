"""
Partituras das duas músicas originais da Neon Factory Zone.

Formato de uma melodia: "A4:1 C5:0.5 -:1"
  nota + oitava : duração em tempos (1 = uma semínima). "-" é pausa.
  Sustenidos com #, bemóis com b (ex.: C#5, Bb4). C4 = Dó central.

Cada compasso tem 4 tempos. Cada música tem uma INTRODUÇÃO (toca uma vez)
e um LOOP (repete para sempre; o ponto de volta vai para o audio_replacements.json).

  Ato 1 "Turno da Noite"  - synthwave noturno, Lá menor, 140 BPM
                            acordes Am - F - C - G (um por compasso)
  Ato 2 "Hora Extra"      - mais rápido e tenso, Ré menor, 156 BPM
                            acordes Dm - Bb - C - A (o Lá maior deixa tenso)
"""

NOMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(nome):
    """'C#5' -> 73"""
    letra = nome[0]
    resto = nome[1:]
    alt = 0
    while resto and resto[0] in "#b":
        alt += 1 if resto[0] == "#" else -1
        resto = resto[1:]
    return 12 * (int(resto) + 1) + NOMES[letra] + alt


def melodia(texto):
    """Lista de (tempo_inicio, duracao, nota_midi ou None) a partir de 0."""
    eventos = []
    t = 0.0
    for parte in texto.split():
        nome, dur = parte.split(":")
        dur = float(dur)
        eventos.append((t, dur, None if nome == "-" else midi(nome)))
        t += dur
    return eventos, t


# Acordes: nota mais grave (para o baixo) e as notas do acorde (para pad e arpejo)
ACORDES = {
    "Am": ("A2", ["A3", "C4", "E4"]),
    "F":  ("F2", ["F3", "A3", "C4"]),
    "C":  ("C3", ["G3", "C4", "E4"]),
    "G":  ("G2", ["G3", "B3", "D4"]),
    "Dm": ("D2", ["D4", "F4", "A4"]),
    "Bb": ("Bb1", ["D4", "F4", "Bb4"]),
    "C2": ("C2", ["E4", "G4", "C5"]),
    "A":  ("A1", ["C#4", "E4", "A4"]),
}


# ======================================================================= ATO 1

ATO1 = {
    "nome": "Turno da Noite",
    "bpm": 140,
    "intro_compassos": 4,
    "loop_compassos": 32,
    "acordes": ["Am", "F", "C", "G"],
    # Partes do loop (8 compassos cada): A, B, C (pausa, só arpejo), D (A de novo, dobrado)
    "partes": ["A", "B", "C", "D"],
    "melodias": {
        "A": (
            "A4:0.5 C5:0.5 E5:1 D5:0.5 C5:0.5 E5:1 "
            "F5:1.5 E5:0.5 C5:1 A4:1 "
            "G4:0.5 C5:0.5 E5:1 G5:1 E5:1 "
            "D5:2 B4:1 G4:1 "
            "A4:0.5 C5:0.5 E5:1 A5:1 G5:0.5 E5:0.5 "
            "F5:1 E5:0.5 D5:0.5 C5:1 D5:1 "
            "E5:1.5 G5:0.5 E5:1 C5:1 "
            "B4:1 D5:1 G5:2"
        ),
        "B": (
            "A5:3 G5:0.5 E5:0.5 "
            "F5:2 A5:1 C6:1 "
            "G5:3 E5:0.5 G5:0.5 "
            "D6:2 B5:1 G5:1 "
            "C6:1.5 B5:0.5 A5:1 E5:1 "
            "F5:1.5 G5:0.5 A5:1 C6:1 "
            "G5:1 E5:1 C5:1 E5:1 "
            "D5:2 G5:1 B5:1"
        ),
        "C": "-:16 E5:1 -:1 E5:1 -:1 F5:1 -:1 F5:1 -:1 G5:1 -:1 G5:1 -:1 B5:1 D6:1 G5:1 B5:1",
    },
    "estilo": "noite",
}


# ======================================================================= ATO 2

ATO2 = {
    "nome": "Hora Extra",
    "bpm": 156,
    "intro_compassos": 2,
    "loop_compassos": 32,
    "acordes": ["Dm", "Bb", "C2", "A"],
    "partes": ["A", "B", "C", "D"],
    "melodias": {
        "A": (
            "D5:0.5 D5:0.5 F5:0.5 A5:0.5 G5:0.5 F5:0.5 E5:0.5 D5:0.5 "
            "F5:1 D5:0.5 Bb4:0.5 C5:1 D5:1 "
            "E5:0.5 E5:0.5 G5:0.5 C6:0.5 Bb5:0.5 G5:0.5 E5:1 "
            "C#5:1 E5:1 A5:1.5 G5:0.5 "
            "D5:0.5 F5:0.5 A5:0.5 D6:0.5 C6:0.5 A5:0.5 F5:0.5 A5:0.5 "
            "Bb5:1.5 A5:0.5 F5:1 D5:1 "
            "G5:1 E5:0.5 C5:0.5 E5:1 G5:1 "
            "A5:2 E5:1 C#5:1"
        ),
        "B": (
            "A5:2 F5:2 "
            "D6:2 Bb5:2 "
            "C6:2 G5:1 E5:1 "
            "C#6:3 E6:1 "
            "D6:1 C6:0.5 A5:0.5 F5:1 A5:1 "
            "Bb5:1 A5:0.5 G5:0.5 F5:1 D5:1 "
            "E5:1 G5:1 C6:1 E6:1 "
            "E6:2 C#6:1 A5:1"
        ),
        "C": (
            "-:16 "
            "A4:0.5 -:0.5 A4:0.5 -:0.5 D5:0.5 -:0.5 A4:0.5 -:0.5 "
            "Bb4:0.5 -:0.5 Bb4:0.5 -:0.5 D5:0.5 -:0.5 F5:0.5 -:0.5 "
            "C5:0.5 -:0.5 E5:0.5 -:0.5 G5:0.5 -:0.5 C6:0.5 -:0.5 "
            "C#5:0.5 E5:0.5 A5:0.5 C#6:0.5 E6:0.5 C#6:0.5 A5:0.5 E5:0.5"
        ),
    },
    "estilo": "tenso",
}

MUSICAS = {"nfz_musica_ato1": ATO1, "nfz_musica_ato2": ATO2}
