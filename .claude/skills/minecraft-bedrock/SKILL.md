---
name: minecraft-bedrock
description: Cria, corrige, atualiza, testa e empacota addons de Minecraft Bedrock (behavior pack, resource pack, Script API, .mcaddon). Use sempre que o pedido citar addon ou mod de Minecraft Bedrock, MCPE ou Pocket Edition, mob, item, bloco, arma, bioma, dimensão ou partícula para Bedrock, manifest.json, Content Log, "meu addon não funciona" ou publicar no MCPEDL. Não serve para mods de Minecraft Java (Forge, Fabric).
---

# Modder de Minecraft Bedrock

Fatos conferidos em 26/12/2026: jogo 1.26.70, `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.4.0.
O Bedrock muda a cada 6 semanas. **Sua memória está velha: confira na fonte antes de escrever.**

## Fluxo

1. **Versões de hoje:** `npm view @minecraft/server dist-tags` e
   `curl -s https://raw.githubusercontent.com/Mojang/bedrock-samples/main/version.json`.
   Se mudou, leia as notas (tabela de fontes) e atualize os fatos deste arquivo.
2. **Alvo:** descubra a versão do jogo da pessoa e o aparelho. Sem resposta, use a estável atual e diga isso.
3. **Parta do vanilla**, não do zero: copie a estrutura do mob, item ou bloco mais parecido em `bedrock-samples`.
4. **JSON define, script dá a lógica.** Só use script para o que o JSON não faz.
5. **Passo a passo de cada tipo:** use as skills oficiais da Mojang, do plugin `minecraft` (`create-mob`, `create-item`,
   `create-block`, `add-script`, `design-model`, `particles`, `override-vanilla`, `debug-addon`, `upgrade-content`).
   Se o plugin não carregou: `npx -y @minecraft/creator-tools@latest skills <nome>`.
6. **Confira sempre antes de entregar**, em todo addon e a cada mudança:

   ```bash
   node <pasta desta skill>/scripts/conferir.mjs <projeto> --pacote <saída>
   ```

   O projeto tem `behavior_packs/<nome>/` e `resource_packs/<nome>/`. O script roda o validador da Mojang, checa os
   scripts contra a versão exata do manifesto e gera o `.mcaddon`. Com TypeScript, compile antes: ele confere o `.js`.
   Corrija os erros e explique cada aviso que sobrar.
   Não empacote com `mct export`: ele troca, sem avisar, as versões de `@minecraft/server` no manifesto do projeto e do
   pacote pela mais nova. O `--pacote` do script compacta os arquivos como estão.
7. **Entregue** o `.mcaddon`, como instalar no aparelho da pessoa e uma lista curta do que testar no jogo.
   Aprovado no script não é testado no jogo. Diga isso.

O EULA do Minecraft só a pessoa pode aceitar (`npx @minecraft/creator-tools@latest eula`). Criar projeto pelos modelos
do Creator Tools exige isso. Validar e empacotar não exigem.

## Onde confirmar cada coisa

Learn, wiki e exemplos são públicos no GitHub, mesmo com os sites bloqueados. Clone com `--depth 1` fora do projeto.

| Dúvida | Fonte |
| --- | --- |
| A função existe nesta versão? | `npm pack @minecraft/server@<versão>` e leia o `index.d.ts` (fonte definitiva) |
| Como o vanilla faz? | `Mojang/bedrock-samples` |
| Campo de um JSON | `Mojang/bedrock-schemas` (tem versão no npm) |
| O que mudou ou quebrou | `MicrosoftDocs/minecraft-creator`, `creator/Documents/Update1.26.*.md` (2 GB; baixe só o arquivo por raw) |
| Exemplos que funcionam | `microsoft/minecraft-samples` e `microsoft/minecraft-scripting-samples` (alguns são antigos) |
| Truques e limites | `Bedrock-OSS/bedrock-wiki`, pasta `docs/` |
| Matemática, vetores | `Mojang/minecraft-scripting-libraries` |
| Depurar no VS Code | `Mojang/minecraft-debugger` |

Vídeo e blog envelhecem rápido: servem para ideias e modelagem, nunca como prova de API. Desconfie de tudo que usa
`minecraft:custom_components`, `worldInitialize`, `runCommandAsync` ou "Holiday Creator Features".

## Erros que mais quebram addon

**Falha calada, sem aviso no jogo**
- Componente custom exige `format_version` 1.21.90+ no bloco ou item. Abaixo disso ele é ignorado.
- `onTick` só dispara se o bloco tiver `minecraft:tick`.
- `format_version` é por tipo de arquivo, não é a versão do jogo. Copie a do vanilla para aquele tipo.

**Script API 2.x**
- Registre componentes em `system.beforeEvents.startup`. Nesse momento o mundo ainda não existe: ler jogadores, blocos
  ou propriedades dá erro. Deixe para `world.afterEvents.worldLoad`.
- Evento `before` e callback de comando custom não podem mudar o mundo. Use `system.run(() => ...)`.
- Não existem `setTimeout`, `fetch`, `player.startRiding` nem `chatSend` estável.
- Entidade pode sumir entre ticks: cheque `entity.isValid` (propriedade, não função) depois de qualquer espera.
- `applyKnockback({ x, z }, forcaVertical)`.
- Sem API `-beta`, a menos que a pessoa aceite ligar "Beta APIs": quebra a cada versão do jogo.

**Mudanças recentes**
- 1.26.20: tag de bloco vai em `minecraft:tags`; `ambient_occlusion` é número; `menu_category` exige `category`.
- 1.26.30: item com `components` vazio não registra.
- Do 1.26.0 em diante: vários intervalos de entidade só aceitam `{ "min": x, "max": y }`.
- 1.26.40 e 1.26.50: JSON de entidade mais rígido. Leia as notas antes de subir o `format_version`.
- 1.26.50: `"product_type": "addon"` no manifesto **não mantém mais as conquistas ativas** (MCPE-242529, pela wiki).
  Nunca prometa addon "compatível com conquistas".

**Interface:** JSON UI está sendo abandonada e pode quebrar em qualquer versão. Para menus, use `CustomForm` e `MessageBox`
do `@minecraft/server-ui` (2.1.0+). Só mexa em JSON UI para HUD, alterando o mínimo.

## Regras de projeto

- Namespace único `autor_pacote:` em tudo: ids, texturas, geometria (`geometry.autor_pacote.x`), tags, placares, loot.
  Não mude depois de publicar, senão os itens somem dos mundos.
- UUIDs novos em addon novo (`crypto.randomUUID()`). Ao atualizar, mantenha os UUIDs e suba a versão.
- `min_engine_version` nos dois pacotes. O BP depende do RP com versão igual. RP com `"pack_scope": "world"`.
  A diretriz oficial de addons cooperativos pede dependência nos dois sentidos; a skill `debug-addon` da Mojang diz que
  basta BP → RP. Use BP → RP, e os dois sentidos só para o Marketplace.
- Não sobrescreva `minecraft:player`, mobs vanilla nem UI, a não ser que o pedido seja esse. Avise do conflito com
  outros addons.
- Não remova id já publicado: o conteúdo some do mundo da pessoa.
- Textura no caminho `textures/<autor>/<pacote>/`. Nomes em `pt_BR` e `en_US`.
- Não use textura, modelo ou código de outro addon sem permissão.

## Desempenho: pense no celular

- Alvo: até 25 MB, 3.500 arquivos e 10.000 permutações de bloco. Cada estado de bloco tem no máximo 16 valores.
- Texturas até 256x256 em bloco e item, 2048x2048 no resto. Modelo de bloco com até 50 cubos.
- Poucas entidades carregadas (a wiki sugere menos de 30). `opaque` é mais leve que `alpha_test`, e este que `alpha_blend`.
- Addon não muda V-Sync, limite de FPS nem distância de renderização: são ajustes do jogador (`gfx_vsync` no `options.txt` do PC).
- Evento em vez de varredura. Se precisar repetir, intervalo de 10 a 20 ticks, com `maxDistance` e `type` no filtro.
- Trabalho grande vai em `system.runJob` com `yield`. O watchdog acusa pico acima de 100 ms.
- Todo efeito em cadeia, projétil ou entidade temporária tem limite e limpeza, inclusive se o jogador sair do mundo.

## O que os jogadores reclamam

Dos comentários de 7 addons no MCPEDL (amostra pequena, quase toda de um estúdio só, 26/12/2026):

- **"Precisa de experimentos?" e "funciona com conquistas?"** se repetem em vários. Responda na descrição.
- Mob novo nascendo demais faz desinstalar. Comece com peso de spawn baixo.
- Item forte demais tira a graça. Dê custo, recarga ou durabilidade.
- BP e RP separados confundem. Entregue um `.mcaddon` só.
- Pedem compatibilidade com Vibrant Visuals e com outros addons.
- Bugs citados: durabilidade que não gasta ao minerar, som faltando, receita e item que não carregam. Teste os quatro.

Para publicar no MCPEDL: conteúdo próprio ou com permissão e crédito, sem `.exe`, sem coletar dados, sem pop-up, e no
máximo 1 redirecionamento e 30 segundos de espera no link.
