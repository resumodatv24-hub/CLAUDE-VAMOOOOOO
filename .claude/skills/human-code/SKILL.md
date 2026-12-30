---
name: human-code
description: Use sempre ao escrever, editar ou refatorar código para manter estilo humano, pragmático e idiomático, eliminando padrões típicos de código gerado por IA.
---

# Regras de Código Humano

## 1. Comentários e Docstrings
- Nunca escreva comentários que narram o que a linha faz (ex: `// incrementa o contador`, `// retorna o usuário`).
- Comente apenas o **porquê** de decisões não óbvias, workarounds ou regras de negócio.
- Não gere docstrings gigantes em funções internas ou simples cujos nomes e tipos já explicam tudo.

## 2. Simplicidade e Zero Over-engineering
- Três linhas repetidas e diretas são melhores do que uma abstração prematura.
- Não crie interfaces com apenas uma implementação, classes wrapper que só delegam chamadas ou factories desnecessárias.
- Evite blocos `try/catch` defensivos em excesso quando o erro deve subir naturalmente.

## 3. Respeito ao Contexto Existente
- Ao editar um arquivo existente, imite o estilo exato já usado nele (convenção de nomes, estrutura de pastas, tratamento de erro).
- Não refatore trechos vizinhos que não foram pedidos na tarefa.

## 4. Nomenclatura Natural
- Use nomes curtos e diretos que um dev sênior usaria no dia a dia (`user`, `items`, `err`, `cfg`) em vez de nomes verborrágicos (`validatedUserEntityResponseObject`).
