# Turbo Circuit Grand Prix

Jogo de corrida arcade para Roblox/Rustudio: 3 pistas, 3 carros, 3 bots, itens, HUD e controles de toque.
Estado atual: **Fase 1 (protótipo jogável)**. Veja `PROJECT_STATUS.md`.

## Como jogar

1. Abra `TurboCircuit.rbxl` no Rustudio (ou no Roblox Studio).
2. Aperte **Play**, depois **JOGAR** → pista → carro → dificuldade.

| Ação | Toque | Teclado | Controle |
|---|---|---|---|
| Virar | `<` `>` à esquerda (ou volante, em Pausa) | A/D ou setas | analógico esquerdo |
| Acelerar / frear e ré | botões à direita | W/S ou setas | R2 / L2 |
| Usar item | botão do item | Espaço | X |
| Voltar à pista | R | R | Y |
| Pausa | II | P | Start |

## Onde mexer

| Quero mudar | Arquivo em `src/ReplicatedStorage/Shared/Config` |
|---|---|
| Voltas, número de bots (até 3), dificuldade, fichas | `GameConfig` |
| Velocidade, aceleração, controle, peso e visual dos carros | `CarConfig` |
| Traçado, largura, altura, areia/lama, arquibancadas | `TrackConfig` |
| Duração, espera e chance dos itens | `PowerupConfig` |

Depois de mudar o **traçado**, gere as pistas de novo na Command Bar, fora do Play:
`require(game.ServerScriptService.Services.TrackBuilder).buildAll()`

## Estrutura

- `Shared/Modules`: `TrackMath` (traçado medido em studs), `CarPhysics` (física única de jogador e bots), `CarBuilder` (modelo do carro).
- `ServerScriptService/Services`: `RaceService` (partida), `CheckpointService` (voltas e colocação), `BotService`, `PowerupService`, `VehicleService`, `TrackBuilder`.
- `StarterPlayerScripts`: `ClientMain` e `Controllers` (entrada, câmera, interface).

O servidor decide checkpoints, voltas, itens e resultado. O cliente só simula o próprio carro e envia pedidos.

## Testes

- No Rustudio (Command Bar): `print(require(game.ServerStorage.Tests.SelfTest)())`
- Fora dele, com [Lune](https://github.com/lune-org/lune): `lune run tests/sim 60` corre as 3 pistas nas 3 dificuldades.
- Gerar o arquivo do jogo: `rojo build -o TurboCircuit.rbxl`
