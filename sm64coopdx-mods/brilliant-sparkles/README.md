# Brilliant Sparkles ("Brilho Brilhante")

Mod para **Super Mario 64 Coop DX (v1.5.1)** que faz as moedas e estrelas brilharem, cada uma na sua cor.

## Como instalar

1. Extraia `brilliant-sparkles.zip` e coloque a pasta `brilliant-sparkles` dentro da pasta `mods` do jogo.
2. No jogo, ao criar a partida, ative **Brilliant Sparkles** na lista de mods.

Na primeira vez que o jogo abre com o mod, ele monta sozinho os brilhos vermelho e azul (pasta `actors`). Isso só acontece uma vez.

## O que brilha

| O quê | Cor do brilho |
|---|---|
| Moedas amarelas | amarelo |
| Estrelas | amarelo |
| Moedas vermelhas | vermelho |
| Moedas azuis (depois de aparecer) | azul |
| Brilhos do próprio jogo: ao sair de uma fase, ao pegar uma estrela, ao pegar uma moeda, quando uma estrela aparece | amarelo |

- O brilho é a faísca de estrela do próprio jogo, que pisca e some. As versões vermelha e azul são cópias dela com outra cor.
- Os brilhos aparecem em volta da moeda ou estrela, um de cada vez, como um cintilar.

## Limites

- Só brilha o que está perto do Mario (até 3000 unidades, mais ou menos meia fase pequena). Moedas escondidas, como as azuis antes de apertar o botão, não brilham.
- No máximo 8 brilhos novos por quadro, para não lotar os objetos do jogo em fases com muitas moedas. As estrelas e as moedas vermelhas e azuis vêm primeiro, então nunca ficam sem brilho.
- Os brilhos aparecem **só na sua tela**. Os outros jogadores só veem se também tiverem o mod.
- Moedas e estrelas de outros mods só brilham se usarem os comportamentos normais do jogo.

## Para mudar

No começo do `main.lua`:
- `YELLOW`: a cor do amarelo (vermelho, verde, azul, de 0 a 255).
- `RANGE`: a distância até onde as coisas brilham.
- `EVERY`: de quantos em quantos quadros, em média, cada objeto solta um brilho.
- `MAX_PER_FRAME`: o limite de brilhos novos por quadro.

As cores vermelha e azul ficam em `actors/brilliant_sparkle_red/model.inc.c` e `actors/brilliant_sparkle_blue/model.inc.c`, na linha `gsDPSetEnvColor`.

## O que foi validado (e o que não foi)

**Validado:**
- **Simulador** (`../simulador`, roteiro `cenarios/brilliant-sparkles.lua`): 0 erros da API.
  - Os dois brilhos do jogo são pintados de amarelo, sem mexer no resto do jogo.
  - Cada coisa brilha só na sua cor.
  - Moeda longe ou escondida não brilha.
  - O limite de 8 por quadro vale mesmo com 200 moedas, e a moeda vermelha continua brilhando no meio delas.
- **Brilhos vermelho e azul:** compilados com o código do próprio jogo (DynOS, tirado do código-fonte da v1.5.1), sem erro. O mesmo compilador acusa erro se o nome de uma textura estiver errado.

**Não validado:** nada foi testado no jogo de verdade. O tamanho exato do brilho na tela e o tom das cores só dá para ver jogando.
