---
name: faxina
description: Faxina na configuração do Claude - olha as skills, as instruções (CLAUDE.md), a memória, os conectores, os ganchos e as tarefas agendadas, mostra tudo numa página só com uma correção sugerida pra cada coisa, e só limpa o que a pessoa aprovar (com cópia de segurança antes). Use quando a pessoa disser "faxina", "detox", "limpa minha configuração", "meu Claude tá lento/bagunçado/caro", "tenho skill demais", ou a cada duas semanas.
---

# Faxina

Quanto mais você usa o Claude, mais você acumula: skill, conector, instrução, memória, tarefa agendada. Aí o Claude
segue regra que mudou faz meses, usa a skill errada, e tarefa falha sem ninguém ver. E tudo que está na configuração
entra em toda conversa: quanto mais coisa velha, mais lento, mais bagunçado e mais caro. Segundo a Anthropic, as
instruções que os próprios funcionários escreveram pro Claude foram de algumas centenas de linhas pra 8.500 em um ano.
A própria Anthropic cortou mais de 80% das instruções do Claude Code sem perder nada nos testes.

Esta skill faz a faxina em 3 passos. **Ela nunca apaga nada sem a pessoa aprovar, e sempre guarda uma cópia antes.**

## Passo 1: inventário (só lê)

Rode o script que vem com a skill, na pasta do projeto em que a pessoa trabalha:

```
python3 <pasta desta skill>/scripts/inventario.py --pasta . --saida faxina-dados.json
```

Ele lista as skills (com a descrição, o tamanho e há quanto tempo não mudam), os arquivos de instrução (CLAUDE.md) com
o tamanho e quantas palavras "gritadas" têm (IMPORTANTE, NUNCA, SEMPRE…), linhas repetidas entre arquivos, as pastas de
memória, os conectores (só os nomes) e os ganchos. Ele não mostra senhas nem chaves.

Depois:
- **Tarefas agendadas**: se você tiver uma ferramenta pra listar as tarefas agendadas, use. Se não, pergunte à pessoa
  quais tarefas agendadas ela tem e se alguma parou de funcionar.
- **Conectores**: se der, confira quais respondem. Se não der, marque "conferir" e diga como (Personalizar → Conectores).
- Leia de verdade os arquivos que o inventário apontou como suspeitos (instruções grandes, skills parecidas, memórias
  velhas) antes de sugerir qualquer coisa.

## Passo 2: o relatório (uma página)

Crie `faxina.html` na pasta atual: uma página só, fácil de ler, com 5 blocos:

1. **Skills**: as que ninguém usa, as que fazem a mesma coisa, as que têm descrição vaga (o Claude decide usar a skill
   pela descrição, então descrição vaga = skill que não é usada ou é usada na hora errada).
2. **Instruções e memória**: arquivos acima de 200 linhas, regras gritadas, regras repetidas em mais de um lugar,
   regras que se contradizem, coisas velhas ou que o Claude já descobre sozinho olhando os arquivos.
3. **Conectores**: os que não são usados ou estão quebrados.
4. **Tarefas agendadas**: as que falham, as repetidas e as que não servem mais.
5. **Ganchos e estilos**: os que ninguém lembra pra que servem.

Para **cada item**, uma linha com: o que é, o problema em português simples e a correção sugerida (manter, encurtar,
juntar com X, reescrever sem gritar, apagar). No topo, o total: "Achei N coisas pra arrumar".

Abra a página pra pessoa e pergunte quais correções ela aprova: todas, nenhuma ou só algumas (pelo número).

## Passo 3: limpar (só o que foi aprovado)

1. Antes de mudar qualquer arquivo, copie tudo que vai mudar pra `~/.claude/faxina-backup/<data de hoje>/`, mantendo os
   caminhos. Diga onde ficou a cópia.
2. Aplique só as correções aprovadas. Nunca apague senhas, chaves ou configurações de conectores sem a pessoa pedir
   explicitamente aquele item.
3. Ao encurtar instruções: mantenha só o que o Claude não descobriria sozinho (as regras da pessoa e dos clientes, o
   jeito dela, o que ele erraria numa sessão nova), escreva como quem fala com um colega e tire as MAIÚSCULAS e "!!!".
4. No fim, mostre o antes e o depois em números (skills, linhas de instrução, memórias) e diga que algumas mudanças só
   valem numa conversa nova.

Ofereça criar uma tarefa agendada pra rodar a faxina a cada 2 semanas.

## O que esta skill não faz
- Não apaga as conversas antigas do site ou do app do Claude: isso é feito à mão, na lista de conversas.
- Não muda nada sem aprovação.
