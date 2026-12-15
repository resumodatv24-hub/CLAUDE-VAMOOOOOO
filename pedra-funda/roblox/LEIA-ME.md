# Rádio Pedra Funda FM 87,9 — versão Roblox (cenário 3D)

O jogador nasce no estúdio vazio da rádio, às 3h da madrugada. Na mesa estão o **computador** (abre o site da rádio, com os 5 capítulos) e o **rádio receptor** (abre o sintonizador). Pela porta se chega ao **mirante**, de onde se vê a represa e a **torre da igreja submersa**, com uma luz que acende e apaga. A neblina fecha e as cores somem a cada capítulo. A partir do capítulo 4, o **carro do Lúcio** aparece no mirante, com o rádio ligado. No final, amanhece.

## Abrir no Roblox Studio
1. Baixe `PedraFunda.rbxlx`.
2. No Roblox Studio: **File → Open from File…** e escolha o arquivo.
3. Aperte **Play** para testar. A represa e o morro (Terrain) são criados quando o jogo começa, então no modo de edição o estúdio aparece "flutuando": é normal.

## Salvar o progresso (DataStore)
O progresso de cada jogador fica salvo na conta do Roblox. Para funcionar:
1. Publique o lugar: **File → Publish to Roblox**.
2. Em **Game Settings → Security**, ligue **Enable Studio Access to API Services** (para testar no Studio).

Sem isso o jogo funciona normalmente, mas o progresso se perde ao sair.

## Jogar no celular
1. Publique o lugar e, em **Game Settings → Permissions**, deixe o jogo público (ou só para você e amigos).
2. Em **Game Settings → Basic Info → Devices**, deixe **Phone** e **Tablet** marcados.
3. Abra o app do Roblox no celular e entre no jogo (ele aparece em **Criações** no seu perfil).

A tela do computador foi feita para caber no celular: botões grandes, sem precisar de teclado físico. Enquanto o computador está aberto, o personagem fica parado e os controles de toque somem.

## Sons (opcional, recomendado)
Os sons de chiado, sino, murmúrio e vinheta ficam em **Workspace → Sons**, com o campo **SoundId vazio**, porque áudio no Roblox precisa ser enviado ou escolhido na Creator Store. Para preencher:
1. No Studio, abra **Toolbox → Audio** (ou a Creator Store) e procure: *radio static*, *church bell*, *whisper*, *radio jingle*.
2. Copie o ID do áudio e cole no **SoundId** do Sound correspondente (`rbxassetid://123456…`).
   - `Chiado` e `Murmurio` tocam em loop; `Sino` também toca sozinho, de tempos em tempos, quando a luz da torre acende.

Sem os IDs o jogo roda em silêncio, só com os bipes e cliques que já vêm com o Roblox.

## Onde fica cada coisa
| Lugar no Studio | O que é |
|---|---|
| Workspace → Estudio | o estúdio (computador, receptor, quadro de avisos, luminária, placa NO AR, relógio) |
| Workspace → Externo | mirante, antena, torre submersa, carro do Lúcio |
| Workspace → Sons | os sons (veja acima) |
| ReplicatedStorage → PedraFunda | `UI` (todo o site e o diário), `Publico` (textos públicos), `Jogo` (RemoteFunction) |
| ServerStorage → PedraFunda | `Conteudo` (respostas, dicas e páginas trancadas) e `Regras` |
| ServerScriptService | `Servidor` (salvamento e conferência das respostas) e `Ambiente` (represa, luzes, sino) |
| StarterPlayerScripts → Cliente | liga o site aos objetos 3D, neblina e efeitos |

As respostas e o conteúdo das páginas trancadas ficam só no servidor (ServerStorage): um jogador não consegue ler antes da hora, e o servidor não deixa pular capítulos.

## Diferenças em relação à versão de navegador
- **Texto invisível:** em vez de selecionar, **toque e segure** a linha em branco no quadro “Sobre a Rádio”.
- **Código-fonte:** botão **[ ver código-fonte ]** no rodapé do site (ou o botão `</>` na barra de cima).
- **Fotos:** desenhadas dentro do Roblox; o brilho tem botões **− / + / máx.**
- **Final:** em vez de digitar o nome, o jogador toca em **Dizer meu nome** e o jogo usa o nome de exibição dele no Roblox.
- **Mural:** só leitura. Não existe campo para recados, então ninguém consegue publicar texto para outros jogadores.
- **Senhas:** as caixas de senha mostram o que se digita (o Roblox não tem campo de senha com asteriscos).

## Para desenvolvedores
Os scripts ficam em `src/`. Para gerar o `.rbxlx` de novo e testar (precisa do [Lune](https://github.com/lune-org/lune) 0.8):
```
lune run build.luau          # gera PedraFunda.rbxlx
lune run testes/jogar.luau   # joga do começo ao fim com um Roblox simulado
```
