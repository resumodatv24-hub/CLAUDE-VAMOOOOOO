# Rádio Pedra Funda FM 87,9 — Guia de solução (contém spoilers)

## A história em uma linha
Em 14/08/1987 as comportas da represa fecharam às **3h17**, três horas antes do aviso, e cobriram a velha Pedra Funda com treze pessoas ainda lá. Celeste Arruda, da rádio da paróquia, leu os nomes delas no ar até o fim. O sinal volta toda noite às 3h17 em **98,7**. Em 2006 o locutor Lúcio Marçal gravou a voz, montou a lista e sumiu no mirante da represa. Agora a voz lê **catorze** nomes.

## Caminho completo

| Capítulo | Onde | O que fazer | Resposta |
|---|---|---|---|
| 1 · Sintonia | Página inicial | Selecione (pressione e segure) o espaço em branco entre os parágrafos de **Sobre a Rádio**: *“ela ainda fala às 3:17. o lúcio deixou um bilhete no código desta página.”* Toque em **[ ver código-fonte ]** no rodapé: o comentário diz usuário `lucio` e senha = nome do programa dele, junto e minúsculo. A tabela de Programação mostra *Madrugada Funda*. | Área do Locutor: usuário **lucio**, senha **madrugadafunda** |
| 2 · O Painel | Painel do Locutor | Abra `gravacao_0317_noite12.wav`. A transcrição sai **ao contrário**; lida do fim pro começo: *“aqui é a rádio da paróquia de pedra funda… meu nome é celeste. alguém está ouvindo?”* As `notas_lucio.txt` dizem que a senha da moderação é o nome dela e que o link está no **ponto final** das regras do Mural. | Mural → toque no **ponto final** de “...apagados pela moderação**.**” → senha **celeste** |
| 3 · Recados Apagados | Moderação do Mural | O recado apagado das 3h17 está em binário: `01110011 01101001 01101110 01101111` = **s i n o** (ASCII). A nota do Tião confirma: “a coisa que ainda toca lá embaixo”. | Galeria → álbum “Pedra Funda Velha — 1987” → senha **sino** |
| 4 · Pedra Funda Velha | Álbum 1987 (FotoVisor) | Foto 2 (Celeste) → **Ver o verso**: “pra enxergar no escuro, dá três passos pra trás” = cifra de César, voltar 3 letras. Foto 3 (igreja) → **Brilho** no máximo (6 ou mais): aparece `VLQWRQLCH QRYHQWD H RLWR SRQWR VHWH` → **SINTONIZE NOVENTA E OITO PONTO SETE**. | Ouça ao Vivo → sintonize **98,7** (digite ou use o dial) → **Ouvir o sinal** |
| 5 · 98,7 | Transmissão | Toque em **Ouvir**. A voz lê 13 nomes. As iniciais em ordem: **F**rancisco, **A**na, **L**aurinda, **T**obias, **A**lzira, **O**svaldo, **L**uzia, **O**rlando, **C**eleste, **U**birajara, **T**eresa, **O**límpio, **R**osa = **FALTA O LOCUTOR**. | “Quem falta na lista?” → **Lúcio Marçal** (ou só “lucio”); depois digite **o seu nome** |
| Final | O que aconteceu | Documento com a revelação e a lista dos catorze, com o seu nome como quem escreveu. A página inicial, o mural e o letreiro mudam para sempre (até apagar o progresso). | — |

As senhas aceitam maiúsculas, acentos e espaços: “Madrugada Funda”, “CELESTE”, “Lúcio Marçal” funcionam.

## Pistas (12) que o diário registra
- **Cap. 1:** texto invisível · bilhete no código-fonte · relatos no Mural (anotado ao visitar o Mural)
- **Cap. 2:** recado do Tião · transcrição invertida · notas do Lúcio
- **Cap. 3:** binário · última mensagem do Lúcio · nota do Tião sobre o álbum
- **Cap. 4:** verso da foto da Celeste · frase escondida na foto da igreja
- **Cap. 5:** a lista de nomes

## Detalhes que mudam com o progresso (para você conferir)
- Hora da “captura” na barra do topo: 02:58 → 03:04 → 03:12 → 03:16 → 03:17 → “fim da captura”.
- Contador de visitas diminui: 004173 → 004172 → 003917 → 000317 → 000014.
- Cap. 2+: “Quem chegou primeiro nunca foi embora.” aparece no Sobre a Rádio; o título da aba vira “ela ainda fala” de vez em quando.
- Cap. 3+: o letreiro pede “não sintonize depois das 3”; o programa aparece como suspenso; recados estranhos às 03:17 surgem no Mural; a página 404 sussurra (selecione o espaço embaixo do texto).
- Cap. 4+: notícia do sumiço do Lúcio na página inicial; “Quem riscou o Lúcio?” na Galeria.
- Falhas na tela, textos que trocam por meio segundo (“Mural de Nomes”, “a voz que vem do fundo”) e bipes ficam mais frequentes a cada capítulo.
- Extras: a enquete mostra “Madrugada Funda — 13 votos (todos às 03:17)”; o formulário de Contato devolve a mensagem depois do cap. 3; entre 3h17 e 3h31 no horário real do aparelho, o “No ar agora” muda; em 87,9 o player diz que a rádio saiu do ar.

## Dicas e progresso
- O **diário** (botão no canto) tem uma dica por capítulo, que só abre quando o capítulo é alcançado e pede confirmação.
- O progresso fica salvo no navegador (localStorage). Para recomeçar: diário → **Apagar progresso** (tocar duas vezes).
- As páginas trancadas ficam **cifradas** dentro do arquivo com a resposta de cada capítulo: ler o código do arquivo não entrega o conteúdo antes da hora. Endereços trancados mostram um “404 Not Found” falso.

## Versão Roblox (`roblox/PedraFunda.rbxlx`)
Mesmo caminho e mesmas respostas, com estas diferenças:
- **Cap. 1:** use o **computador** da mesa. A frase invisível aparece ao **tocar e segurar** a linha em branco do “Sobre a Rádio”. O código-fonte abre no rodapé ou no botão `</>`.
- **Cap. 4:** na foto da igreja, toque em **máx.** no brilho. A frequência 98,7 pode ser sintonizada no computador (Ouça ao Vivo) ou no **rádio receptor** da mesa. O **carro do Lúcio** aparece no mirante e também abre o sintonizador.
- **Cap. 5:** depois de responder “Lúcio Marçal”, toque em **Dizer meu nome**: o jogo usa o nome de exibição do jogador.
- **No mundo 3D:** a neblina fecha a cada capítulo, o relógio da parede avança (02:58 → 03:17), a tela do computador passa a mostrar “ela ainda fala”, e no final amanhece e a luz da torre se apaga. O quadro de avisos e o mirante têm falas que mudam com o progresso.
