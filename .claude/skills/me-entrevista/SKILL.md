---
name: me-entrevista
description: Entrevista a pessoa, uma pergunta por vez, até ficar claro o que ela quer, e depois escreve o pedido completo nas 4 partes (o trabalho, o porquê, as regras e como fica pronto). Use quando a pessoa disser "me entrevista", "me ajuda a escrever o pedido", "não sei explicar o que eu quero", "monta o prompt pra mim", ou quando um pedido vier vago demais pra dar um bom resultado.
---

# Me entrevista

Segundo o estudo da Anthropic com 400 mil sessões do Claude Code, quem tira os melhores resultados é quem explica com
clareza o que quer. Esta skill faz isso por você: ela te entrevista até ficar claro e escreve o pedido no formato que
funciona com os modelos novos.

## Como conduzir a entrevista

1. Leia o que a pessoa já escreveu (se escreveu algo). Não pergunte o que já está respondido.
2. Faça **uma pergunta por vez**, curta, em português simples, e espere a resposta. Nunca mande uma lista de perguntas.
3. Cubra as 4 partes, nesta ordem, só até ficar claro (normalmente 4 a 8 perguntas no total):
   - **O trabalho inteiro**: o que precisa existir no fim? Pra quem é? (Não um passo; a tarefa toda.)
   - **O porquê**: pra que isso serve? O que a pessoa vai fazer com o resultado? (Com o motivo, o Claude toma as
     pequenas decisões do jeito que ela tomaria.)
   - **As regras**: o que não pode mexer, o que não pode fazer, de onde tirar a informação. Só as que importam de verdade.
   - **Como fica pronto**: como a pessoa vai saber que ficou bom? Transforme a resposta em 2 a 4 conferências de
     **sim ou não** (ex.: "cada número está na planilha de origem?", "cabe numa página?", "cita o prazo?"). Se ela
     tiver um exemplo de que gosta, peça.
4. Se uma resposta vier vaga ("quero que fique bom", "profissional"), peça um exemplo ou uma conferência de sim ou não.
5. Se a pessoa travar numa pergunta, ofereça 2 ou 3 opções concretas pra ela escolher.

## Quando ficar claro

Escreva o pedido final assim, num bloco pronto pra copiar:

```
[O TRABALHO] O que eu preciso: …
[O PORQUÊ] Isso serve pra …
[AS REGRAS] Use só … / Não mexa em … / Não envie nada sem eu aprovar.
[PRONTO QUANDO] Antes de me mostrar, confira cada item e marque passou ou não passou, com a prova:
- …
- …
```

Regras do texto:
- Escreva como quem fala com um colega de trabalho. Nada de "você é um especialista com 20 anos de experiência".
- Nada de MAIÚSCULAS, "IMPORTANTE!!!" ou "NUNCA!!!": a Anthropic diz que isso faz os modelos novos exagerarem.
- Diga **o que** fazer e deixe o Claude decidir **como**: não escreva passo a passo, a não ser que a pessoa já tenha um
  jeito fixo de fazer (aí, sim, liste os passos dela).

Depois pergunte: "Quer que eu já faça agora com esse pedido?"
