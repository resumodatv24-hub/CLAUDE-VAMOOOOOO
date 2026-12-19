# Story Cutscenes

Mod para **Super Mario 64 Coop DX (v1.5.1)** com duas cutscenes curtas da história. Cada uma aparece **uma vez por arquivo de save**.

## Como instalar

1. Extraia `story-cutscenes.zip` e coloque a pasta `story-cutscenes` dentro da pasta `mods` do jogo.
2. No jogo, ao criar a partida, ative **Story Cutscenes** na lista de mods.

## 1. Lakitu no primeiro início

**Quando:** na primeira vez que você aparece no pátio do castelo com o mod ligado, naquele arquivo de save.

**Sequência:**
1. O Mario sai do cano: o cano sobe, ele pula, aterrissa e o cano desce.
2. O Lakitu de verdade desce do céu na nuvem dele.
3. Ele para na frente do Mario, flutuando, e fala o texto de apresentação do próprio jogo.
4. Depois ele voa para trás do Mario, a câmera "entra" nele e o controle volta.

**Detalhes:**
- Num save novo com a introdução da Peach ligada, a cena espera a introdução do jogo terminar e aproveita a saída do cano dela, sem repetir o cano.
- O Lakitu que normalmente espera na ponte para dar esse mesmo texto é removido.

## 2. Bowser na primeira entrada pela porta do castelo

**Quando:** na primeira vez que você passa pela porta da frente do castelo, do pátio para dentro, naquele arquivo de save. Outras portas e os quadros não disparam a cena.

**Sequência:**
1. A porta e a transição funcionam normalmente. A cena só começa depois que o Mario termina de entrar.
2. Ele dá alguns passos, ouve a risada do Bowser, olha para os lados e recua assustado.
3. O Bowser aparece na frente dele, sem luta, e fala o texto de entrada do castelo do jogo.
4. Ele ri, sobe e desaparece, e o controle volta na hora.

**Detalhe:** num save novo o jogo mostraria esse mesmo texto sozinho. O mod bloqueia essa cópia, para ele aparecer só uma vez, dentro da cena.

## Como passar o texto

Aperte **A** ou **B**, como em qualquer caixa de texto do jogo. A cena só continua depois que a caixa fecha.

## Uma vez só

- **Quando marca:** cada cena fica marcada como vista no momento em que começa.
- **Por save:** a marca é separada por arquivo de save (1 a 4).
- **Onde fica:** neste computador, no armazenamento de mods do jogo (`mod_storage`), dentro da pasta `sav`.
- **O que não repete:** morrer, renascer, voltar ao pátio ou sair no meio não repete a cena.
- **Morte ou troca de fase no meio:** a cena se desfaz na hora. Somem o cano, o Lakitu e o Bowser, e a câmera, o HUD e o controle voltam.
- **Para ver de novo:** use outro arquivo de save, ou apague o arquivo do mod dentro da pasta `sav` do jogo.

## Limites

- As cenas aparecem **só para quem as dispara**. Os outros jogadores não veem o cano, o Lakitu nem o Bowser, e o jogo deles não para.
- Se o **Better Life** estiver ligado junto, ele bloqueia essas caixas de texto e tira o Lakitu do começo. As cenas continuam, só que sem o texto.
- O Lakitu e o Bowser da cena são só visuais: não colidem nem atacam.

## O que foi validado (e o que não foi)

**Validado:**
- **Sintaxe Lua** (5.3).
- **Nomes da API:** toda função, constante e hook foi conferido contra o código-fonte da v1.5.1.
- **Teste automático:** com o motor do jogo simulado, roda as duas cenas do começo ao fim e confere:
  - a ordem: o cano termina antes do texto;
  - que a câmera, o HUD e o controle voltam;
  - que nenhum objeto sobra;
  - que nenhuma das duas se repete;
  - que não começam duas vezes;
  - que se desfazem ao trocar de fase;
  - que esperam a porta e a introdução do jogo;
  - que o texto do Bowser não aparece em dobro.

**Não foi testado dentro do jogo de verdade.** Só jogando dá para confirmar:
- os enquadramentos da câmera;
- a altura do cano;
- o tamanho da nuvem do Lakitu;
- o lugar onde o Bowser aparece no saguão.
