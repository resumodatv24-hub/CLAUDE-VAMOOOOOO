# Bloppers Studio

Estúdio para gravar bloopers de Mario 64 no sm64coopdx v1.5.1: cubos de chroma key, HUD escondido, expressões e animações, tudo pelo comando `/menu`.

## Instalar

1. Extraia o zip na pasta `mods` do sm64coopdx (fica `mods/bloppers-studio/main.lua`).
2. Ative **Bloppers Studio** na lista de mods ao abrir a partida.
3. Digite `/menu` no chat. Sem teclado: pausa → menu de mods → Bloppers Studio → **Open / close control panel**.

## Controles do painel

| Botão | O que faz |
|---|---|
| Cima / baixo (direcional ou D-pad) | escolhe a linha; a de cima de todas são as abas |
| Esquerda / direita | troca a aba ou o valor (segurar corre a lista) |
| A | confirma |
| B ou `/menu` | fecha |

Com o painel aberto o Mario não recebe os botões. A câmera (C e R) e o Start continuam funcionando.

## Abas

- **Studio:** vai para o cubo verde (0,255,0), azul (0,0,255) ou rosa (255,0,255), e **Leave studio** volta ao começo do jogo. Você fica *dentro* do cubo, então a cor cobre a tela em qualquer ângulo. O chão tem a mesma cor e é invisível.
- **HUD:** esconde ou mostra o HUD do jogo e a sombra do Mario. No estúdio a sombra já começa escondida, para não sujar o chroma. Ao sair do estúdio, o HUD volta sozinho.
- **Expressions:** 21 olhos e 2 bocas (Line Mouth e No Mustache), com prévia. **Back to default** volta ao normal. A expressão continua durante as animações.
- **Animations:** as 209 animações do jogo em 12 grupos. **Play once** toca e solta o Mario, **Loop forever** repete, **Hold last frame** para no último quadro, **Stop / reset** solta. Com **Close menu on play** em Yes, o painel fecha sozinho ao tocar. `/menu stop` para a animação sem abrir o painel.

## Adicionar uma expressão

1. Com o mod já instalado, salve um PNG quadrado (32x32 ou 64x64) em `bloppers-studio/textures/`, por exemplo `bs_eye_meu.png`. O jogo o converte para `.tex` na próxima vez que abrir. Se não converter, salve a imagem de novo: ela precisa ser mais nova que os `.tex` da pasta.
2. Em `scripts/eye_list.lua`, some uma linha em `EYES`:
   `{ id = "meu", name = "Meu Olho", open = "bs_eye_meu" },`
   Para piscar, some `half = "..."` e `closed = "..."`.

## O que foi testado

No simulador (`simulador/cenarios/bloppers-studio.lua`), sem nenhuma falha:

- painel: abre, fecha, não duplica, bloqueia e devolve o controle, nenhum texto passa da borda;
- cada cubo leva ao ponto certo da fase; sair devolve o HUD;
- os 21 olhos e as 2 bocas têm imagem válida, piscam quando têm olho fechado, só mudam o seu Mario, e imagem faltando só avisa;
- as 209 animações nos três modos, com os tempos reais do jogo, conferidas quadro a quadro;
- Stop, troca no meio, troca de fase, no ar, morrendo e na água.

**Ainda precisa ser conferido no jogo de verdade**, porque o simulador não desenha: as cores e o tamanho dos cubos, os olhos no rosto, a posição do painel na tela do celular e o silêncio na fase do estúdio (ela não tem música).

## Limitações

- Os olhos só aparecem em Mario e Luigi. Toad, Wario, Waluigi e personagens de Character Select usam outras texturas.
- A boca troca a textura do bigode, então na **sua** tela ela muda todos os Marios. Os olhos mudam só o seu.
- As expressões aparecem só na sua tela. As animações os amigos com o mod também veem.
- Animação não começa no ar, numa cutscene nem morrendo: o painel avisa.
- Do pacote de olhos: `brown` ficou de fora porque usa texturas de outro personagem (parece um Goomba), `normal` é o próprio Default, e `swag_glasses` perdeu 1 coluna para virar 32x32, tamanho que o jogo aceita.

`tools/gerar.py` recria a fase, as texturas e a lista de animações. Ele não vai no zip.
