---
name: raio-x
description: Raio-X do Top 1% - lê as últimas conversas do Claude Code da pessoa e dá uma nota de 0 a 100 no jeito de usar a IA, com os mesmos critérios que a Anthropic usou no estudo de 400 mil sessões (clareza, conferência, quem corrige quem, feedback), mostra as 3 coisas que mais seguram a pessoa com exemplos reais das conversas dela e reescreve um pedido dela do jeito certo. Use quando a pessoa disser "raio-x", "me dá uma nota", "eu tô no top 1%?", "como eu uso o Claude?", "avalia meu jeito de pedir".
---

# Raio-X do Top 1%

A Anthropic analisou cerca de 400 mil sessões do Claude Code de 235 mil pessoas e não classificou ninguém pelo cargo.
O que separava quem conseguia resultado de quem não conseguia era o jeito de trabalhar com o Claude: quão claro a pessoa
explicava o que queria, se pedia pro Claude conferir o trabalho e se era ela que corrigia o Claude ou o contrário.
Iniciantes chegaram a um resultado conferido 15% das vezes; quem trabalhava melhor chegou perto do dobro.

Este Raio-X aplica esses critérios nas conversas da própria pessoa. É uma **estimativa feita pelo Claude com base nos
critérios do estudo**, não uma nota oficial da Anthropic. Diga isso no relatório.

## Passo 1: juntar as conversas

Rode o script que vem com a skill (ele só lê arquivos do computador e não envia nada pra lugar nenhum):

```
python3 <pasta desta skill>/scripts/extrair.py --sessoes 30 --saida raio-x-dados.json
```

Ele lê as conversas do Claude Code salvas em `~/.claude/projects/` e gera `raio-x-dados.json` com um resumo de cada
sessão (o primeiro pedido, as correções, as interrupções). Conversas do chat normal do site do Claude não ficam no
computador, então não entram. Se aparecerem menos de 5 sessões, avise que a nota fica pouco confiável.

## Passo 2: avaliar (leia os pedidos de verdade, não só os números)

Dê uma nota de 0 a 100 em cada critério, olhando os textos das sessões:

1. **Clareza do pedido** (peso 35): o primeiro pedido diz o trabalho inteiro, o porquê, as regras que importam e como
   fica pronto? Pedido de uma linha pra uma tarefa grande perde ponto. Passo a passo detalhado onde o Claude poderia
   decidir o caminho também perde um pouco.
2. **Conferência** (peso 25): a pessoa diz o que é "pronto" e dá conferências de sim ou não? Ou só diz "confere seu
   trabalho" (vago) ou nada?
3. **Quem corrige quem** (peso 25): quando dá errado, a pessoa explica o que está errado, por que e como seria o certo?
   Ou fica em idas e voltas ("não", "de novo", "não era isso")? Muitas correções seguidas pela mesma falta de informação
   perdem ponto. Corrigir o pedido original (voltar e reescrever) ganha ponto.
4. **Não desistir e não atropelar** (peso 15): sessões abandonadas no meio dos erros ou interrompidas o tempo todo
   perdem ponto; sessões que chegam a um resultado ganham.

Nota final = média ponderada. Faixas: 0–39 Iniciante, 40–59 Intermediário, 60–79 Avançado, 80–100 Top 1%.

## Passo 3: o relatório (uma página visual)

Crie `raio-x.html` na pasta atual, uma página só, bonita e fácil de ler (fundo escuro, laranja do Claude, fonte Inter),
com:

1. A **nota final** grande, a faixa e uma frase do que ela quer dizer.
2. As **4 notas** em barras, cada uma com uma frase de explicação.
3. **As 3 coisas que mais te seguram**, cada uma com:
   - um trecho real de um pedido da pessoa (curto, e sem nomes de clientes, senhas ou dados pessoais: troque por [cliente]),
   - o que faltou,
   - o que fazer da próxima vez.
4. **Antes e depois**: pegue o pior primeiro pedido e reescreva nas 4 partes (o trabalho, o porquê, as regras, pronto
   quando), pronto pra copiar.
5. No rodapé: "Estimativa feita pelo Claude com os critérios do estudo da Anthropic sobre 400 mil sessões do Claude
   Code. Não é uma nota oficial da Anthropic." e "Rode de novo daqui a 2 semanas pra ver se subiu."

Abra a página pra pessoa (ou diga o caminho) e responda no chat só com a nota, a faixa e as 3 coisas em uma linha cada.

## Cuidados
- Não copie pro relatório senhas, chaves, e-mails, telefones ou dados de clientes. Na dúvida, troque por [dado].
- Não envie os dados pra nenhum site. Tudo fica no computador.
- Seja justo: aponte também o que a pessoa já faz bem.
