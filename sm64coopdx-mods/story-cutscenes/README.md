# Story Cutscenes

Mod para **Super Mario 64 Coop DX (v1.5.1)** com cutscenes curtas da história. As três primeiras se repetem **até você pegar uma estrela de Bob-omb Battlefield** naquele arquivo de save; a quarta (Chain Chomp) acompanha a cena original do jogo; a quinta (Rei Bob-omb) acontece em toda luta com ele; a sexta (Koopa the Quick) acontece em toda corrida.

**Câmera:** todo movimento de câmera do mod é deslizado, sem cortes. A câmera da cena parte de onde a câmera do jogo estava e vai até cada posição.

## Como instalar

1. Extraia `story-cutscenes.zip` e coloque a pasta `story-cutscenes` dentro da pasta `mods` do jogo.
2. No jogo, ao criar a partida, ative **Story Cutscenes** na lista de mods.

## 1. Lakitu no início

**Quando:** toda vez que você abre o jogo (ou liga o mod) e aparece no pátio do castelo, enquanto o save não tiver estrela de Bob-omb Battlefield.

**Sequência:**
1. O Mario sai do cano: o cano sobe, ele pula, aterrissa e o cano desce.
2. O Lakitu de verdade desce do céu na nuvem dele.
3. Ele para na frente do Mario, flutuando, e fala o texto de apresentação do próprio jogo.
4. Depois ele voa para trás do Mario, a câmera "entra" nele e o controle volta.

**Detalhes:**
- Num save novo com a introdução da Peach ligada, a cena espera a introdução do jogo terminar e aproveita a saída do cano dela, sem repetir o cano.
- O Lakitu que normalmente espera na ponte para dar esse mesmo texto é removido.

## 2. Bowser na entrada pela porta do castelo

**Quando:** toda vez que você passa pela porta da frente do castelo, do pátio para dentro, enquanto o save não tiver estrela de Bob-omb Battlefield. Outras portas e os quadros não disparam a cena.

**Sequência:**
1. A cena começa no instante em que você entra (o primeiro quadro da fase, antes da tela clarear), com a animação do próprio jogo do Mario abrindo a porta. A risada do Bowser começa nesse mesmo instante. A câmera parte de onde o jogo a coloca (puxada para dentro do saguão, se estiver atrás da porta) e desliza até a frente do Mario.
2. Terminada a porta, ele vira a cabeça para os lados e recua assustado.
3. A câmera desliza para o lado do Mario, olhando o saguão. O Bowser aparece na frente dele, sem luta, e fala o texto de entrada do castelo do jogo.
4. Ele ri, sobe e desaparece, e o controle volta na hora.

**Detalhe:** num save novo o jogo mostraria esse mesmo texto sozinho. O mod bloqueia essa cópia, para ele aparecer só uma vez, dentro da cena.

## 3. Chegada em Bob-omb Battlefield

**Quando:** toda vez que você entra em **Bob-omb Battlefield** vindo de outra fase (pelo quadro do castelo, por um warp, etc.), enquanto o save não tiver estrela de Bob-omb Battlefield. Com o **PersonalizedCopy** ligado, vale a fase dele, **BOB-OMB MEADOW** (vale qualquer fase de mod com "BOB-OMB" no nome). Recarregar a mesma fase (troca de ato, estrela) não dispara a cena.

A cena começa no instante em que você chega à fase (o primeiro quadro), sem esperar a fase sincronizar. A câmera da cena assume no quadro seguinte, quando o jogo já preparou a dele, e desliza a partir dali.

**Fase sem Bob-omb rosa** (como a do PersonalizedCopy, que só tem Bob-ombs pretos): a cena traz um Bob-omb rosa, que já está parado à frente do ponto de pouso desde o começo. Ele é só da cena: depois dela continua lá, mas não conversa de novo.

**Sequência:**
1. No lugar do giro normal de chegada, a câmera fica baixa atrás do ponto de pouso e vai inclinando até o céu encher a tela.
2. Aparece um brilho no céu, feito com as faíscas do próprio jogo (as das estrelas), que cresce.
3. O Mario sai do brilho e desce devagar até o chão, com a câmera acompanhando, e pousa com o som de aterrissagem.
4. O Bob-omb rosa do começo da fase (o mais perto do pouso) se vira para ele e dá **dois pulinhos** rápidos, com som de pulo (o "boing" do jogo) e de queda.
5. Ele anda até o Mario, para a uma distância de conversa, olha para ele e fala.
6. Quando a caixa de texto fecha, a câmera, o HUD e o controle voltam.

**Detalhes:**
- O texto do Bob-omb é **novo**, escrito para esta cena (não é do jogo). Sai em português se o jogo estiver em português, senão em inglês. Para mudar, edite `BUDDY_TEXT` no começo do `main.lua`.
- É o Bob-omb rosa de verdade da fase. Depois da cena ele fica onde parou e continua normal: dá para falar com ele com B, como sempre.
- Se ele achar um buraco ou degrau no caminho, para ali e fala de onde está.

## 4. Chain Chomp solto em Bob-omb Battlefield

**Quando:** toda vez que você solta o Chain Chomp (três pancadas de bunda na estaca) e a cena original do jogo acontece.

**Sequência:**
1. A cena original do jogo, com a câmera dela: o Chain Chomp sai pulando, quebra a grade da estrela e pula para longe.
2. Ao mesmo tempo, o Mario dá tchau para ele (a animação de aceno do próprio jogo), do começo ao fim da cena, e vai se virando para continuar olhando para o Chain Chomp enquanto ele pula e vai embora.
3. Quando a cena do jogo acaba, o controle volta, como no original. Não tem cena extra depois.

**Detalhe:** se o Chain Chomp for solto por outro jogador, ou sem a cena original, não tem tchau.

## 5. Rei Bob-omb (Big Bob-omb on the Summit)

**Quando:** na luta contra o Rei Bob-omb em Bob-omb Battlefield, toda vez, **mesmo com a estrela dele já pega**. Ele só existe na primeira missão da fase, então escolha a estrela 1 na entrada.

**Chegada** (uma vez por visita à fase):
1. O texto original dele toca inteiro. A cena começa assim que a caixa fecha: o mod corta a espera de quase 1 segundo que o jogo faz nessa hora (na derrota também).
2. A câmera desliza até ele. Ele se abaixa e dá **um pulo enorme até o meio do topo**, com a câmera de lado, mostrando ele e o Mario.
3. Ele cai com barulho, poeira e um tremor forte e curto da câmera. **No mesmo quadro** o Mario é empurrado para trás.
4. A câmera vai para o Mario, que treme de medo. O controle volta e a luta é a do jogo (três quedas, agarrar e jogar), a partir do meio do topo.

**Derrota:**
1. No lugar da explosão original, **uma explosão gigante** no estilo dos Bob-ombs, com som e tremor. O Mario é jogado para trás, sem perder vida.
2. A estrela da missão **surge aos poucos** (1 segundo, de transparente a sólida) onde ele explodiu, sobe, vem até perto do Mario e fica girando.
3. O Mario fica olhando para ela, encantado, e o controle volta. A estrela fica ali: **você anda até ela e pega normalmente**.

**Saída:** a dança da estrela, o som, o prêmio e o salvamento são os do jogo. Durante a dança o Mario brilha e vai sumindo, e aí o próprio jogo o leva de volta ao castelo.

**Detalhes:**
- **O Mario não cai do topo:** antes de empurrar, o mod confere o chão, as paredes e a beirada. Sem espaço para trás, ele é empurrado para o lado mais livre.
- **A estrela nunca se perde:** ela já existe desde a explosão (só escondida). Se a cena for interrompida, ela aparece do mesmo jeito.
- **Ajustes:** alturas, distâncias e tempos ficam no começo de `scripts/king_bobomb.lua`.
- **O meio do topo:** é o centro da área de câmera que o jogo usa ali. Se o chão desse ponto não for o do topo (mapa modificado), ele pula no próprio lugar.
- **A estrela transparente:** o modelo do jogo não aceita transparência, então o mod traz um (`actors/story_star_fade`) que usa as formas e as texturas do jogo. No fim ela volta a ser a normal.
- **Tremor:** as funções de tremor do jogo não aparecem com a câmera congelada pela cena, então o mod treme a câmera dele.
- **Servidor que continua na fase depois da estrela:** o Mario não some, porque não há saída.

**Multijogador:** a cena é só de quem conversou com o chefe; os outros não param. Para eles, a luta fica um pouco estranha durante a cena de chegada (o chefe está parado para quem assiste). Na derrota, os outros veem a explosão gigante, sem a cena, e a mesma estrela.

## 6. Corrida com o Koopa the Quick

**Quando:** toda vez que você aceita a corrida dele em Bob-omb Battlefield. Se responder que não, tudo fica como no jogo. O Koopa the Quick de Tiny-Huge Island e os outros Koopas não mudam.

1. A conversa original toca inteira. Quando a caixa fecha com um "sim", o Mario anda até a linha de largada, **ao lado do Koopa**, e os dois se viram para o caminho da corrida. O Koopa não sai do lugar original dele.
2. A câmera vai para trás dos dois.
3. Aparece a contagem **3, 2, 1**, um segundo cada, com um som por número. Ninguém se mexe.
4. **GO!** sai junto com o tiro de largada do jogo. No mesmo quadro o Mario fica livre e a câmera do jogo volta.

**Detalhes:**
- **A corrida é a do jogo:** ele já esperava 50 quadros depois do "sim" antes do tiro. O mod só segura essa espera durante a contagem. O tiro, a música, o cronômetro, a rota, a chegada, a trapaça do canhão e a estrela são os originais.
- **Chão ruim ao lado dele:** o mod confere o chão e as paredes e usa o outro lado. Se nenhum servir, o Mario larga de onde está.
- **Ajustes:** os tempos e a distância ficam no começo de `scripts/koopa_race.lua`.

**Multijogador:** só quem conversou vai para a largada. Os outros, na mesma fase, veem a mesma contagem e continuam livres para andar, como no jogo.

## Final do jogo (em construção) e o comando `/teste`

O final novo está sendo feito em partes, por cima do final do próprio jogo.

**Parte 2: o Mario chega voando.** No final original, o Mario só cai reto do céu. Agora ele aparece longe, no céu atrás do pátio, voando com o Boné de Asa (pose de voo, corpo inclinado para baixo), e plana até a frente do castelo, mais devagar no fim. Pouco acima do chão ele solta o voo e cai os últimos passos. Daí em diante é tudo do jogo:

- a aterrissagem com animação e som;
- a câmera seguindo o Mario;
- as asas sumindo depois que a aterrissagem termina (piscam e somem, como no jogo).

O voo dura o mesmo número de quadros que a queda original, então as câmeras do final, que contam quadros, continuam encaixando. Se o caminho do voo passar por um lugar sem chão (uma fase de pátio modificada, por exemplo), o mod não voa e deixa a queda original.

- **`/teste`** (no chat): começa o **final do próprio jogo**, do mesmo jeito que a Grande Estrela começa. O jogo escurece a tela e leva você ao pátio do castelo, com o Mario chegando voando com o Boné de Asa, e daí segue o final original inteiro (Peach, Toads, créditos).
- **Não mexe no save:** não dá estrela nem marca o jogo como terminado. O próprio final do jogo também não salva nada.
- **Quando pode:** se o Mario estiver morto, numa cena do mod, numa caixa de texto ou com o jogo pausado, o comando espera e começa assim que ele estiver livre. Digitar de novo enquanto o final roda só mostra um aviso.
- **Multijogador:** o final é só de quem digitou, como no jogo (o coop põe cada um no seu próprio final).
- **Para sair:** como no jogo original, o final vai até a tela do fim. Para voltar a jogar, saia da partida.
- **Créditos:** durante os créditos, que passam pelas fases, nenhuma cena do mod toca, e o jogo nunca para na tela de escolher missão (a da Bob-omb Battlefield é a primeira fase dos créditos).

**Parte 3: a estrela vai até o vitral.** No final original, a estrela grande já aparece pronta em frente ao vitral enquanto o Mario levanta a mão. Agora:

1. Ela **nasce pequena na mão levantada do Mario**, durante o close no rosto dele.
2. Sobe num **arco** até o vitral, crescendo e soltando brilhos, enquanto a câmera do jogo sobe junto.
3. Chega no lugar e no tamanho que o jogo usa (cerca de 2,5 s depois) e ali **gira cada vez mais rápido**, com cada vez mais brilho.
4. Depois vem o **clarão do jogo**: a estrela some e a Peach aparece no lugar dela, como no original.

A estrela é a do próprio jogo, só movida pelo mod. Não dá para pegá-la e ela não mexe no save.

A próxima parte (a Peach descendo, o Mario se assustando, os Toads) entra depois do clarão, nesse mesmo final.

## Como passar o texto

Aperte **A** ou **B**, como em qualquer caixa de texto do jogo. A cena só continua depois que a caixa fecha.

## Até pegar uma estrela

- **Vale para as três primeiras cenas.** O Rei Bob-omb e o Koopa the Quick acontecem sempre.
- **Regra:** a cena de uma fase acontece toda vez que você entra nela, até o save ter **uma estrela daquela fase**. As cenas do Lakitu e do Bowser contam como de Bob-omb Battlefield, a primeira fase. As cenas das próximas fases vão seguir a mesma regra, cada uma com a estrela da sua fase.
- **Por save:** vale a estrela do arquivo de save que está sendo jogado (1 a 4). Não precisa apagar nada: um save que já tem estrela de Bob-omb Battlefield não mostra as cenas; um sem estrela mostra.
- **A estrela da BOB-OMB MEADOW do PersonalizedCopy não conta**, porque ela não é guardada como estrela de Bob-omb Battlefield.
- **O que não repete na hora:** morrer ou renascer dentro da fase não repete a cena; ela volta só ao entrar de novo.
- **Morte ou troca de fase no meio:** a cena se desfaz na hora. Somem o cano, o Lakitu, o Bowser e o brilho, o Bob-omb rosa é solto, e a câmera, o HUD e o controle voltam.
- **Para ver de novo:** use um arquivo de save sem estrela de Bob-omb Battlefield.

## Limites

- As cenas aparecem **só para quem as dispara**. Os outros jogadores não veem o cano, o Lakitu nem o Bowser, e o jogo deles não para.
- Na cena 3, o Bob-omb rosa anda até você só na sua tela. Para os outros jogadores ele continua no lugar original.
- Pode ser ligado junto com o **Better Life**.
- O Lakitu e o Bowser da cena são só visuais: não colidem nem atacam.

## O que foi validado (e o que não foi)

**Validado:**
- **Sintaxe Lua** (5.3).
- **Nomes da API:** toda função, constante e hook foi conferido contra o código-fonte da v1.5.1.
- **Simulador** (`../simulador`, com a API real da v1.5.1): o roteiro `cenarios/story-cutscenes.lua` passa as três cenas, a do Bob-omb também na fase do PersonalizedCopy e vindo de outra fase, confere que elas começam no primeiro quadro, que a câmera desliza sem cortes e que o Mario dá tchau durante a soltura do Chain Chomp, confere que elas repetem sem estrela e param com uma estrela de Bob-omb Battlefield, e sai no meio de cada uma. Termina com 0 erros da API. Foi ele que achou o erro de mexer na nuvem do Lakitu e nos objetos da cena depois que o jogo já os tinha apagado (corrigido).
- **Simulador, cena 5:** o roteiro `cenarios/story-cutscenes-king.lua` passa a chegada, a derrota e a saída com uma cópia enxuta do comportamento do chefe e da estrela. Confere a ordem, que cada coisa acontece uma vez só, a estrela certa, o Mario na beirada em 12 direções, a saída no meio da cena em 12 momentos, a missão já feita, e o que acontece quando a estrela ou a saída falham. Confere também que a cena começa logo depois da caixa, que o empurrão cai no quadro do pouso e que a estrela surge aos poucos. O simulador não desenha nada: a aparência só dá para ver no jogo.
- **Simulador, cena 6:** o roteiro `cenarios/story-cutscenes-koopa.lua` passa da conversa ao GO! com uma cópia enxuta do código do Koopa. Confere que nada começa com o texto na tela, a linha de largada vindo de 48 posições, os dois parados na contagem, um tiro só, o Mario livre no quadro do GO!, a recusa, a saída em 5 momentos, chão ruim ao lado e outro jogador aceitando.
- **Teste automático:** com o motor do jogo simulado, roda as três cenas do começo ao fim e confere:
  - a ordem: o cano termina antes do texto;
  - que a câmera, o HUD e o controle voltam;
  - que nenhum objeto sobra;
  - que não começam duas vezes;
  - que se desfazem ao trocar de fase;
  - que esperam a porta e a introdução do jogo;
  - que o texto do Bowser não aparece em dobro;
  - na cena 3: o brilho vem antes do Mario, ele só desce e nunca fica abaixo do chão, o Bob-omb certo dá exatamente dois pulos, para a uma distância de conversa, está virado para o Mario quando fala, e só fala depois de tudo isso;
  - na cena 3: que não dispara ao recarregar a fase nem vindo de fora do castelo.

**Não foi testado dentro do jogo de verdade.** Só jogando dá para confirmar:
- os enquadramentos da câmera;
- a altura do cano;
- o tamanho da nuvem do Lakitu;
- o lugar onde o Bowser aparece no saguão;
- na cena 3: o tamanho do brilho no céu, a câmera olhando para cima perto da cerca do começo da fase, e se o texto cabe direito nas caixas;
- na cena 6: a corrida de verdade até a chegada e a estrela, o lugar da largada no terreno, o enquadramento, o tamanho da contagem na tela do celular, os sons, e tudo com mais de um jogador;
- na cena 5: a luta de verdade antes e depois da cena, os enquadramentos no topo da montanha, o tamanho da explosão, a estrela surgindo transparente, a força do tremor, a pose do Mario olhando para cima, o Mario sumindo, e tudo com mais de um jogador.
