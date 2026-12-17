# Psych Sim: simulador da Psych Engine

Roda a **Psych Engine 1.0.4 de verdade** (compilada do fork
`resumodatv24-hub/FNF-PsychEngine-Claue`) sem tela, sem som e sem precisar jogar.
Ele abre uma música de um mod, joga sozinha em botplay e entrega:

- **screenshots** do jogo nos segundos que você escolher (ou a cada N segundos);
- um **vídeo** opcional (`preview.mp4`), montado a partir dos screenshots;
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
| `--video` | gera `preview.mp4` (use com `--every`) |
| `--strict-case` | não corrige pastas com maiúsculas (simula Linux/Mac de verdade) |

Variáveis: `GAME_DIR` (pasta do executável compilado, padrão
`<fork>/export/release/linux/bin`).

### Exemplos

```bash
# Testar o mod inteiro e ver só o relatório
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)"

# Conferir os créditos logo depois da contagem
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)" --end 7 --every 0.5

# Vídeo do final da música
psych-sim/run.sh "mods/Shiver (NMix)" "Shiver (NMix)" --start 70 --every 0.1 --video
```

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

- Não tem som (o áudio é mudo e só acompanha o relógio).
- Usa renderização por software: efeitos pesados de shader ficam lentos, mas o
  resultado dos screenshots é o mesmo.
- O Linux diferencia maiúsculas de minúsculas e a Psych procura os arquivos das músicas
  em minúsculas. O `run.sh` avisa quando o mod tem pastas com maiúsculas, que só
  funcionam no Windows, e cria atalhos em minúsculas para o teste continuar
  (`--strict-case` desliga isso).
