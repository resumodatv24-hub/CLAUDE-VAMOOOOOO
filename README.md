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

## Desenho animado 2D/3D (davixavier-coder/Animated-23D-Xavier)

Skill em `.claude/skills/desenho-animado/`. Peça: "usa a skill de desenho animado e faz um short de 20 segundos, com
bonecos em 3D, contando essa história: …". Na primeira vez, o Claude monta o projeto Remotion (precisa de Node e ffmpeg).

## Chromatic (FNF)

`chromatic.py` gera as notas C3 a C6 a partir da voz de um personagem. Precisa de ffmpeg e de `pip install -r requirements.txt`.

1. `python chromatic.py analisar entrada/video.mp4 --trechos 0:12-0:18` salva até 10 candidatos em `amostras/`.
2. Ouça, escolha e rode `python chromatic.py gerar 3 7`. O resultado sai em `saida/`.
3. `python chromatic.py dwp Cleitin` monta `saida/Cleitin.dwp`, um instrumento do DirectWave (FL Studio e FL Studio Mobile). A primeira nota fica no C5 e as notas seguram em loop.

Para o estilo do tutorial (vogais em loop, 50 notas), veja `.claude/skills/chromatic/SKILL.md`.

Teste: `python teste_chromatic.py`

Skills de áudio instaladas (MIT): **phonetics-praat** ([awesome-rosetta-skills](https://github.com/xjtulyc/awesome-rosetta-skills)) e **audio-cleanup** ([nemock/audio-cleanup-skill](https://github.com/nemock/audio-cleanup-skill)).
