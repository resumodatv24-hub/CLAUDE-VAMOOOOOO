# Psych Sim: simulador da Psych Engine

Roda a **Psych Engine 1.0.4 de verdade** (compilada do fork
`resumodatv24-hub/FNF-PsychEngine-Claue`) sem tela, sem caixa de som e sem precisar jogar.
Ele abre uma música de um mod, joga sozinha em botplay e entrega:

- **screenshots** do jogo nos segundos que você escolher (ou a cada N segundos);
- um **vídeo com som** opcional (`preview.mp4`): todos os frames a 60 fps, com a música,
  as vozes, a contagem e os sons que os scripts e o stage tocam;
- um **relatório** (`report.txt`) com todos os erros e avisos dos scripts Lua/HScript:
  qual script, quantas vezes, quando aconteceu e se o jogador veria o erro na tela;
- um **código de saída** para automação: `0` = tudo certo, `2` = scripts com erro,
  outro = o jogo travou (o crash fica no `game.log`).

O relógio é exato: cada frame avança 1/60 s de música, e o áudio segue esse relógio.
Timers, tweens e eventos caem no mesmo tempo da música que cairiam no jogo de verdade,
mesmo que a máquina rode mais devagar que o tempo real.

## Como funciona

O arquivo `psych-sim.patch` adiciona `source/debug/PsychSim.hx` à engine e faz
algumas mudanças pequenas:

| Arquivo | Mudança |
|---|---|
| `TitleState.hx` | se `PSYCH_SIM_SONG` estiver definido, pula os menus e abre a música direto |
| `PlayState.hx` | manda cada mensagem de `addTextToDebug` (erros na tela) para o simulador |
| `FunkinLua.hx` | também registra os erros que o jogador **não** vê (com `luaDebugMode` desligado) |
| `Main.hx` | no simulador, um crash não abre a janela de alerta |
| `Project.xml` | o build `-D PSYCH_SIM_BUILD` vem sem Discord |

Sem a variável `PSYCH_SIM_SONG`, o jogo se comporta exatamente como o normal.

## Instalação (uma vez)

```bash
sudo psych-sim/setup.sh          # Haxe 4.3.6, hxcpp, lime 8.1.2, openfl, flixel 5.6.1... (~10 min)
psych-sim/build.sh [pasta-do-fork]   # aplica o patch e compila (~25 min na primeira vez)
```

O `setup.sh` baixa tudo do GitHub/GitLab (não precisa do lib.haxe.org) e instala em
`/opt/haxetool`. Foi feito para Ubuntu 24.04.

## Uso

```bash
psych-sim/run.sh <pasta do mod> "<Nome da Música>" [opções]
```

| Opção | O que faz |
|---|---|
| `--shots 10,30.5,60` | screenshots nesses segundos da música |
| `--every 2` | um screenshot a cada 2 s |
| `--start 40` | começa a música no segundo 40 |
| `--end 75` | para no segundo 75 (sem isso, vai até o fim) |
| `--diff hard` | dificuldade (padrão: a primeira da week) |
| `--out pasta` | onde salvar (padrão: `./sim-out`) |
| `--no-botplay` | não liga o botplay (as notas viram miss) |
| `--player [ms]` | joga como uma pessoa: aperta as teclas de verdade no tempo de cada nota + `ms` (0 = perfeito, `100` = 100 ms atrasado, `-100` = adiantado) e mostra Sick/Good/Bad/Shit no relatório |
| `--video` | grava `preview.mp4` com som, todos os frames a 60 fps |
| `--video-fps 30` | o mesmo, a 30 fps (arquivo menor; aceita 60, 30, 20 ou 15) |
| `--strict-case` | não corrige pastas com maiúsculas (simula Linux/Mac de verdade) |

Variáveis: `GAME_DIR` (pasta do executável compilado, padrão
`<fork>/export/release/linux/bin`).

### Exemplos

```bash
# Testar o mod inteiro e ver só o relatório
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)"

# Conferir os créditos logo depois da contagem
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)" --end 7 --every 0.5

# Vídeo com som dos primeiros 10 segundos
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)" --end 10 --video

# Ver que nota o jogo dá para quem aperta 100 ms atrasado
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)" --player 100
```

Janelas de acerto da Psych 1.0.4: Sick até 45 ms, Good até 90 ms, Bad até 135 ms,
Shit acima disso (até ~166 ms; depois vira miss). No Shiver (NMix):

| `--player` | Resultado |
|---|---|
| `0` | 172 Sick, 0 miss |
| `60` | só Good |
| `100` | só Bad |
| `130` | Bad e Shit |

### Exemplo de relatório

```
PSYCH ENGINE SIMULATOR REPORT
song: Shiver (NMix)
ended because: song-ended
last song time: 91.15s
average fps while playing: 56 (the simulation runs at 93% of real speed; times stay exact)
different errors: 4  different warnings: 0

script messages (4 different):
  ERROR: ERROR (onUpdate): mods/Shiver (NMix)/scripts/RGE.lua:64: attempt to compare nil with number
      script: mods/Shiver (NMix)/scripts/RGE.lua
      461x, first at song 83.65s, last at song 91.15s, hidden from the player (luaDebugMode off)
```

## Limitações

- O jogo roda com uma placa de som virtual (OpenAL "wave" jogando em `/dev/null`): os sons
  tocam de verdade para a engine e os scripts, mas nada sai na hora. O som do vídeo é
  remontado depois pelo `mkaudio.py`, a partir do `audio-events.txt` que o jogo escreve
  (cada trecho de música e cada som no frame exato em que começou). Sons com pitch
  alterado entram no vídeo com o pitch normal.
- Com `--video` o simulador roda mais devagar (uns 60% do tempo real), mas o vídeo sai
  na velocidade certa: uma música de 90 s leva uns 2,5 min para gravar.
- Usa renderização por software: efeitos pesados de shader ficam lentos, mas o
  resultado dos screenshots é o mesmo.
- O Linux diferencia maiúsculas de minúsculas e a Psych procura os arquivos das músicas
  em minúsculas. O `run.sh` avisa quando o mod tem pastas com maiúsculas, que só
  funcionam no Windows, e cria atalhos em minúsculas para o teste continuar
  (`--strict-case` desliga isso).
