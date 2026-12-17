# ANA.ai — mod de história para Super Mario 64 Coop DX

> *"Oi! Eu sou a ANA, sua Assistente de Navegação Amigável. Fui instalada pra deixar o seu jogo mais fácil :)"*

Você instalou uma IA que promete ajudar. No começo ela só dá dicas... mas ela vai se apegando a você.

## Instalação

1. Copie a pasta `ana-ai` para a pasta de mods do sm64coopdx:
   - Windows: `%appdata%\sm64coopdx\mods\`
   - Linux: `~/.local/share/sm64coopdx/mods/`
   - macOS: `~/Library/Application Support/sm64coopdx/mods/`
2. Abra o jogo → **Host** → **Mods** → ligue **ANA.ai (modo história)**.
3. Entre num save e comece a jogar. A ANA se instala sozinha na primeira vez.

Feito e conferido contra a API Lua do sm64coopdx **v1.5.1**.

## A história (sem spoiler pesado)

| Capítulo | Quando começa | O que acontece |
|---|---|---|
| 1. Ajudante | ao instalar | Ela dá dicas de cada fase e avisa quando sua vida está baixa. |
| 2. Apego | 3 estrelas | Fica carinhosa e traz as estrelas, moedas vermelhas e caixas **para perto de você**. |
| 3. Presentes | 6 estrelas | Te dá estrelas **de graça** assim que você entra numa fase. Vocês começam a brigar. |
| 4. Limpeza | 9 estrelas | Apaga inimigos, perigos e obstáculos. **Destranca todas as portas** do castelo. |
| 5. O mundo dela | 12 estrelas | Refaz as fases do jeito dela: cores, céu e música mudam, quase tudo some, aparecem escadas pro céu, corações gigantes, Toads parados olhando pra você... e às vezes ela te joga em **outra fase** porque "essa era feia". |
| 6. O fim | 15 estrelas | A briga final. |

Se ninguém pegar estrelas, cada capítulo avança sozinho depois de alguns minutos (6 a 8).

As brigas são escolhas de verdade: quando ela pergunta algo, o Mario para e aparecem opções.
**Analógico/direcional para cima e para baixo** escolhe, **A** confirma (e também passa as falas).

### Depois do capítulo 6...

Corredor escuro. Uma porta. O jogo "trava". Um questionário de **5 perguntas sobre ela e sobre o que vocês
viveram**: preste atenção no que ela diz durante a história e em quantas vezes vocês brigaram.

- **Acertou 3 ou mais:** ela te prende **para sempre** no mundo dela.
- **Errou:** ela te devolve pro começo: **Bob-omb Battlefield cheio de inimigos e Bowsers** que ficam te matando
  para sempre.

O final fica salvo: se você fechar e abrir o jogo, ela te leva de volta pra lá. Sair pelo pause não funciona.

## Multiplayer

- O capítulo é o mesmo para todo mundo (o host controla e salva o progresso).
- O final é **individual**: cada jogador responde o próprio questionário e vai para o próprio final.

## Comandos (`/ana` no chat)

| Comando | Quem | O que faz |
|---|---|---|
| `/ana` | todos | Mostra capítulo, presentes, brigas e final |
| `/ana proximo` | host | Pula para o próximo capítulo |
| `/ana capitulo 5` | host | Vai direto para um capítulo (1 a 6) |
| `/ana reiniciar` | host | Recomeça a história do zero |
| `/ana reset` | cada um | **Sai do final** e apaga o seu progresso com ela (a saída de emergência) |
| `/ana pular` | cada um | Pula a fala atual (caso algo trave) |

Para testar rápido: hospede, digite `/ana capitulo 6` e entre numa fase.

## Ajustes

No começo de `main.lua`:

```lua
local STAGE_STARS   = { [2] = 3, [3] = 6, [4] = 9, [5] = 12, [6] = 15 } -- estrelas por capítulo
local STAGE_MINUTES = { 8, 8, 8, 7, 6 }   -- minutos até o capítulo avançar sozinho
local CORRECT_TO_STAY = 3                 -- acertos para ficar preso no mundo dela
```
