# Better Life — mod para Super Mario 64 Coop DX

Mod de qualidade de vida para o **sm64coopdx**. Tudo fica em `better-life/main.lua`.

## O que ele muda

| # | Melhoria | Como funciona |
|---|----------|---------------|
| 1 | Introdução da Peach com botão para pular | A intro toca como no original (só num save novo), com a carta da Peach. Durante ela aparece "Z: pular introdução"; apertando **Z** o jardim do castelo é recarregado já com você parado na frente do cano. |
| 2 | Sem o Lakitu na porta do castelo | O Lakitu que espera na ponte do castelo depois da intro é apagado assim que nasce. |
| 3 | Diálogos normais | Todas as caixas de texto do jogo aparecem como no original (placas, NPCs, Bowser...). A pergunta "salvar?" depois de uma estrela só aparece onde o jogo original perguntava, como na estrela de 100 moedas. |
| 4 | Animação do canhão mais rápida | O canhão sobe, gira e inclina **3x** mais rápido, e a câmera que gira em volta dele também. |
| 5 | Voo do canhão mais rápido, mesmo destino | O personagem roda **2** passos da física original por quadro, então a trajetória é idêntica, só que mais rápida. Perto de parede, chão ou objetos o voo volta à velocidade normal por um instante, para moedas, paredes quebráveis etc. funcionarem como no jogo original. |
| 6 | Continua na fase depois de pegar a estrela | Usa a opção "ficar na fase" do coop. Se o host já escolheu "Non-Stop", isso é respeitado. Nas fases do Bowser a chave continua levando de volta ao castelo. |
| 7 | Estrela da porta de estrela mais rápida | A estrela que sobe, gira e entra na porta anda **2x** mais rápido, e o personagem invoca/devolve a estrela 2x mais rápido. |
| 8 | A fase muda depois da estrela da missão | No original, pegar a estrela da missão te tira da fase e a missão seguinte muda a fase (a torre do Whomp aparece, o King Bob-omb some, o navio de Jolly Roger sobe...). Aqui, depois da dança da estrela, a fase é recarregada na missão seguinte e você volta para o mesmo lugar. Só a estrela da missão em que você está faz isso. Se você estiver numa área sem entrada própria (ex.: dentro do navio), a troca acontece quando você voltar para a área principal. Você **não perde** o que juntou: o número de moedas continua o mesmo, e as moedas vermelhas que você já pegou não voltam (a estrela vermelha continua contando de onde parou). As moedas amarelas e os inimigos voltam, como numa fase nova. |
| 9 | Pinguim da corrida sem trapaça | Na corrida de Cool, Cool Mountain, o pinguim acelerava até mais que o dobro quando você passava na frente dele, e de longe parecia que ele teleportava. Agora ele desce sempre no ritmo normal do caminho. |
| 10 | Nado 50% mais rápido, com curvas fáceis | Nadando (braçada ou pernada, também segurando algo) o personagem anda **1,5x** mais por quadro. Virar responde na hora: além do giro do jogo, que demora quase um segundo para chegar no máximo, o analógico já vira um pouco desde o primeiro quadro. Com o boné de metal nada muda. |
| 11 | Entrar na água sem perder a velocidade | O jogo dividia a velocidade por 4 (e a queda por 2) ao cair na água. Agora você entra com a mesma velocidade que tinha: correndo, caindo, voando, de mergulho... Essa velocidade continua enquanto você nada e cai devagar (0,2 por quadro), até chegar na velocidade normal do nado. Parado na água ela cai mais rápido. |
| 12 | Voo sem subir sozinho | No voo, acima de uma certa velocidade o jogo levantava o bico do personagem sozinho, e ele ia subindo aos poucos. Agora o bico só sobe quando você manda. Devagar, ele ainda abaixa o bico como no jogo (para não ficar parado no ar). |

As velocidades podem ser mudadas no começo do `main.lua` e na parte do nado:

```lua
local CANNON_ANIM_SPEED = 3
local CANNON_FLIGHT_SPEED = 2
local STAR_DOOR_SPEED = 2
local SWIM_SPEED = 1.5   -- nado
local SWIM_TURN = 6      -- giro extra do nado
```

## Como instalar

1. Baixe `better-life.zip` (ou a pasta `better-life`), extraia e copie a pasta `better-life` para a pasta de mods do coop:
   - **Windows:** `%appdata%\sm64coopdx\mods\`
   - **Linux:** `~/.local/share/sm64coopdx/mods/`
   - **macOS:** `~/Library/Application Support/sm64coopdx/mods/`
2. Abra o jogo, vá em **Host → Mods** e ative **Better Life**.
3. Quem entrar na sua partida baixa o mod automaticamente.

## Observações

- Ao pegar uma estrela que antes tirava você da fase, o jogo salva sozinho (o coop já fazia isso).
- Na troca de missão, só as moedas vermelhas que **você** pegou ficam guardadas. Em partida com outras pessoas, as que elas pegaram voltam para você.
- Se você tinha 100 moedas ou mais e a estrela de 100 moedas tinha aparecido mas não foi pega, ela some na troca de missão e não volta nessa visita.

---

# AI Hunter (Solo) — sem precisar de outra pessoa

Versão do mod **AI hunter** do Blocky que funciona sozinho. Fica em `ai-hunter-solo/main.lua` (ou `ai-hunter-solo.zip`).

**Como funciona:** no original, a "IA" controlava o personagem de um segundo jogador conectado. Aqui o caçador usa um slot de jogador **vazio** (o último dos 16), com a mesma física do personagem e a mesma lógica de perseguição do original (pulos longos, mergulhos, chutes, "ground pound" quando chega perto).

- O caçador é preto e vermelho, para você reconhecer.
- Quando você entra numa fase ou área, ele chega uns 3 segundos depois, no mesmo ponto em que você entrou, e fica 2 segundos sem atacar.
- Se ficar a mais de 3000 unidades de distância, ou cair do mapa, ele reaparece em cima de você (como no original).
- Os golpes dele tiram vida como no PvP clássico do coop: "ground pound" 3, chute 2, mergulho 1. Seus socos, chutes, mergulhos e "ground pounds" empurram ele para longe.
- Comandos no chat: `/hunter off` desliga e `/hunter on` liga de novo.

**Como usar:** instale igual ao Better Life, crie a partida em **Host** e ative **AI Hunter (Solo)**. Não precisa de ninguém conectado. Não ative o mod original junto.

**Diferenças do original:**
- O original mudava o tipo do chão das pinturas e de rampas. Como agora o caçador está no mesmo jogo que você, isso quebraria as pinturas para você, então essas linhas foram removidas.
- O caçador só existe no seu jogo: se alguém entrar na partida, essa pessoa não vê ele.

## Every Copy Is Personalized (`PersonalizedCopy/`)

Mod de terror: o castelo vira uma sala com uma porta, a porta leva a uma fase nova parecida com Bob-omb Battlefield, e pegar a única estrela dispara a cena da entidade. Instalação, funcionamento e limites estão em [`PersonalizedCopy/README.md`](PersonalizedCopy/README.md).

## Story Cutscenes (`story-cutscenes/`)

Três cutscenes da história, que se repetem até o save ter uma estrela de Bob-omb Battlefield: o Lakitu se apresentando no início, o Bowser na entrada pela porta do castelo e a chegada do céu em Bob-omb Battlefield, com o Bob-omb rosa vindo falar. E, ao soltar o Chain Chomp, o Mario dá tchau junto com a cena original. O Rei Bob-omb ganhou uma cena de chegada, uma de derrota (explosão gigante, a estrela surgindo e o Mario encantado) e uma saída com o Mario brilhando e sumindo. A corrida com o Koopa the Quick ganhou uma linha de largada e a contagem 3, 2, 1, GO!. Instalação, funcionamento e limites estão em [`story-cutscenes/README.md`](story-cutscenes/README.md).

## [CS] Sonic (`char-select-sonic/`)

O mod **[CS] Extra Characters Plus v1.3.1** (ULTRA BROS TEAM) só com o Sonic. Os outros 15 personagens (e os movesets novos do Mario, Luigi, Toad, Wario e Waluigi) foram apagados, com os modelos, sons, animações e texturas deles. O Sonic ficou inteiro: golpes (spin dash, homing attack, insta-shield...), anéis, vozes, cores, ícones e grafite.

- Precisa do mod **Character Select** ligado junto, como o original.
- Não ligue junto com o Extra Characters Plus original: os dois criariam o mesmo Sonic.

## Brilliant Sparkles (`brilliant-sparkles/`)

"Brilho Brilhante": moedas e estrelas brilham perto do Mario, as amarelas e as estrelas em amarelo, as vermelhas em vermelho e as azuis em azul. Os brilhos do próprio jogo (sair de uma fase, pegar uma estrela) ficam amarelos. Instalação, funcionamento e limites estão em [`brilliant-sparkles/README.md`](brilliant-sparkles/README.md).

## Pulo Contínuo (`pulo-continuo/`)

Segure **A** (o A do controle do jogo) e o Mario fica pulando sozinho até você soltar. Cada vez que ele toca o chão com o A segurado, o mod conta como se você tivesse apertado de novo, então o pulo é o do próprio jogo: pulo, pulo duplo, pulo triplo. Com Z segurado junto, saem pulo para trás ou pulo longo seguidos, o que também ajuda no BLJ.

- **Onde não age:** no ar, na água, em postes, bordas e portas, com uma caixa de texto aberta, com o jogo pausado e nas cutscenes. Nesses casos o A funciona como sempre.
- **Multijogador:** só mexe no seu Mario.
- **Instalar:** coloque a pasta `pulo-continuo` (ou o `pulo-continuo.zip` descompactado) na pasta `mods` do sm64coopdx e ative em Mods.

## TAS Teste (`tas-teste/`)

Teste para ver se um TAS pronto sincroniza no sm64coopdx. O mod toca no seu Mario os **2 primeiros minutos do TAS de 120 estrelas** do TASVideos (versão americana; autores: MKDasher, Nahoc, SonicPacker, Bauru, Eru, Goronem, Jesus, Kyman, Mokkori, Moltov, nothing693, Pasta, SilentSlayers, Snark, Tot). São os quadros 1637 a 5236 do `.m64`, que começam logo depois do texto da introdução.

- **Como usar:** desligue os outros mods (o Better Life tira o Lakitu e muda a introdução) e comece um **save novo**. Durante a introdução, digite `/tas`. O TAS começa sozinho no primeiro quadro em que o Mario pode andar no pátio.
- **`/tas parar`** devolve o controle. **`/tas <número>`** começa de outro quadro do `.m64`, para tentar acertar o sincronismo (por exemplo, `/tas 1640`).
- **Limites:** o mod só consegue mexer no controle do Mario, não nos menus. Na tela de escolher missão, ele espera, e você escolhe com o seu controle. Também espere que o Mario saia do caminho logo: o TAS foi feito no N64, e a câmera, o começo e partes do jogo são diferentes no coopdx.

## BLJ Fácil (`blj-facil/`)

Deixa o BLJ (pulo longo de costas) fácil de fazer. No jogo, o A tem que ser apertado **no quadro exato** em que o Mario toca o chão depois do pulo longo de costas, e com Z segurado. Com o mod:

- um A apertado **até 6 quadros antes** de tocar o chão já vale, e segurar A também vale;
- o **Z é segurado para você** nesse quadro.

- **Começo fácil:** no jogo, correndo, o A é conferido antes do Z. Por isso Z e A juntos dão um pulo normal (fácil de acontecer num celular). Com o mod, correndo com Z segurado (ou apertado junto) e A, sai sempre o pulo longo.
- **Desligue o Pulo Contínuo** enquanto faz BLJ: segurando A no chão, ele dá pulos normais.

**Como fazer:** dê um pulo longo, puxe o direcional para trás no ar (a velocidade fica negativa, de costas) e vá apertando A, ou segure A. A velocidade cresce do jeito do jogo, 1,5 vez a cada pulo longo, então ainda funciona melhor em escadas e rampas, como no BLJ normal. Pulo longo para frente e as outras aterrissagens ficam como no jogo, e o mod só mexe no seu Mario.

## Estrela Veloz (`estrela-veloz/`)

Cada estrela do save deixa o personagem **10% mais rápido** andando, correndo, no ar e nadando, e **sem limite**:

| Estrelas | Velocidade |
|---|---|
| 10 | x2 |
| 70 | x8 |
| 120 | x13 |

Quando a contagem muda (pegou estrela), o chat mostra a velocidade nova. A altura dos pulos não muda, e nas cutscenes (dança da estrela, finais) fica tudo normal. Só mexe no seu Mario.

- **Cuidado:** muito rápido, o jogo pode deixar o Mario atravessar paredes finas ou cair de beiradas. Isso é a colisão do próprio jogo.

## Bloppers Studio (`bloppers-studio/`)

Estúdio para gravar bloopers: `/menu` abre um painel com três cubos de chroma key (verde, azul, rosa), HUD e sombra que somem, 21 olhos, 2 bocas e as 209 animações do jogo (uma vez, repetindo ou parada no último quadro). Instalação, controles e limitações estão em `bloppers-studio/README.md`.

## Simulador (`simulador/`)

Ferramenta para testar os mods **sem o jogo**, com a API real do sm64coopdx v1.5.1 tirada do código-fonte do jogo. Ela confere cada chamada, cada campo e cada objeto apagado, e mostra no terminal os erros que o jogo só mostraria no console. Como usar está em [`simulador/README.md`](simulador/README.md).
