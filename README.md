# Configuração de plugins do Claude Code

Abra uma sessão do Claude Code na nuvem com este repositório e os plugins abaixo são instalados automaticamente (via `.claude/settings.json`):

- unslop — tira a cara de "feito por IA" de interfaces
- ponytail — modo "dev sênior preguiçoso" (solução mais simples que funciona)
- superpowers — TDD, debugging, planos, code review
- ui-ux-pro-max — banco de estilos, paletas e fontes para UI
- egm (Elephant-Goldfish Model) — escrever e revisar docs de design
- context-mode — economiza contexto: roda comandos num sandbox e só devolve o resumo ao Claude

Para usar em outro projeto, copie a pasta `.claude/` para a raiz dele.

## Kit Top 1% (davixavier-coder/kit-top-1-porcento)

Instalado em `.claude/skills/` e `.claude/output-styles/`:

- **raio-x** — "faz meu raio-x": nota de 0 a 100 no seu jeito de usar o Claude Code
- **me-entrevista** — "me entrevista": monta um pedido claro em 4 partes
- **faxina** — "faz uma faxina na minha configuração": revisa skills, instruções, conectores etc.
- **Estilo Enxuto** — escolha o estilo de resposta "Enxuto" (`/output-style`)

## VIRUS.EXE — mod para Super Mario 64 Coop DX

Pasta `virus-corrompido/`: um vírus que corrompe o jogo aos poucos (objetos saem do lugar, fases e partes do
castelo mudam, cores, música e textos apodrecem). Instruções em `virus-corrompido/README.md`.

## ANA.ai — mod de história para Super Mario 64 Coop DX

Pasta `ana-ai/`: uma IA "ajudante" que vai se apegando ao jogador, apaga inimigos, refaz as fases e termina num
questionário com dois finais. Instruções em `ana-ai/README.md`.

## Desenho animado 2D/3D (davixavier-coder/Animated-23D-Xavier)

Skill em `.claude/skills/desenho-animado/`. Peça: "usa a skill de desenho animado e faz um short de 20 segundos, com
bonecos em 3D, contando essa história: …". Na primeira vez, o Claude monta o projeto Remotion (precisa de Node e ffmpeg).
