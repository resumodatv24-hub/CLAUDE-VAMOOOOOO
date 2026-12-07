# Configuração de plugins do Claude Code

Abra uma sessão do Claude Code na nuvem com este repositório e os plugins abaixo são instalados automaticamente (via `.claude/settings.json`):

- unslop — tira a cara de "feito por IA" de interfaces
- ponytail — modo "dev sênior preguiçoso" (solução mais simples que funciona)
- superpowers — TDD, debugging, planos, code review
- ui-ux-pro-max — banco de estilos, paletas e fontes para UI
- egm (Elephant-Goldfish Model) — escrever e revisar docs de design
- youtube-agent — 11 skills para canal do YouTube (`/yt-script`, etc.)

Para usar em outro projeto, copie a pasta `.claude/` para a raiz dele.

---

# Mod de FNF: Vs. B1-T — Arcade Showdown (Psych Engine 1.0.4)

Mod completo com 3 músicas originais (Insert Coin, Power Up, Final Boss), Story Mode, diálogos em PT-BR,
personagem original com forma Overdrive, fase com parallax, note type e eventos customizados, conquistas e opções.

- **Instalar:** copie a pasta [`Arcade-Showdown/`](Arcade-Showdown/) para `mods/` da Psych Engine 1.0.4.
- **Detalhes:** veja [`Arcade-Showdown/LEIA-ME.txt`](Arcade-Showdown/LEIA-ME.txt).
- **Geradores:** [`gerador/`](gerador/) tem o código que compõe as músicas, cria os charts e desenha a arte.


## Vs. Rolo: Episódio Perdido (`Episodio-Perdido/`)

Mod de terror para Psych Engine 1.0.4 inspirado na creepypasta *Suicidemouse.avi*, com
personagem original (Rolo, um ratinho de desenho P&B de 1931): 3 músicas, charts
Easy/Normal/Hard, forma distorcida, Nota Estática, Story Mode com diálogos, conquistas,
tela de título e menu. Gerador em `gerador/episodio-perdido/`
(`musica.py`, `arte_rolo.py`, `arte_cenario.py`, `dados.py`); charts com
`skills/fnf-psych-mod/scripts/make_charts.py`.

## Última Luz (`Ultima-Luz/`)

Mod de "desenho corrompido" para Psych Engine 1.0.4, com personagens originais: o BF
sobrevivente (moletom rasgado, curativos, mochila, microfone remendado), a Lumi no lugar
da GF (uma garota com uma lanterna gigante) e o Pompom, mascote de um programa infantil
sendo comido pela Escuridão. 3 músicas (Sinal Fraco, Desbotado, Fim da Transmissão) com
charts Easy/Normal/Hard, Nota Corrompida, eventos Lanterna e Escuridão, Pompom corrompido
na última música, Story Mode com diálogos, conquistas, opções do mod, tela de título e menus.

Game over próprio: a onda de Escuridão passa pelos dois e corrompe o BF e a Lumi; ao
apertar para recomeçar, a lanterna acende e os dois voltam ao normal
(`characters/dupla-corrompida.json` + campos `gameOver*` do chart).

Gerador em `gerador/ultima-luz/`: `musica.py` (músicas e sons), `arte_*.py` (personagens,
dupla da morte, cenário, título e menus), `arte_build.py` (atlas), `dados.py` (jsons, fase,
diálogos) e `lua_fase.lua` (efeitos da fase).
