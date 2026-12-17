# VIRUS.EXE — mod para Super Mario 64 Coop DX

Um "vírus" que corrompe o jogo **aos poucos**. Quanto mais tempo vocês jogam (e quanto mais estrelas pegam),
pior fica. Funciona sozinho ou em grupo: todo mundo vê o mesmo mundo corrompido.

## Instalação

1. Copie a pasta `virus-corrompido` inteira para a pasta de mods do sm64coopdx:
   - Windows: `%appdata%\sm64coopdx\mods\`
   - Linux: `~/.local/share/sm64coopdx/mods/`
   - macOS: `~/Library/Application Support/sm64coopdx/mods/`
2. Abra o jogo → **Host** → **Mods** → ligue **VIRUS.exe**.
3. Só quem hospeda precisa ter o mod: ele é enviado automaticamente para quem entrar.

Feito e conferido contra a API Lua do sm64coopdx **v1.5.1**.

## Os 5 estágios

| % | Estágio | O que acontece |
|---|---------|----------------|
| 5 | **Incubação** | Objetos começam a sair um pouco do lugar. Chuviscos raros e mensagens estranhas na tela. |
| 20 | **Infecção** | Objetos giram e andam mais longe. As cores das fases começam a mudar. Pedaços flutuantes aparecem. O céu do castelo fica assombrado. A câmera e a tela começam a falhar. |
| 40 | **Mutação** | Plataformas entortam e mudam de tamanho (a colisão muda junto). Inimigos e moedas viram outras coisas. **Blocos e plataformas sólidos aparecem flutuando**. A água sobe ou desce. A música fica mais lenta. As roupas dos jogadores mudam de cor. Controles invertidos e gravidade quebrada de vez em quando. |
| 60 | **Podridão** | Tudo é jogado longe. Objetos tremem na tela. Um terço dos diálogos (Toads, placas, cenas) é reescrito com coisas perturbadoras — dois terços no Colapso. O castelo fica vermelho, neva lá dentro, o céu pega fogo e a música vira a de fase assombrada. |
| 85 | **Colapso** | Coisas gigantes ou minúsculas, plataformas voando, nevasca de estática, apagões, a tela rasgando. |

### Partes do castelo

No castelo (por dentro, nos jardins e no pátio) a corrupção é mais forte: portas, portas de estrela, bandeiras,
árvores e Toads sem animação são arrancados e ficam flutuando pelos corredores. A cor puxa para o vermelho,
o fosso muda de nível e os diálogos são reescritos.

### O que o vírus não estraga

Para o jogo continuar zerável, o vírus **nunca move** portas, warps, canos, estrelas, chaves, o Bowser e o alçapão
do castelo. Esses objetos só tremem na tela.

## Como a corrupção sobe

- Sozinha com o tempo: de 0% a 100% em **45 minutos** na velocidade 1.
- **+1,5%** a cada estrela coletada.
- O progresso fica salvo no host: na próxima sessão o vírus continua de onde parou.

## Comandos (`/virus` no chat)

| Comando | Quem | O que faz |
|---------|------|-----------|
| `/virus` ou `/virus status` | todos | Mostra a % e o estágio |
| `/virus set 70` | host | Pula direto para 70% |
| `/virus speed 3` | host | Velocidade (0 a 20; 0 = só sobe com estrelas) |
| `/virus pause` | host | Pausa / despausa |
| `/virus cure` | host | Zera o vírus (as fases voltam ao normal quando vocês saírem e entrarem de novo) |
| `/virus hud` | cada um | Liga/desliga o medidor no canto da tela |
| `/virus eventos` | cada um | Liga/desliga os eventos no jogador (controles invertidos, gravidade, câmera, apagão) |

No menu do mod (Pause → Mods → VIRUS.exe) também tem um controle de velocidade, os botões do medidor e dos
eventos e um botão para curar.

## Ajustes

No começo de `main.lua`:

```lua
local MINUTES_TO_FULL = 45    -- minutos para chegar a 100%
local STAR_BONUS      = 1.5   -- % extra por estrela
local TIER_THRESHOLDS = { 5, 20, 40, 60, 85 }  -- % de cada estágio
```

Para testar rápido: hospede, digite `/virus set 50` e entre em qualquer fase.
