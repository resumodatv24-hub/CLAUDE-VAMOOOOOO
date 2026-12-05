# FNF Visualizer — teste de 30 segundos

Gera `output/fnf_visualizer_30s.mp4` (1920x1080, 60 FPS, H.264 + AAC, exatamente 30,000 s).

## Onde colocar os arquivos

```
fnf_visualizer/
├── render.py
├── Audio/
│   ├── Voices_30s.ogg   ← vocais (barra de baixo). Se não existir, usa Voices.ogg cortado em 30 s
│   └── Inst.ogg         ← instrumental (barra de cima) — OPCIONAL, ainda falta
└── Imagens/
    ├── F.png            ← oponente
    └── B.png            ← Boyfriend (BF)
```

## Renderizar

Precisa de Python 3 com `numpy` e `Pillow`, e do `ffmpeg` no PATH.

```
pip install numpy pillow
python3 render.py
```

Opções:

- `python3 render.py --bf-entry 18.28`: muda o instante de entrada do BF sem editar o código.
- `python3 render.py --preview 2 10 18.5`: salva só alguns quadros PNG em `output/` para conferir.

## O que o script faz

- **Barra de cima (instrumental):** usa `Audio/Inst.ogg` se existir; o vídeo final mistura Inst + Voices. Sem `Inst.ogg`, a barra fica parada em estado neutro (cinza). Ela **não** é alimentada pela faixa vocal.
- **Barra de baixo (vocais):** FFT em 72 bandas logarítmicas (80 Hz a 12 kHz), com suavização de ataque e decaimento.
- **Entrada do BF:** `BF_ENTRY_SECONDS = 18.28`, no topo do `render.py`. Esse valor foi medido no áudio. Até 18,2 s a voz está à esquerda no estéreo e mais grave (cerca de 175 a 250 Hz). A partir de 18,28 s ela passa para a direita e fica mais aguda (cerca de 450 a 650 Hz), com um ataque de nota nítido.
- **Troca de personagens:** a F sai pelo canto inferior esquerdo nos 0,45 s antes da entrada e a B entra a partir desse instante. As duas nunca se sobrepõem.
- **Imagens:** só a margem 100% transparente é removida, e a escala é proporcional. Cores e transparência são preservadas. Se F.png ou B.png faltar, o personagem simplesmente não aparece; o script não usa imagem substituta.
