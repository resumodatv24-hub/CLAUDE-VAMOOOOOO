# Ore UI Lite

Addon de Minecraft Bedrock (1.21.100 ou mais novo) que refaz o visual da Ore UI usando a interface nativa do jogo, sem navegador embutido.

- `dist/OreUILite.mcaddon`: visual + menu `/orelite:menu`
- `dist/OreUILite-visual.mcpack`: só o visual

## O que ele faz

- Botões, janelas, abas, interruptores e espaços de item no estilo Ore UI em todas as telas nativas (inventário, baús, chat, formulários).
- Transições de tela de 0,25–0,6 s passam para 0,05 s.
- Panorama do menu: de 6 imagens de 1024×1024 (24 MB descomprimidas) para 6 de 16×16 numa cor só.
- `/orelite:menu` (só operadores): modo de jogo, dificuldade, horário, clima e 22 regras num formulário só, aplicando apenas o que mudou.

## O que ele não faz

As telas que já são Ore UI (jogar, criar mundo, configurações) continuam iguais e com o mesmo peso. Elas ficam dentro da instalação do jogo e resource packs não podem trocá-las.

## Desenvolvimento

    python3 build.py   # desenha as texturas e gera dist/ (precisa de Pillow)
    node test.mjs      # testa o menu contra uma API simulada
