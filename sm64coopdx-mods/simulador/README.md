# Simulador de mods do sm64coopdx

Roda um mod **sem o jogo**, para achar erros antes de você testar. Ele não desenha nada: mostra no terminal o que aconteceu e os erros que o jogo só mostraria no console.

## O que ele confere, como o jogo confere

A API vem do **código-fonte do sm64coopdx v1.5.1** (gerada pelo `gerar_api.py`), então os nomes e as regras são os do jogo de verdade:

- **Funções:** todas as 1985 funções da API, com o número e o tipo de cada argumento. No jogo, uma chamada errada não trava o mod: ele só escreve o erro no console e **pula a chamada**, e por isso o mod "não funciona" sem motivo aparente.
- **Campos:** todos os campos de Mario, objetos, câmera etc. (99 estruturas): se o campo existe, se é só de leitura e o tipo do valor.
- **Objetos apagados:** mexer num objeto que o jogo já apagou (por exemplo, depois de trocar de fase) dá erro no jogo; aqui também.
- **Erros de Lua dentro dos hooks:** o hook falha e o jogo segue; aqui também, com o arquivo e a linha.
- **Cabeçalho:** `-- name:`, o tamanho da descrição (até 800 letras) e o `-- incompatible:`, que deixa o mod cinza na lista.
- **Constantes:** os valores reais (`ACT_IDLE`, `LEVEL_BOB`, ids de comportamento, modelos, sons, textos).

## O mundo simulado

- Um quadro segue a ordem do jogo: `HOOK_BEFORE_MARIO_UPDATE`, a ação do Mario, `HOOK_MARIO_UPDATE`, os objetos (`hook_behavior`), `HOOK_UPDATE`.
- Ao trocar de fase: os objetos da fase anterior são apagados, depois vêm `HOOK_ON_LEVEL_INIT`, `HOOK_ON_WARP` e, dez quadros depois (como no `network.c` do jogo), `HOOK_ON_SYNC_VALID`.
- A câmera da fase só fica pronta no fim do primeiro quadro. Congelar a câmera (`camera_freeze`) antes disso dá erro: no jogo, a câmera pula quando é solta.
- Caixas de texto passam pelo `HOOK_ON_DIALOG`. O "jogador" fecha cada caixa depois de 20 quadros.
- Chão plano na altura 0, a não ser que o cenário diga outra coisa.
- Modelos de `actors/` (`smlua_model_util_get_id`): dá erro se o nome não existe na pasta `actors` do mod (no jogo, vira o modelo de erro).
- Listas de desenho (`gfx_get_from_name`, `gfx_parse`, `gfx_set_command`): só as dos brilhos do jogo, com os comandos tirados do código-fonte; cada mudança fica registrada, e `gfx_set_command` confere o número de valores como o jogo.

**O que não é simulado:**
- desenho, som, colisão de verdade e a física do Mario;
- o comportamento dos objetos do jogo (só alguns simples: faíscas que somem, nuvem do Lakitu indo embora, Bob-ombs caindo no chão).

Uma função sem simulação ainda tem os argumentos conferidos, e aparece no fim como "só conferida".

## Como usar

Precisa de Lua 5.3 ou 5.4. De dentro desta pasta:

```
lua testar.lua ../story-cutscenes cenarios/story-cutscenes.lua      # roteiro completo
lua testar.lua ../story-cutscenes cenarios/story-cutscenes.lua -v   # com a linha do tempo
lua testar.lua ../better-life                                       # teste rápido de qualquer mod
lua autoteste/rodar.lua                                             # confere o próprio simulador
```

- **Teste rápido (sem cenário):** carrega o mod e joga cerca de 20 segundos no pátio do castelo.
- **Cenário:** um arquivo em `cenarios/` com o roteiro (ir para tal fase, esperar, conferir).
- **`-v`:** mostra as ações do Mario, as caixas de texto com o texto, os objetos criados, a câmera, o HUD e os sons.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `sim.lua` | o simulador |
| `testar.lua` | roda um mod, com ou sem cenário |
| `api_v1.5.1.lua`, `constantes_v1.5.1.lua` | a API e as constantes do jogo (geradas, não editar) |
| `gerar_api.py` | gera os dois acima a partir do código do jogo: `python3 gerar_api.py <pasta do sm64coopdx>` |
| `cenarios/story-cutscenes.lua` | roteiro das três cenas, incluindo sair no meio de cada uma |
| `cenarios/story-cutscenes-koopa.lua` | corrida do Koopa the Quick: largada, contagem, tiro único, recusa e interrupções |
| `cenarios/story-cutscenes-king.lua` | cena do Rei Bob-omb: chegada, derrota, saída pela estrela, interrupções e falhas |
| `cenarios/brilliant-sparkles.lua` | cores dos brilhos, quem brilha e o limite por quadro |
| `cenarios/better-life.lua` | nado, entrada na água e voo do Better Life (com cópias em Lua da física de nado e voo do jogo) |
| `cenarios/pulo-continuo.lua` | A segurado conta como apertado só no chão, e nunca no ar, na água, em poste ou em texto |
| `cenarios/tas-teste.lua` | o `/tas` espera o Mario ganhar controle e põe no controle os botões e o direcional do `.m64`, ajustados como o jogo |
| `cenarios/blj-facil.lua` | A apertado até 6 quadros antes (ou segurado) vira A com Z na aterrissagem do pulo longo para trás, e só nela |
| `cenarios/estrela-veloz.lua` | Cada estrela aumenta 10% a velocidade para os lados no passo de física, sem limite (500 estrelas = x51), uma vez por quadro, devolvida depois; nada em cutscene nem em outro jogador |
| `cenarios/bloppers-studio.lua` | painel, cubos, HUD, expressões (com os `.tex` de verdade) e as 209 animações nos três modos, com os tempos reais do jogo (`anims_v1.5.1.lua`) |
| `autoteste/` | um mod com um erro de cada tipo, para provar que o simulador acha todos |

**Outra versão do jogo:** baixe o código daquela versão e rode `python3 gerar_api.py <pasta> <versão>`.
