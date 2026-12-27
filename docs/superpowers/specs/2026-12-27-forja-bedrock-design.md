# Forja: uma base comum para mods de Minecraft Bedrock

Status: aguardando aprovação.

## Para que serve

No Java Edition, o Forge deixa mods de autores diferentes funcionarem juntos: o
gerador de um alimenta a máquina de outro. No Bedrock, cada add-on vive isolado.
A Forja é um add-on que os outros usam como base para ter essa mesma ligação.

O dono do projeto joga no Android. "Forja" é um nome provisório.

## O que precisa dar certo

No celular, com três add-ons separados no mesmo mundo:

1. Coloco carvão no gerador e ele produz energia.
2. A fornalha encostada nele recebe essa energia e assa um item.
3. Saio do mundo, volto, e a energia e os itens continuam lá.
4. `/forja:mods` lista os mods instalados.

## Fora desta versão

- Cabos, canos, fluidos, telas próprias e dimensões.
- Mod nativo e REA. São a segunda etapa (ver "Etapa nativa").
- Rodar mods do Forge ou do NeoForge. Isso não é possível: são feitos para o Java Edition.

O que tornaria o projeto um fracasso mesmo funcionando: um mod simples exigir
que o autor entenda o código do Core.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Híbrido (escolhido)** | A base usa a API oficial e não precisa de launcher | Limitado à API até a etapa nativa |
| Só nativo | Acesso a mais partes do jogo | No Android o SDK só intercepta funções; quase tudo viria de engenharia reversa |
| Só add-ons | O mais simples | Sem saída quando a API não bastar |

Para ligar os mods, também havia duas opções:

- **Componentes compartilhados (escolhida):** o Core registra componentes e os
  mods os usam no JSON do bloco. O mod não precisa de código.
- **Mensagens entre scripts:** todo mod precisaria de código próprio para
  energia, e as respostas não seriam imediatas. Fica só para avisos.

## Como funciona

```
gerador (só JSON)      fornalha (só JSON)      outros mods
        \                    |                    /
         Forja Core: componentes, energia, avisos, lista
                             |
             API oficial (@minecraft/server 2.12.0)
```

### Componentes do Core

O autor do mod escreve isto no JSON do bloco:

| Componente | Parâmetros | O que faz |
|---|---|---|
| `forja:energy` | `capacity` | O bloco guarda energia |
| `forja:generator` | `rate`, `fuels: { item: ciclos }` | Gasta o combustível do espaço 0 e gera `rate` por ciclo |
| `forja:machine` | `usage`, `recipes: [{ input, output, cycles }]` | Gasta `usage` por ciclo e transforma o espaço 0 no espaço 1 |

`forja:generator` e `forja:machine` exigem `forja:energy` no mesmo bloco. Todos
exigem `minecraft:block_entity` com `dynamic_properties: true`; gerador e máquina
também precisam de `container`. Um ciclo é um disparo do `minecraft:tick` do
bloco. O padrão é 20 ticks (1 segundo).

Exemplo de gerador:

```json
"minecraft:tick": { "interval_range": [20, 20], "looping": true },
"minecraft:block_entity": { "container": { "slot_count": 1 }, "dynamic_properties": true },
"forja:energy": { "capacity": 1000 },
"forja:generator": { "rate": 10, "fuels": { "minecraft:coal": 80 } }
```

### Regras da energia

- A energia é um número inteiro entre 0 e `capacity`, guardado no próprio bloco.
- A cada ciclo, o gerador entrega o que tem aos vizinhos de face com
  `forja:energy` que não sejam geradores, um de cada vez, até acabar ou encher.
- Transferir nunca cria nem perde energia.
- O gerador só queima combustível novo se houver espaço para energia.
- Sem energia suficiente, a máquina pausa e mantém o progresso.
- A máquina só trabalha se o resultado couber no espaço 1.
- Se o item do espaço 0 mudar, o progresso volta a zero.
- Quebrar o bloco derruba os itens. A energia guardada se perde.
- Tocar no bloco mostra a energia, por exemplo `320/1000`.

### Avisos entre mods

- `forja:mod`: o mod se apresenta com `{ id, name, version }`. É opcional e o
  único motivo para um mod simples ter script. `/forja:mods` lista quem se apresentou.
- `forja:processed`: o Core avisa quando uma máquina termina, com
  `{ block, dimension, location, output }`. Qualquer mod pode reagir.

A falta do Core ou uma versão errada é declarada na dependência do `manifest.json`,
recurso que o jogo já tem.

### Erros

- **Parâmetro inválido** (por exemplo, `capacity` negativa): o Core registra o nome do
  bloco e o problema no log e ignora aquele bloco. O resto continua funcionando.
- **Aviso malformado de outro mod:** é ignorado e registrado no log.

## Entregas

```
forja/
  core/                 add-on Core
  exemplos/gerador/     comportamento + texturas, só JSON e a apresentação
  exemplos/fornalha/    idem
  empacotar.sh          gera os arquivos .mcaddon
  testar.sh             testa no servidor oficial
  README.md             como instalar e como criar um mod
```

O gerador também é o modelo: para criar um mod, copia-se a pasta dele. As
texturas são próprias, sem arquivos do jogo.

## Como será testado

1. **Automático:** `testar.sh` roda os três add-ons no servidor oficial do Bedrock e
   confere cada regra acima, incluindo reiniciar o mundo. O servidor não entra no
   repositório; o script recebe a pasta dele.
2. **No celular:** o dono instala os `.mcaddon` e segue os quatro passos de "O que
   precisa dar certo".

### Já confirmado no servidor 1.26.71.1, sem ativar experimentos

- Um pack usa o componente registrado por outro, com parâmetros.
- O Core guarda energia no bloco de outro mod, e ela sobrevive a reiniciar.
- O Core lê os parâmetros do bloco vizinho.
- Blocos de mod têm inventário, e os itens caem ao quebrar.
- Mensagens entre packs chegam, testadas até 20.000 caracteres.
- O comando `/forja:mods` pode ser registrado e executado.

### Só o celular pode confirmar

- O inventário abre ao tocar no bloco, e a energia aparece junto.
- As texturas e o desempenho.
- O jogo está na versão 1.26.60 ou mais nova, usada nos testes dos blocos.

Se o toque não puder abrir o inventário e mostrar a energia ao mesmo tempo, a
energia passa a aparecer ao tocar agachado.

## Etapa nativa

Começa quando houver um recurso concreto que a API não permita. Ela terá design
próprio e vai precisar de:

- o LeviLauncher no celular;
- o `libminecraftpe.so` da cópia do jogo do dono, para o REA analisar;
- um teste de conversa entre o add-on e o mod nativo.

Código ou arquivos do jogo nunca entram no repositório.

## Decisões minhas, para você conferir

- Nomes técnicos em inglês (`forja:energy`), textos e guia em português.
- A energia se perde ao quebrar o bloco.
- Gerador só alimenta vizinho encostado.
- Sem modelo separado: o gerador faz esse papel.
