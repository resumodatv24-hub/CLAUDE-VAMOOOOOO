# Playground Do Heitor (addon do Minecraft Bedrock)

Addon do mundo "Playground Do Heitor", um playground com 4 minigames.

## Instalar

1. Baixe `dist/PlaygroundDoHeitor.mcaddon` e abra o arquivo. O Minecraft importa os dois pacotes sozinho.
2. Nas configurações do mundo, ative **Pacotes de Comportamento → Playground Do Heitor**. O pacote de recursos entra junto.
3. Ative os **cheats**. Bloco de comando só funciona com cheats, e os comandos `/ativar` e `/blocos` precisam de operador.

Versão mínima: Minecraft Bedrock 1.21.90.

## O que já tem

### Blocos de comando no criativo
Na aba **Itens** do criativo há o grupo **Blocos de Comando**. Abra o grupo para ver:
- Bloco de Comando
- Bloco de Comando em Cadeia
- Bloco de Comando de Repetição
- Bloco de Comando Vermelho

Você também pode buscar por "comando".

Quando o item vai para o seu inventário, ele vira o bloco de comando de verdade.

### Bloco de Comando Vermelho
1. Pegue o **Bloco de Comando Vermelho** no criativo e coloque no mundo.
2. Clique com o botão direito nele (no modo criativo). Abre uma tela para escrever:
   - **Nome**: sem espaços, ex.: `porta1`
   - **Comandos**: até 5, ex.: `say Olá!` (a `/` no começo é opcional)
3. No chat, digite **`/ativar porta1`**. Os comandos rodam a partir da posição do bloco, igual a um bloco de comando. `@p`, por exemplo, pega o jogador mais perto do bloco.

Outras coisas:
- Se vários blocos tiverem o mesmo nome, `/ativar` dispara todos de uma vez.
- O nome não diferencia maiúsculas de minúsculas.
- `/blocos` lista todos os Blocos de Comando Vermelhos do mundo.
- Um bloco de comando normal também pode rodar `/ativar porta1`. Isso serve para ligar as peças dos minigames.
- Só quebra no criativo. Explosões não destroem o bloco.
- Se o jogo reclamar de nome repetido, use `/phd:ativar` e `/phd:blocos`.

## Para quem for mexer no código

```
PlaygroundDoHeitor_BP/   pacote de comportamento (blocos, itens, scripts)
PlaygroundDoHeitor_RP/   pacote de recursos (texturas, nomes)
ferramentas/gerar_texturas.py   recria as texturas do bloco vermelho e os ícones
ferramentas/empacotar.sh        gera dist/PlaygroundDoHeitor.mcaddon
ferramentas/validar.py          confere os arquivos com os esquemas oficiais da Mojang
```
