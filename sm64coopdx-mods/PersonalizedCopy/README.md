# Every Copy Is Personalized (PersonalizedCopy)

Mod de terror para **Super Mario 64 Coop DX**, inspirado em "Every Copy of Mario 64 Is Personalized".

- O exterior do castelo continua igual ao original.
- Por dentro, o castelo virou **uma sala pequena com uma única porta**.
- A porta leva a uma **fase nova**, inspirada em Bob-omb Battlefield (não é a BOB original).
- A fase tem **uma única estrela**. Quando você pega a estrela, começa a cena.

## Versão alvo

- **sm64coopdx v1.5.1** (`src/pc/network/version.h`, Lua 5.3). Todas as funções, constantes e hooks usados foram conferidos no código-fonte e na documentação oficial dessa versão.
- Em outras versões pode funcionar, mas isso não foi testado.

## Como instalar

1. Feche o jogo.
2. Copie a pasta `PersonalizedCopy` inteira para a pasta de mods:
   - Windows: `%appdata%\sm64coopdx\mods\`
   - Linux: `~/.local/share/sm64coopdx/mods/`
3. Abra o jogo. Na primeira vez, a tela de carregamento mostra "Generating DynOS Packs": é o jogo compilando as fases deste mod. Isso só acontece uma vez.
4. Ao criar o servidor, ative **Every Copy Is Personalized** na lista de mods.

Não ative junto com outra romhack (Star Road, Super Mario 74 etc.): as duas tentariam substituir o castelo. O mod não usa a marcação `incompatible: romhack` de propósito, porque ela deixa o botão do mod cinza sempre que uma romhack embutida do jogo estiver ligada.

## Como as fases carregam

As duas fases estão em `levels/`, como código-fonte C (o formato do Fast64 e do exemplo oficial `docs/lua/examples/custom-level`). Quando o jogo abre, o DynOS compila cada pasta em um arquivo `.lvl`.

| Pasta | Script | O que faz |
| --- | --- | --- |
| `levels/castle_inside/` | `level_castle_inside_entry` | Tem o mesmo nome do script original, então o DynOS **substitui o interior do castelo**. O exterior (`castle_grounds`) não é tocado. |
| `levels/pc_meadow/` | `level_pc_meadow_entry` | Fase nova. O `main.lua` registra com `level_register(..., COURSE_NONE, ...)`. Com `COURSE_NONE`, não há seleção de ato, estrela de 100 moedas nem estrela vermelha. |

**A sala do castelo**
- Tem piso xadrez, tapete vermelho, quatro colunas e um pedestal.
- Acima da porta há um emblema de Bob-omb sobre uma colina, e uma moldura rosa. Ao lado da porta, duas estátuas de Bob-omb.
- Você chega por um ponto de entrada invisível (`bhvInstantActiveWarp`, nó 0x00), não por uma porta. Por isso a única porta da sala é a da fase.
- A porta usa o nó 0x0A, que aponta para `LEVEL_BOB`. O `main.lua` intercepta esse warp (`HOOK_BEFORE_WARP`) e leva o Mario para a fase nova com `warp_to_level`. Esse é o único jeito de entrar numa fase registrada por mod: um warp comum para o número dela não acha a fase e joga o Mario no jardim do castelo.
- Qualquer warp para uma área do castelo que não existe mais (2 ou 3) cai na sala.

**A fase "Bob-omb Meadow"**
- Um campo de grama com colinas suaves e cercado por paredões.
- Um barranco com ponte de madeira e cercas.
- Um andaime de plataformas de madeira com moedas.
- Uma estátua gigante de Bob-omb perto do início.
- Árvores, Bob-ombs andando, Goombas e trilhas de moedas.
- Uma montanha em três níveis, ligados por rampas de madeira.
- No topo, a estrela e um **círculo de pedras com cinzas, apagado**: é ali que o fogo acende.
- Toda saída da fase (morte, menu de pausa) volta para a sala do castelo.

Não há texturas nem arquivos de imagem. Cada material é uma cor sólida iluminada pelo próprio jogo, o que dá um visual low-poly. Por isso o mod não precisa de nenhum asset da ROM nem de PNGs.

As fases foram geradas por `tools/levelgen.py`. Para mudar a geometria, edite o script e rode:

```
python3 tools/levelgen.py .
```

Depois apague os `.lvl` em `levels/`, se existirem, para o jogo recompilar.

## Como funciona a sequência de terror

Tudo está no `main.lua`, como uma máquina de estados. A cena dura cerca de 12,6 segundos.

| Estado | O que acontece |
| --- | --- |
| `STAR_COLLECTED` | A estrela some, toca o som de estrela e o HUD some. O Mario pousa e faz a pose da estrela. A partir daqui os controles ficam desativados (ação própria `ACT_PC_HELD`, intangível e invulnerável). |
| `WORLD_FROZEN` | A música para e o mundo congela (`enable_time_stop`): inimigos e objetos param. A câmera congela onde está (`camera_freeze`). Aparecem faixas pretas. O Mario olha para os lados. É um congelamento **dentro do jogo**; o jogo nunca trava de verdade. |
| `ENTITY_APPEARS` | Na borda do topo surge, aos poucos, uma figura humana alta e totalmente preta, parada em pose de "A". Um baque. A câmera vai para um plano lateral. |
| `ENTITY_APPROACHES` | A figura anda devagar até o Mario, com passos pesados. O Mario treme. |
| `ENTITY_GRABS_PLAYER` | Ela agarra o Mario e o levanta. |
| `ENTITY_CARRIES_PLAYER` | O fogo acende no círculo de pedras. A figura carrega o Mario acima da cabeça até a fogueira. |
| `ENTITY_THROWS_PLAYER` | Ela arremessa o Mario em arco ("Waaaooow"). |
| `FIRE_IMPACT` | O Mario cai no fogo (animação de queimar da lava, sem ferimento gráfico). As chamas crescem e a tela escurece em vermelho. |
| `CINEMATIC_END` | Tudo é limpo e acontece uma **morte de verdade** (`level_trigger_warp(m, WARP_OP_DEATH)`), com a transição e a risada do Bowser do jogo. Você perde uma vida. Com vidas sobrando, volta à sala do castelo. Sem vidas, é **game over**. |

**A entidade** usa o modelo do jogador. Ela ocupa um slot de jogador livre (os slots vazios de 9 a 16 existem sempre no jogo). O slot é pintado de preto por paleta, esticado para ficar mais alto e controlado pelo script. Por isso o mod não precisa de modelo novo (nem de pasta `actors/`).

## Robustez

- **Uma estrela só.** Ao entrar na fase, o mod confere se já existe uma estrela dele antes de criar outra. A estrela usa o índice 6, que não corresponde a nenhuma estrela real do castelo, e a coleta é interceptada. Por isso **nada é salvo no arquivo de save**.
- **Pegar a estrela duas vezes.** O primeiro toque apaga a estrela e trava a máquina de estados; os toques seguintes são ignorados.
- **Sair, reiniciar ou trocar de fase no meio da cena** (`HOOK_ON_WARP`, `HOOK_ON_SYNC_VALID`, ou estar fora da fase): o mod desfaz tudo:
  - descongela o mundo e a câmera;
  - devolve o HUD;
  - apaga as chamas;
  - esconde a entidade e restaura a paleta;
  - libera o Mario.
- **Morrer antes da estrela:** é a morte normal; a estrela reaparece ao voltar.
- **Pausa:** a cena só avança dentro da ação do Mario, então para enquanto o jogo está pausado.
- **Nada tira o jogador da cena** sem passar pela limpeza. Se outro mod trocar a ação do Mario, ela volta. Se o warp de morte não acontecer em 5 segundos, a cena se desfaz sozinha e libera o controle.

## Multiplayer e limites

- Cada jogador tem **a sua própria cópia** da estrela (objeto local, não sincronizado). A cena acontece só para quem pegou a estrela.
- Os outros jogadores na mesma fase **veem** a entidade carregando aquele jogador e o fogo. O mod manda a posição da entidade pela rede a cada 3 quadros. Para eles o mundo **não** congela e a câmera deles não muda.
- Quem está na cena vê os outros jogadores parados durante o congelamento (é o `time stop` do jogo). Eles voltam a se mexer quando a cena acaba.
- A entidade precisa de **um slot de jogador livre**. Com o servidor cheio (16/16), a cena roda inteira, mas a entidade não aparece.
- Não há como voltar ao pátio do castelo pela sala: a única porta é a da fase. Isso é de propósito, pelo pedido.
- Se um jogador entrar no servidor e ocupar o slot da entidade no meio da cena, a entidade passa para outro slot livre.

## O que foi validado (e o que não foi)

Validado:
- **Sintaxe Lua** (`luac` 5.3).
- **Nomes da API.** Toda função, constante e hook do `main.lua` foi conferido contra o código-fonte e a documentação da v1.5.1.
- **Fases.** Montei um compilador fora do jogo com os próprios arquivos `data/dynos_*.cpp` da v1.5.1. Ele recompila o exemplo oficial de fase quase byte a byte igual ao `.lvl` publicado. As duas fases deste mod **compilam sem nenhum erro** nele. Os nomes `E_MODEL_*` e `id_bhv*` usados nas fases são resolvidos pelo jogo na hora de carregar; todos existem na v1.5.1.
- **Lógica da cena.** Um teste automático, com o motor simulado, roda a cena inteira até a morte e confere:
  - que existe só uma estrela;
  - o desvio da porta;
  - que tocar a estrela duas vezes não reinicia a cena;
  - que sair no meio da cena desfaz tudo;
  - que um jogador entrando no slot da entidade não quebra a cena.

**Não foi testado dentro do jogo de verdade**, porque o jogo não roda no ambiente onde o mod foi feito. Pontos que só dá para confirmar jogando:
- o encaixe visual da porta na abertura da parede;
- os enquadramentos da câmera;
- a escala das chamas.

Se algo ficar estranho, os números estão no começo do `main.lua` (`STAR`, `FIRE`, `ENTITY_START`) e no `tools/levelgen.py`.

Não foi usado Blender nem Fast64: a geometria é gerada por script.
