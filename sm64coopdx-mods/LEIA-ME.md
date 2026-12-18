# Better Live — mod para Super Mario 64 Coop DX

Mod de qualidade de vida para o **sm64coopdx**. Tudo fica em `better-live/main.lua`.

## O que ele muda

| # | Melhoria | Como funciona |
|---|----------|---------------|
| 1 | Sem a introdução da Peach | Liga a opção `skipIntro` do coop e, por garantia, troca a cena de abertura por "parado". |
| 2 | Sem o Lakitu na porta do castelo | Esse Lakitu só aparece quando a intro roda; com a intro pulada ele nem nasce (e se nascer, é apagado). |
| 3 | Nenhuma caixa de texto, menos as com opções | Bloqueia todos os diálogos, menos: corrida do Koopa the Quick, corrida do pinguim, interruptores de boné, macaco da gaiola e o "salvar?" da estrela de 100 moedas. As placas deixam de ser lidas e as pausas que só existiam para mostrar texto (ex.: depois de abrir uma porta de estrela) são puladas. |
| 4 | Animação do canhão mais rápida | O canhão sobe, gira e inclina **3x** mais rápido, e a câmera que gira em volta dele também. |
| 5 | Voo do canhão mais rápido, mesmo destino | O personagem roda **2** passos da física original por quadro, então a trajetória é idêntica, só que mais rápida. Perto de parede, chão ou objetos o voo volta à velocidade normal por um instante, para moedas, paredes quebráveis etc. funcionarem como no jogo original. |
| 6 | Continua na fase depois de pegar a estrela | Usa a opção "ficar na fase" do coop. Se o host já escolheu "Non-Stop", isso é respeitado. Nas fases do Bowser a chave continua levando de volta ao castelo. |
| 7 | Estrela da porta de estrela mais rápida | A estrela que sobe, gira e entra na porta anda **2x** mais rápido, e o personagem invoca/devolve a estrela 2x mais rápido. |

As velocidades podem ser mudadas no começo do `main.lua`:

```lua
local CANNON_ANIM_SPEED = 3
local CANNON_FLIGHT_SPEED = 2
local STAR_DOOR_SPEED = 2
local DIALOG_CAMERA_SPEED = 3
```

## Como instalar

1. Baixe `better-live.zip` (ou a pasta `better-live`), extraia e copie a pasta `better-live` para a pasta de mods do coop:
   - **Windows:** `%appdata%\sm64coopdx\mods\`
   - **Linux:** `~/.local/share/sm64coopdx/mods/`
   - **macOS:** `~/Library/Application Support/sm64coopdx/mods/`
2. Abra o jogo, vá em **Host → Mods** e ative **Better Live**.
3. Quem entrar na sua partida baixa o mod automaticamente.

## Observações

- Quando um NPC "fala", a câmera ainda dá uma virada rápida (3x mais rápida que o normal), porque é ela que avisa o jogo que a conversa acabou. Sem isso, estrelas dos Toads, canhões do Bob-omb amigo etc. não funcionariam.
- Ao pegar uma estrela que antes tirava você da fase, o jogo salva sozinho (o coop já fazia isso). A pergunta "salvar?" só aparece onde o jogo original perguntava, como na estrela de 100 moedas.
