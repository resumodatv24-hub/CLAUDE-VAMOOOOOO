---
name: desenho-animado
description: Faz um short vertical de 60 s contando uma história em dois estilos, à escolha do usuário - 2D ("bonecos 2D chapados num mundo 3D colorido", como a Torre de Pisa) ou 3D (bonecos 3D de verdade, com volume, luz, sombra e a câmera girando em volta, como o Santos Dumont) - com mundo 3D pintado com contorno preto, céu saturado, fundo levemente desfocado, câmera deslizando, narração, sons e música feitos por código, renderizado com three.js dentro do Remotion. Manda o roteiro em .txt pro usuário gravar no ElevenLabs e encaixa a voz dele no vídeo, revisa tudo antes do render (objetos e braços atravessando paredes, acessórios tortos ou entrando em outros objetos, fundo preto, sombras, objetos faltando, boneco duro) e entrega um pacote ZIP com o vídeo, a skill e os textos pra postar nas redes. Exemplos prontos: a Torre de Pisa (templates/pisa, 2D), a ponte (templates/bridge, 2D), o Santos Dumont no aeroporto (templates/dumont3d, 3D) e a Cidade dos Sonhos (templates/cidade3d, 3D). Use quando pedirem "faz um desenho animado contando a história de…", "um short animado nesse estilo", "igual ao da Torre de Pisa", uma história de história/ciência com bonecos em 3D, ou "usa a skill de desenho animado".
---

# Desenho animado 2D/3D (three.js + Remotion)

## PRIMEIRA COISA: pergunte se é 2D ou 3D
Antes de qualquer outra coisa (instalação, roteiro, cena), pergunte ao usuário, numa pergunta só:

> Você quer o desenho em **2D** (bonecos chapados, tipo figurinha, num mundo 3D, como a Torre de Pisa) ou em **3D**
> (bonecos 3D de verdade, com volume, luz, sombra e a câmera girando em volta deles, como o Santos Dumont)?

- **2D** → siga o passo a passo abaixo partindo de `templates/pisa/` (ou `templates/bridge/`).
- **3D** → siga o mesmo passo a passo, mas parta de `templates/dumont3d/` e leia a seção **"Modo 3D"** no fim deste
  arquivo antes de mexer nos bonecos e na câmera.
- Se a pessoa já disse no pedido ("com bonecos em 3D", "em 2D"), não pergunte de novo: use o que ela pediu.

Exemplos prontos:
- **A Torre de Pisa** (`templates/pisa/`, composição `PisaShort`, 1080x1920, 30 fps): 12,6 s na voz do narrador, 6 cenas.
- **A ponte** (`templates/bridge/`, composição `BridgeShort`): 67 s, o primeiro exemplo do estilo.
- **O Santos Dumont em 3D** (`templates/dumont3d/`, composição `Dumont3D`): ~20 s, bonecos 3D, aeroporto de Guarulhos →
  Paris 1906 → de volta ao balcão. Fotos em `references/3d/`.
- **A Cidade dos Sonhos em 3D** (`templates/cidade3d/`, composição `CidadeSonhos`): 60 s (v3), ficção do usuário, três
  lugares num mundo só (praça, rua, quarto), bolhas de sonho com bonecos miniatura dentro, porta com vão de verdade,
  menina que fica transparente, espelho (a câmera é o espelho), despertador girando a noite inteira. É o exemplo de vídeo
  antigo refeito com as regras novas: gancho, "Comenta", capa e cenas novas encaixadas por mapa de tempo (`warp.ts`,
  `audio/cidade_som.py`). Já vem ligada na revisão.
- **Menor a cada risada em 3D** (`templates/encolhe3d/`, composição `MenorACadaRisada`): 60 s, o modelo do formato
  completo (voz do ElevenLabs cronometrando as cenas, 26 cenas, revisão, pacote). Boneco de 30 cm que encolhe e cresce
  aos pulinhos (`leoScale`), três lugares (cidade com escola, corredor + laboratório com teto, cano de ventilação),
  bolhas com bonecos de tamanhos diferentes (`Bubble`), sentar no chão (`floor`), risada sintetizada
  (`audio/encolhe_som.py`).
- **A Cidade Pronta** (`templates/cidadepronta/`, composições `CidadeInteira` e `CidadeLugares`): a cidade de todos os
  vídeos (veja a regra abaixo e `templates/cidadepronta/LEIA.md`). Prédios "assados" (`assar`: uma malha por material)
  pra cidade grande continuar leve; interiores com paredes de verdade (`comodo`, `parede` com vãos de porta e janela com
  vidro); carros dando a volta na praça (`carrosEm(t)`); sol e sombra em volta do foco (`luz(foco, raio)`).
- **O Elenco Pronto** (`templates/cidadepronta/elenco.ts` + `Elenco.tsx`, composições `ElencoFichas` e `ElencoGrupo`):
  os personagens secundários fixos (veja a regra abaixo). `chars.ts` da cidade pronta tem cabelos e chapéus a mais
  (`spiky`, `ponytail`, `bald`, `beanie`, `police`, `helmet`), barba (`beard`), jaleco (`coat`) e largura (`wide`).
- **O Gelo em 3D** (`templates/gelo3d/`, composição `OGelo`): 60 s, "toda vez que alguém espirra, o tempo para por
  10 segundos, menos pra quem espirrou". O exemplo do **tempo parado**: o relógio do mundo `tw(t)` não anda durante
  cada congelamento (`FREEZES`), então pombos, carros, bola e caminhão param no ar, e só quem espirrou (`sneezer(t)`)
  continua usando `t`. No acabamento, `FreezeEffect` tira a cor e esfria tudo menos quem espirrou, por uma máscara
  (mundo preto com `NOINK` desligado + o boneco branco numa cena separada, alvo a 1/3 do tamanho). O som
  (`audio/gelo_som.py`) tira o ambiente e a trilha durante o congelamento e põe espirro "ahh… TCHIM!", tic-tac travando,
  "shing" de gelo e vozes de criança dizendo "saúde". Nariz vermelho (`Look.nose`) e rostos "ahh", "sneeze", "angry".
- Estudo do estilo: `references/` (STYLE_BIBLE.md, reports/*.md, frames/, sheets/).

As referências são material de estudo.
- Nunca publique nem envie os vídeos de referência.
- Nunca copie roteiro, bonecos ou cenas deles. História, bonecos e voz são sempre do usuário.
- Nunca diga o nome do canal de referência na narração ou na descrição.

Regras padrão (o usuário pode mudar):
- **Todo vídeo tem 60 segundos** (1800 quadros a 30 fps). A fala termina por volta de 57 s; os últimos 3 s são a
  imagem final com a música fechando.
- **Todo vídeo começa com "Nessa cidade, …"** e a regra mágica da cidade numa frase só ("Nessa cidade, tudo que você
  sonha vira realidade."; "Nessa cidade, toda vez que alguém ri de você, você fica um centímetro menor."). A frase de
  abertura é a marca da série.
- **Todo vídeo usa a CIDADE PRONTA** (`templates/cidadepronta/`, pedido do usuário pra economizar créditos): a mesma
  cidade grande pra todas as histórias, já com praça e prefeitura, escola com sala de aula por dentro, rua das lojas,
  bairro com uma casa por dentro (sala, cozinha e quarto), parque com lago, campo de futebol, bombeiros, hospital, prédios
  altos, ruas com carros, semáforos e ônibus. **Não construa cidade nova nem lugar novo grande: só quando o usuário
  mandar.** Cada vídeo importa `Cidade` de `cidadepronta/cidade.ts`, põe os bonecos e os objetos da história (placa,
  bola, buquê...) e escolhe os lugares e as câmeras por `LUGARES` (coordenadas de cada lugar estão no começo do arquivo
  e em `cidadepronta/LEIA.md`). Pra trocar o clima de uma história (noite, chuva, neve), mude a luz e a cor do céu, não
  a cidade. Fotos da cidade (pra mostrar ao usuário e pra escolher os planos): `COMP=CidadeInteira` e
  `COMP=CidadeLugares` com `node scripts/bridge-stills.mjs`.
- **Os personagens secundários vêm do ELENCO PRONTO** (`templates/cidadepronta/elenco.ts`, pedido do usuário pra
  economizar créditos): 18 personagens fixos que moram na cidade pronta, sempre com a mesma cara em todos os vídeos.
  - Antagonistas: Kadu (valentão da escola), Lara (a metida), Dona Cida (vizinha fofoqueira), Prefeito Bento (mandão),
    Gaspar (comerciante espertalhão).
  - Gente da cidade: Professora Neide, Diretor Osvaldo, Guarda Zé, Bombeira Rita, Doutora Júlia, Seu Jorge (padeiro),
    Dona Rosa (florista).
  - Família do protagonista: Mãe (Clara), Pai (Beto), Vó Lurdes. Amigos: Pipo, Bia, Teco.
  - Use `new Char(pessoa("kadu").look)`, com `pessoa(id).rosto` e `.pose` como jeito padrão dele. Gente de fundo:
    `new Char(figurante(n))` (adulto) ou `figurante(n, true)` (criança), um número diferente pra cada pessoa.
  - **O protagonista é novo em cada história.** Personagem fixo novo, ou mudar a cara de um fixo: só quando o usuário
    mandar. O papel na história pode mudar (o Kadu pode virar amigo no fim), a aparência não.
  - Fotos do elenco: `COMP=ElencoFichas` (uma ficha por personagem) e `COMP=ElencoGrupo` (0 = elenco, 1 = figurantes).
- **A voz é do usuário, gravada no ElevenLabs.** Assim que o roteiro estiver pronto, mande o roteiro em .txt pra ele
  (passo 3) e siga o trabalho com a voz-guia; quando o mp3 chegar, encaixe com `voz/encaixa.py`.
- **Desfoque leve, fundo sempre legível** (o usuário reclamou do blur exagerado no começo do "Menor a cada risada"):
  - `cInf` (px a 1080): **0** no gancho (os primeiros ~12 s) e em todo plano aberto, de estabelecimento ou aéreo;
    **2-3** nos planos médios; **no máximo 5** nos closes. Nunca mais que isso.
  - `new LensBlur({ maxCoC: 8, nearScale: 0.6 })`: o limite segura qualquer exagero, inclusive o objeto da frente.
  - Teste na conferência: se não dá pra reconhecer o que tem no fundo (janela, porta, cartaz, outro boneco), está demais.
- **Revisão antes do render é obrigatória** (passo 9): nada de render de 40 minutos com boneco atravessando parede.
- **Ritmo 10 % mais calmo** (pedido do usuário depois do "O Meia-Noite", que ficou corrido):
  - roteiro de 60 s com **145 a 155 palavras** (antes eram 160-175);
  - voz-guia com `--vel 0.95` (antes 1,05); no ElevenLabs, velocidade 1,0 ou menos, **nunca acelerar a voz** pra caber:
    se passar de 57 s, corte palavras do roteiro;
  - câmera, caminhadas e gestos 10 % mais devagar: deslizes de câmera de 20-44 quadros (antes 18-40), passo da
    caminhada 10 % mais lento (`walkTo` com 10 % mais tempo pro mesmo caminho), `gest(t0, d)` com `d` 10 % maior, esperas
    com zoom 10 % mais lento.
- **Na voz do ElevenLabs, corte só 85 % de cada silêncio** (o `encaixa.py` já faz: `--corta 0.85`). Sobra 15 % de cada
  pausa gravada (nunca menos de 0,08 s): cortar 100 % deixa a fala grudada e o vídeo acelerado demais.
- **Acessórios obedecem à física** (chapéu, touca, óculos, relógio, colar, pulseira, bolsa, bengala, objeto na mão):
  - o que é **preso** segue a peça onde está (chapéu na cabeça, relógio no pulso, colar no pescoço) e **não balança
    sozinho nem fica torto**: nada de `hat.rotation` mexendo por conta própria; o chapéu só sai do lugar quando uma mão
    tira (e aí a mão segura ele);
  - o que é **pendurado** (pingente, chaveiro, alça) aponta pra baixo pela gravidade e só balança um pouco atrasado;
  - **nenhum acessório entra** em parede, teto, móvel, lâmpada, outro boneco ou no próprio corpo. Em lugar fechado, o
    teto fica pelo menos 0,6 m acima do boneco mais alto com chapéu, e a lâmpada pendurada longe de onde ele passa.
- **Fundo nunca preto.** Todo lugar tem fundo de verdade em todo quadro: céu, parede, rua, paisagem. O fundo vazio da
  cena sai preto, então lugar fechado tem as quatro paredes e o teto onde a câmera olha, e porta ou janela aberta mostra
  o lado de fora (rua, céu), nunca o vazio. Também nada de objeto quase preto grande tapando o fundo (porta, buraco,
  sombra pintada): use marrom, azul ou roxo escuros, nunca preto. Preto só de propósito (tela apagando na história).
- **Nada colidindo com parede:** nem o corpo, nem o braço ou a perna inteiros (mão do outro lado da parede também
  conta), nem acessório, nem a câmera (a câmera fica a mais de 30 cm de qualquer parede na frente dela).
- **Entrega em pacote ZIP** (passo 12): o vídeo, a capa, os textos pra postar nas redes, a legenda .srt, o roteiro e a
  skill.
- **O primeiro quadro é a capa no feed** (no feed ninguém vê a capa: o short já começa tocando). Ele abre sempre com um
  **rosto enchendo a tela** (~40 % da altura do quadro), **já reagindo** (susto, choque, riso), com o **título escrito em
  cima** nas primeiras ~1,5 s. Nunca abrir num plano aberto sem rosto. (O plano aberto da cidade vem logo depois.)
- **No fim, um pedido de comentário de uma palavra só** ("Comenta meia-noite."), falado na última linha da narração e
  escrito na imagem final. É fácil de responder e comentário é o sinal mais claro de que alguém reagiu. **Nunca "se
  inscreve" no meio do vídeo** (derruba a curva de retenção no segundo em que aparece).
- **Teste do vídeo substituível**, antes de começar: se esse vídeo pudesse sair no canal de outra pessoa sem ninguém
  notar, ele é substituível. Os bonecos são nossos, cada história é nova, e o roteiro é lido (pelo usuário e por você)
  antes de qualquer cena ser feita. O YouTube não derruba vídeo feito com IA; a regra de "conteúdo inautêntico" (julho de
  2025) mira vídeo feito em massa, quase igual um ao outro.
- **Legenda chamativa queimada no vídeo** (pedido do usuário): 1 a 3 palavras por vez, maiúsculas grossas brancas
  com contorno preto e sombra, a palavra falada em amarelo e um pouco maior, e um pulinho quando o grupo entra; um
  pouco abaixo do meio da tela (66 % da altura), longe dos botões e do título do Shorts. Ela entra depois do gancho
  (o rosto e o título dos primeiros 1,6 s ficam limpos) e some quando o "Comenta <palavra>" aparece escrito.
  Fora isso, nenhuma etiqueta ou texto dentro do desenho.
- Português do Brasil.
- Voz num tom só, firme e rápida.
- Piadas são fatos reais pesquisados (numa ficção do usuário, as piadas saem da própria história).
- Mixagem: música +3 dB, efeitos -6 dB, voz intocada.
- Final vertical 2K: 1440x2560 (`--scale 1.3333`).
- Salvar depois de cada etapa.

## Instalação (primeira vez)
1. Copie esta pasta para `~/.claude/skills/desenho-animado/`.
2. Crie o projeto: copie `templates/projeto/` para uma pasta nova, depois `templates/pisa/`, `templates/bridge/`,
   `templates/dumont3d/`, `templates/cidade3d/`, `templates/encolhe3d/`, `templates/gelo3d/` e `templates/cidadepronta/`
   para `src/videos/pisa/`, `src/videos/bridge/`, `src/videos/dumont3d/`, `src/videos/cidade3d/`, `src/videos/encolhe3d/`,
   `src/videos/gelo3d/` e `src/videos/cidadepronta/` dela, `templates/scripts/*` para `scripts/`, `templates/voz/*` para `voz/` e
   `templates/audio/*` para `audio/`, e rode `npm install`. (O 3D usa o contorno, a lente e a cor de
   `src/videos/pisa/`, então a pasta da Pisa precisa existir.)
3. Confira que o Node, o ffmpeg, o Python (numpy, scipy, soundfile, Pillow) e o Google Chrome estão instalados. Pra
   voz-guia: `pip install piper-tts` e o modelo `pt_BR-faber-medium` (ou qualquer TTS que dê o tempo de cada palavra).

## Passo a passo
**Dois agentes da fábrica** (em `.claude/agents/`, chamados com a ferramenta Agent):
- **`roteirista`**, antes de tudo: recebe a ideia do usuário do jeito que ele escreveu e devolve a história organizada
  (clara e enxuta pra 60 s), a narração de 145-155 palavras em `roteiros/<nome>-narracao.txt` e o
  `desenho/PLANO-<nome>.md` (tabela fala → cena, lugares da cidade pronta, elenco pronto, riscos de animação, título,
  capa, Comenta). Ele substitui os passos 1 e 2 numa ficção do usuário. Leia o plano antes de mandar o .txt pro usuário.
- **`revisor`**, no passo 9, antes de todo render final: roda a revisão automática, olha as fotos a cada 0,5 s, separa o
  que é defeito de verdade (colisão, objeto errado ou faltando, fundo preto, câmera em parede, rosto cortado, sem
  sombra, boneco parado) do que é de propósito e escreve `out/<pasta>/agente/relatorio.md` com o veredito e onde
  consertar no código. Ele não conserta: você conserta e chama ele de novo até o veredito ser `PODE RENDERIZAR`.

1. **Tema e fatos.** Uma história verdadeira e surpreendente, com causa e efeito físicos (precisa ser visual), e uma
   comparação do dia a dia que explique.
   - Escreva os fatos com a fonte no topo de `SCRIPT.md`. Confira cada data e número antes de escrever.
2. **Roteiro de 60 s: 145 a 155 palavras** (ritmo 10 % mais calmo; a voz do ElevenLabs fala ~3 palavras/s, e com
   15 % das pausas guardadas a fala termina em ~57 s). Fórmula das batidas, com o tempo de cada uma:
   - **Gancho (0-4 s):** sempre "Nessa cidade, …" + a regra (na ficção) ou o fato absurdo (na história real), numa frase ("A torre mais famosa da Itália só tá de pé porque uma guerra parou
     a obra."). Numa ficção: a regra do mundo ("Nessa cidade, tudo que você sonha vira realidade.").
   - **Cenário (4-10 s):** ano, lugar, orgulho; ou quem é o protagonista e o que ele quer.
   - **Ação (10-30 s):** a coisa vai subindo em quatro ou cinco batidas, cada uma um pouco maior.
   - **O estalo (30-36 s):** o momento em que dá errado.
   - **Linha dupla seca (36-40 s):** "Por sorte… / Por azar…".
   - **Explicação (40-50 s):** uma ideia física através de uma comparação do dia a dia, começando com "Sabe por quê?".
     Numa ficção: o momento em que o protagonista entende.
   - **Consequência e virada final (50-55 s)**, e a **última linha: "Comenta <uma palavra>."** (a palavra sai da
     história: "Comenta meia-noite.", "Comenta dez."), com 2-3 s de imagem final e a palavra escrita na tela.
   - Nunca descreva o que a pessoa já está vendo.
   - Escreva no `SCRIPT.md` uma tabela fala → cena, com o segundo em que cada frase começa.
   - Escreva junto o **título** (regras em "Postar do jeito certo"): ele vai escrito em cima do primeiro quadro.
3. **Roteiro pro ElevenLabs + voz-guia.**
   - Escreva `roteiros/<nome>-narracao.txt`: só as falas, uma frase por linha, linha em branco entre os blocos, números
     por extenso ("vinte e quatro"), sem marcação de cena, sem emoji, sem aspas. **Mande pro usuário na hora** (com
     SendUserFile) dizendo: cole no ElevenLabs, gere a voz e me mande o mp3; o vídeo segue enquanto isso.
   - Dicas que vão junto: deixar a pontuação como está (as pausas do ElevenLabs caem nos pontos e vírgulas e o encaixe
     usa isso); velocidade 1,0 no ElevenLabs (nunca acelerar); se a voz passar de 57 s, corte palavras do roteiro.
   - Voz-guia pra cronometrar as cenas: `python voz/voz_guia.py <modelo Piper> roteiros/<nome>-narracao.txt voz --dur 60`
     → `voz/voice_guia.wav` + `voz/words_guia.json`. As cenas (`T`, `SHOTS`) são cronometradas nessas palavras.
   - **Quando o mp3 chegar:** `python voz/encaixa.py narracao.mp3 roteiros/<nome>-narracao.txt voz/words_guia.json voz
     --dur 60 [--depois "Frase que abre a cena=21.98"]`. Ele corta 85 % de cada silêncio (sobra 15 % da pausa gravada,
     `--corta 0.85`; nunca corte 100 %), descobre sozinho que frase cada trecho
     fala e põe cada trecho no tempo da voz-guia; segura os picos (sem isso a mixagem fica baixa). Saída
     `voz/voice_el.wav` + `voz/words.json` (tempos novos, pro som). Confira a tabela que ele imprime: trecho com ⚠ ficou
     mais de 0,35 s fora do lugar; se for numa ação importante, mude o tempo da cena ou use `--depois`.
   - O render do vídeo não depende da voz (só a mixagem): se o mp3 ainda não chegou na hora do render, renderize e
     faça a mixagem quando ele chegar.
4. **Plano das cenas** em `story.ts`: copie `templates/pisa/` (ou `templates/bridge/`) para `src/videos/<nome>/`,
   registre a composição nova em `src/Root.tsx` e renomeie.
   - `TOTAL`: duração em quadros (60 s = 1800). Os tempos das palavras (`T_SINK`, `T_WAR`… na Pisa) ficam no topo.
   - `SHOTS`: id, quadros a/b, luz day/golden, modo da multidão.
   - `XFADE`: fusões nas trocas de lugar/tempo. `FLASH_AT`: um flash branco depois do gancho.
   - `CAMS`: chaves por cena `{f, dur?, cut?, s: f => {pos, look, fov, roll}}`.
   - `KICKS`: tremidas de impacto. `DOF`/`dofAt`: desfoque por batida. `FOREGROUND`: objetos em primeiro plano.
   - Toda reação visual cai 0-3 quadros antes da palavra dela.
5. **Mundo.** No 3D, o mundo é a CIDADE PRONTA (`templates/cidadepronta/`): não monte cidade nova sem o usuário mandar.
   O resto deste passo vale pro 2D (Pisa, ponte).
   - `lights.ts`: luzes e paleta do céu/rio/nuvens por luz.
   - `shade.ts`: sombreado em dois tons e `untone()`.
   - `build.ts`: cidade, casas e objetos (kit Kenney CC0 opcional, recolorido), tirando tudo que bloqueia uma câmera.
   - `paint.ts`: texturas pintadas em Canvas2D, com as emendas pintadas como tons escuros.
   - `world.ts`: céu em shader, névoa = cor do horizonte, rio, pose por quadro, sol fixo por cena e relativo à câmera.
     Na Pisa, a torre é feita andar por andar (`FLOOR_H`, `poseTower`): ela afunda, inclina e fica curva (`CURVE`).
6. **Bonecos.**
   - `toon.ts`: a API de desenho `Pen` em Canvas2D, tela 600x1000, sola em y = 975, cabeça de feijão, braços de palito,
     contorno ameixa de espessura variável, biblioteca de rostos.
   - `cast.ts`: cartões virados pra câmera, multidões, cartões de efeito, piscadas, caminhada. Todos na camada `NOINK`.
     Na Pisa: turistas, pedreiros com martelo (assustam na palavra "afundar") e soldados marchando.
   - `cardshade.ts`: os cartões recebem a luz da cena, sem emissão.
7. **Acabamento** (`Pisa.tsx`/`Bridge.tsx` + `ink.ts` + `lensblur.ts` + `grade.ts`).
   - Ordem: contorno → lente pré → lente principal → bloom → tone map NEUTRAL → cor (MSAA 4).
   - Todo parâmetro em pixel escala com a altura de saída / 1920.
   - Use o `EffectComposer` do próprio `postprocessing` montado à mão (veja "Consertos"), nunca o `<EffectComposer>` do
     `@react-three/postprocessing`.
8. **Som** (`templates/audio/`: timeline.py, sfx_gen.py, sfx.py, music.py, instruments.py, dsp.py, mix.py; exemplo
   completo com voz do ElevenLabs em `audio/cidade_som.py`).
   - Tabela de eventos → efeitos sintetizados + trilha original abaixando sob a voz.
   - Saída: mix.wav (48 kHz, duração exata), stems e cues.md.
   - Trave os tempos da imagem antes de fazer o som. Mudou o tempo depois, refaça o som.
9. **Revisão antes do render (obrigatória).** O render final leva ~40 min; a revisão leva 1 minuto. Duas partes:
   - **Automática:** `COMP=<Composição> node scripts/revisao.mjs out/<nome>/rev` passa por todos os quadros sem desenhar
     (precisa de `revisar()` ligado no componente, veja "Modo 3D") e escreve `out/<nome>/rev/revisao.md` com uma foto do
     pior quadro de cada problema:
     - **atravessando:** cabeça, corpo, cotovelo, joelho, mão ou pé dentro de objeto (porta, poste, árvore, parede, mesa)
       ou dentro de outro boneco; braço ou perna cruzando uma parede inteira ("braço direito atravessa parede");
     - **acessório-atravessando:** chapéu, óculos, relógio, colar ou objeto na mão dentro de parede, teto, móvel, lâmpada,
       outro boneco ou do próprio corpo;
     - **acessório-torto / acessório-solto:** acessório preso que girou mais de 6° ou escorregou mais de 3 cm de onde está
       (chapéu balançando sozinho, touca torta); pendurado que não aponta pra baixo. O chapéu e o que está nas mãos entram
       sozinhos; relógio, colar e outros: `atorDeChar("Ana", w.ana, { acessorios: [{ nome: "relógio", obj: relogio,
       preso: w.ana.armL.mid }] })`;
     - **fundo-preto:** pedaço da tela onde não tem nada desenhado (o vazio sai preto) ou objeto quase preto grande;
       o relatório diz em que parte da tela;
     - **câmera-raspando:** câmera a menos de 30 cm de uma parede na frente dela;
     - **flutuando / afundado:** pé no ar ou enterrado no chão;
     - **sem-sombra:** boneco em quadro fora da área da sombra do sol (ou com a sombra desligada);
     - **tapado:** rosto escondido atrás de um objeto; **cabeça-cortada:** corpo no quadro e cabeça fora;
     - **parado:** boneco em quadro sem mexer nada por mais de 1,2 s (estátua), ou braço reto de robô a cena inteira;
     - **câmera-dentro / câmera-colada / câmera-parada:** câmera dentro de objeto, a menos de 0,8 m de uma cabeça, ou
       sem andar por 4 quadros ou mais;
     - **faltando:** boneco que a cena devia mostrar e não aparece (passe `elenco: {cena: ["Caio", "menina"]}`); a tabela
       "quem aparece em cada cena" no fim do relatório serve pra conferir com o roteiro.
   - **Com os olhos:** fotos a cada 0,5 s (`node scripts/bridge-stills.mjs out/<nome>/v_ 0,15,30,... 0.3`, folhas com
     `python scripts/sheet.py`) e a lista:
     - nada atravessando nada (inclusive porta abrindo por dentro do boneco, cabelo dentro da parede);
     - sombra no chão embaixo de cada boneco e objeto; nada flutuando sem sombra; sombra que não corta no meio;
     - nenhum objeto faltando: o que a narração cita aparece (porta, relógio, livro); o que estava na mão continua na mão;
       continuidade entre cenas (roupa, porta aberta/fechada, lugar de cada um, luz);
     - boneco vivo: gestos com impulso, cotovelo e joelho dobrando, olhar pra quem fala, piscadas; ninguém parado como
       estátua;
     - rosto de quem fala visível e limpo (nenhuma mancha de sombra na cara); ninguém cortado na borda; câmera nunca
       dentro de parede;
     - acessórios no lugar: chapéu reto na cabeça, nada torto, nada entrando em teto, parede ou outro boneco;
     - fundo de verdade em todo quadro: nenhum pedaço preto (atrás de porta aberta, acima da parede, fora da janela);
     - desfoque leve: o fundo de cada foto dá pra reconhecer (janela, porta, cartaz); no gancho, nada desfocado.
   - Conserte, rode a revisão de novo e repita até só sobrar o que é de propósito (boneco deitado debaixo do cobertor,
     escondido atrás da coluna, dois bonecos dentro da mesma bolha). Anote em `SCRIPT.md` o que ficou de propósito.
   - Compare também lado a lado com os quadros de referência: `python scripts/sbs_sheet.py out.jpg --ours ... --ref ...`.
10. **Render final.** `bash scripts/render3.sh <Composição> out/<nome> 1800` (3 partes em paralelo, 1440x2560).
    - Junte o som: `ffmpeg -i out/<nome>/video.mp4 -i out/<nome>/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k
      -shortest -movflags +faststart <nome>.mp4` (o Remotion grava uma faixa de áudio muda).
    - Ou, já com a legenda (é o padrão): `python scripts/legenda.py out/<nome>/video.mp4 out/<nome>/mix.wav voz/words.json
      roteiros/<nome>-narracao.txt <nome>.mp4 --fim <segundo do Comenta>` junta o som e queima a legenda por cima do
      vídeo pronto (uns 3 minutos; não precisa renderizar de novo). Antes, confira umas fotos com `--teste 2,20,40`.
11. **Conferência do arquivo.** `python scripts/short_qa.py final.mp4 out/<nome>/qa shots.json` procura quadro preto,
    branco, congelado e pulo, além do volume e das folhas. Confira também as emendas das 3 partes.
12. **Capa feita** (não um quadro qualquer do vídeo): a capa da série, sempre com a mesma cara (veja "Postar do jeito
    certo"). Faça uma composição `<Nome>Capa` de 1 quadro (1080x1920) com o boneco em choque em close e as duas linhas
    de texto, e renderize com `npx remotion still src/index.ts <Nome>Capa out/<nome>/capa.png --scale 1.3333`.
13. **Pacote ZIP e entrega.**
    - Escreva `redes/<nome>.md` a partir de `templates/redes_modelo.md`: 3 títulos pro YouTube Shorts, descrição,
      hashtags e tags; legenda e hashtags do TikTok; legenda, hashtags e texto da capa do Instagram Reels; comentário
      fixado; o segundo da capa. Sem citar o canal de referência. Siga "Postar do jeito certo" pro YouTube.
    - `python scripts/pacote.py --nome <nome> --video <nome>.mp4 --redes redes/<nome>.md --roteiro
      roteiros/<nome>-narracao.txt --words voz/words.json --capa-img out/<nome>/capa.png --script SCRIPT.md --skill
      ~/.claude/skills/desenho-animado --saida entregas` → `entregas/<nome>/<nome>_pacote.zip` com o vídeo, a capa, a
      postagem, a legenda .srt, o roteiro e a skill (sem os quadros dos vídeos de referência). Resolva todo AVISO.
    - Mande o ZIP e o mp4 pro usuário (SendUserFile) e anote o que foi feito.
    - Vários vídeos de uma vez: `python scripts/pacote_serie.py --saida entregas --nome serie-nessa-cidade --calendario
      redes/CALENDARIO.md <nome1> <nome2> ...` junta os pacotes num ZIP só, um vídeo por pasta, a skill uma vez só e o
      calendário de postagem (dia, título, palavra do "Comenta" e vídeo relacionado de cada um).

**Refazer um vídeo antigo com as regras novas sem refazer as cenas** (roteiro mais calmo, gancho, "Comenta"): grave a
voz-guia do roteiro novo e gere um mapa de tempo real → tempo da coreografia antiga, `warp.ts` com `gf(quadro)`; o
componente desenha `world.update(gf(frame))` e o som passa cada tempo da coreografia pelo mapa.
- Roteiro só encurtado ou com pausas novas: `python scripts/warp_gen.py voz/words_guia.json voz/words_coreo.json
  voz/warp.json src/videos/<nome>/warp.ts --gancho 1.6=2.2 [--ancora "Se=53.99"]` (uma âncora por palavra igual; nada
  anda mais rápido que `--max` 1,35x; o começo de cada frase fica preso).
- Cenas novas no meio: ponha as cenas novas num trecho livre da coreografia (100 s em diante) e use
  `scripts/warp_cidade.py` (cada linha do roteiro vai pro seu trecho, o mapa pula entre eles; edite a tabela TRECHO).
  No som, o mapa inverso é por trecho (veja `GW()` em `audio/cidade_som.py`), não um `np.interp`.

## Postar do jeito certo (antes, na hora e depois de publicar)
Vale pra todo vídeo da série. Vai no `redes/<nome>.md` (seção YouTube) e no `LEIA-ME` do pacote como lista de conferir.

**Antes (dentro do vídeo)**: um vídeo que só a gente faria (teste do substituível), o primeiro quadro como capa (rosto
reagindo + título escrito) e o pedido de comentário de uma palavra no fim. Tudo isso está nas regras padrão lá em cima.

**Na hora (YouTube Studio, pelo computador)**:
- **Título:** as primeiras palavras são as que aparecem no feed, então carregam tudo. Comece com "E se", "Quem" ou a
  ideia direto; quando der, **uma** palavra em MAIÚSCULA ("E se o MEIA-NOITE te achasse?"); **até 50 caracteres**;
  **nenhuma hashtag no título**. É o mesmo título escrito no primeiro quadro.
- **Capa:** no feed ela não aparece, mas aparece na aba Shorts do canal, na busca e nos sugeridos, que é onde a pessoa
  decide ver o próximo. Todo short tem **capa feita**, com **a mesma cara em todos** (quem viu uma reconhece a próxima).
  A capa da série "Nessa cidade": **fundo laranja forte com raios, duas linhas de texto branco grosso com contorno
  preto em cima, o protagonista em choque em close grande embaixo** (e quem assusta, se tiver, aparecendo atrás). Sobe
  no Studio no campo **Miniatura** (1080x1920).
  **O texto da capa não repete o título:** no máximo 3 palavras, palavras diferentes do título e a mesma promessa
  (a capa diz o que o título não diz; um número ou nome ajuda). Ex.: título "E se o MEIA-NOITE te achasse?", capa
  "CONTOU / ATÉ 100?!". Confira com a skill `yt-package`: `python3 .claude/skills/yt-package/title.py --title "..."
  --thumb "..."` (nota 100 e nenhum "duplicate"; o aviso "no-number" do título pode ficar, é o formato "E se…" da série).
- **Descrição, hashtags e tags sempre** (pedido do usuário). Descrição: duas linhas com a regra da cidade e o gancho
  da história, sem contar o final; uma linha "Comenta <PALAVRA>."; a linha da série ("Toda história da série começa
  com "Nessa cidade...": uma cidade nova, uma regra nova."); por último três hashtags (`#shorts #animacao #<tema>`;
  o YouTube mostra as três em cima do título). Tags: 8 a 10 em português (animação, desenho animado, animação 3d,
  curta animado, nessa cidade, shorts e 3 ou 4 do tema). Hashtag nunca no título. Categoria: Filmes e animação.
- **Vídeo relacionado:** preencha sempre, apontando pra outro vídeo do canal (de preferência o anterior da série), pra
  quem gostou ter pra onde ir.
- **Uso de IA:** leia a pergunta com calma; ela fala de coisa **realista** (uma pessoa real dizendo o que não disse, um
  lugar real alterado, uma cena que parece de verdade, imagem ou som realista). Desenho animado de ficção, com bonecos
  que ninguém confunde com gente: **Não**. Se o vídeo tiver algo realista, marque **Sim**: é regra, e não muda alcance.
- **Programe, não publique na hora:** sempre no **mesmo horário** (ex.: **8h da manhã**). O YouTube tem tempo de
  processar em alta qualidade e o canal ganha um horário fixo.

**Depois (48 horas depois, no Studio)** — anote os números no `SCRIPT.md` do vídeo e use no próximo:
1. **Continuaram assistindo** (em vez de deslizar): meta **75 %**.
2. **Duração média** da visualização (perto de 60 s = as pessoas viram até o fim).
3. **A curva de retenção:** ache o **segundo exato em que ela cai** e o que tem nesse segundo (foi assim que se achou o
   "se inscreve" que derrubava os vídeos). Mude isso no próximo.
4. **Não apague short que travou:** quando um estoura, ele puxa os antigos.
5. Frequência importa menos que isso: postar mais não salva; o que salva é mudar o vídeo e olhar esses números a cada um.

## Consertos (o que deu errado no vídeo da Torre de Pisa e como resolver)
- **Vídeo todo em branco, só o céu.** Com React 19 + @react-three/fiber 9, o `<EffectComposer>` do
  `@react-three/postprocessing` 3.x não desenha nada. Diagnóstico: um cubo vermelho sem efeitos aparece, e a cidade
  aparece com `--props='{"nopost":true}'`. Conserto (já em `templates/pisa/Pisa.tsx` e `templates/bridge/Bridge.tsx`):
  montar o composer à mão com `new EffectComposer(gl, { multisampling: 4, frameBufferType: HalfFloatType })`,
  `RenderPass` + passes de contorno/lente/bloom/cor, e renderizar em `useFrame(..., 1)`. Também `alpha: false` no `gl`
  do ThreeCanvas.
- **Os bonecos sumiram.** Andar com a câmera em direção a um ponto distante faz ela passar dos bonecos da frente. Nas
  esperas, use zoom de lente (mexer no fov) em vez de andar com a câmera (`dolly()` em story.ts da Pisa) e deixe a câmera
  e a multidão mais para trás.
- **A torre não parecia torta.** A inclinação real (~4°) some no vídeo. Exagere de propósito, como desenho animado faz
  (4,8° no toco, 7° pronta).
- **Pé cortado embaixo.** Abaixe o ponto que a câmera olha (`look` y) até os pés entrarem no quadro.
- **Downloads bloqueados do kit Kenney.** O carregamento é opcional: sem ele, faça árvores simples em código.
- **Mac:** renderize com `TMPDIR=<pasta com espaço>`, o Chrome do sistema (`--browser-executable`) e `--gl=angle`.

## Valores do visual (todos em `templates/`)
Comece todo desenho novo de `templates/pisa/` ou `templates/bridge/`: o visual mora nestes valores e a história mora em
story.ts, no layout do build.ts/world.ts e nos papéis do cast.ts.
- **Luzes** (`lights.ts`, sol relativo à câmera e fixo por cena):
  - dia: az 75 / el 48, luz [1.58,1.5,1.33], sombra [.30,.29,.36], lift [.05,.06,.11] (tom frio SÓ na sombra), céu
    #3e7fd2 no alto → #b8d0ec no horizonte, névoa = horizonte, 25→300 m, uSat 1.08, ~15 % de névoa azul depois de 60 m.
  - golden: az 6 / el 7 (sol baixo de contraluz), luz pra #FFB36B ×1.5, sombra azul-violeta (fachada ≈ #444380), céu
    #ffc47c → #8a6f8a, névoa pêssego só depois de 50 m, disco do sol #ffcf9e + bloom.
- **Cores dos materiais** (`paint.ts`/`build.ts`): casas tijolo/creme/ocre/terracota apagados com rodapé, cornija,
  peitoris, chaminé; alturas 7 / 8,4 / 9,8 m; pedra cinza/bege quente (saturação −35 %); madeira ocre com emendas quase
  pretas; ferro escuro e dessaturado. Nunca amarelo-limão, nunca rosto lilás.
- **Contorno** (`ink.ts`): #030303, 5,1 px perto (6 m) → 3,3 px longe (90 m) em 1080x1920, dobras ×0,8 a partir de 35°,
  saltos de profundidade a partir de 1 %; os bonecos ficam na camada `NOINK` (têm o próprio contorno ameixa).
- **Lente** (`lensblur.ts` + `dofAt`/`lensAt`): desfoque LEVE. cInf em px a 1080: closes no máximo 5, planos médios
  2-3, gancho (primeiros ~12 s) e planos abertos/aéreos 0; `maxCoC: 8`, `nearScale: 0.6`. Foco nos olhos da fileira
  da frente. (Os valores antigos, closes 12-16, deixavam o fundo virar borrão: não volte pra eles.)
- **Acabamento:** bloom (thr 1.0, int .5, 6 níveis, raio .6) → tone map NEUTRAL → cor; MSAA 4. Granulação desligada.
- **Bonecos:** cabeça h/w .94, contorno ameixa #241726, olhos .26 W de distância, sem blush, 14 expressões; adultos com
  3,5 cabeças de altura; balanço da caminhada 5 %, inclinação 1-7°, passo de 0,8 m; piscadas a cada 0,5-2,3 s; sombra de
  contato ~.5 sob os pés.
- **Câmera:** corta nos saltos grandes, desliza 20-44 quadros (smootherstep; ritmo 10 % mais calmo), toda espera avança devagar (nenhuma parada
  ≥ 4 quadros), tremida que troca de lado a cada quadro e some em 7 quadros nos impactos, rolagens de 4-4,6°.

## Metas medidas na referência (detalhes em references/reports/)
- **Contorno:** ~3 px a 1080 de largura, quase preto #0b0a0c, quase constante com a distância. Só silhuetas, saltos de
  profundidade e dobras. Bonecos nunca recebem o contorno do mundo; o deles é ameixa #201628-#2f1d28.
- **Cor:** luminância mediana de dia ~.57, sem pretos esmagados (p5 ~.23), croma C* p90 ~55, céu #5e93d9.
  Golden: horizonte pêssego #ffd08a, sombras azul-violeta (nunca marrom), sol de contraluz.
- **Profundidade:** desfoque leve em ~1/3 do tempo (closes e planos médios, fundo ainda legível), névoa = cor do horizonte,
  bloom só em emissivos.
- **Câmera:** cortes secos só nos saltos grandes; toda espera avança 0,15-0,35 %/quadro; sem câmera na mão.
- **Bonecos:** ~3,5 cabeças de altura, pernas 1,4 cabeça, braços finos, cabeça de feijão, rostos com brilho ~.93.

## Igualar o visual a uma referência (como chegar no "parece igual")
1. **Meça a referência primeiro.** Um relatório por tema (movimento, profundidade, textura, bonecos, luz, contorno, cor),
   com números e não adjetivos, em `references/reports/<tema>.md`.
2. **Uma cópia por dono.** Cada agente cuida dos próprios arquivos numa cópia do projeto (câmera: story.ts; mundo:
   world.ts/lights.ts/shade.ts/grade.ts; materiais: paint.ts/build.ts; bonecos: toon.ts/cast.ts/cardshade.ts; acabamento:
   ink.ts/Pisa.tsx/lensblur.ts). Quando usar vários agentes, divida os arquivos, não só as tarefas.
3. **Junte** com `python scripts/bridge_merge.py`, rode `npx tsc --noEmit` e sincronize todas as cópias.
4. **Confira** com um agente novo: folhas lado a lado, nota de 0 a 10 por área e uma lista numerada de correções.

## Armadilhas
- Materiais do kit Kenney vêm verde-azulados: recolora pelo nome do material.
- Câmera dentro de casa: o filtro de linha de visão remove o que bloqueia a câmera.
- Contorno na mesma passada do desfoque é apagado: o contorno é uma passada própria, antes do desfoque.
- Parâmetros em pixel escalam com a resolução (fotos a 0,5, final a 1,333).
- **Disco:** cada render copia `public/` para a pasta temporária e não apaga. Use `TMPDIR`/`REMOTION_TMP` numa pasta com
  espaço e apague as pastas `remotion-webpack-bundle-*` antigas quando nada estiver renderizando.
- O Remotion grava áudio mudo: junte com `-map 0:v:0 -map 1:a:0`.
- Arquivos `.ts` de rascunho dentro de `out/` quebram o `tsc`: use `.txt`.
- Granulação deixa o arquivo 4x maior e vira borrão no YouTube. Deixe desligada.
- Balanço desenhado com uma corda só parece enforcamento: sempre duas cordas.
- Objeto a menos de ~2 m da lente vira mancha gigante cortada na borda.
- Placa pintada com sol de lado fica cinza e ilegível: use material sem luz na face da placa.
- Espera parada lê como congelada: toda espera precisa de um zoom lento.

## Modo 3D (bonecos 3D de verdade)
Parta de `templates/dumont3d/` (composição `Dumont3D`). O mundo, a luz, o contorno, a lente e a cor são os mesmos do 2D
(ele importa `../pisa/ink`, `../pisa/lensblur` e `../pisa/grade`); o que muda são os bonecos e a câmera.

**Arquivos**
- `chars.ts`: os bonecos 3D.
  - `new Char(look)`: `shirt`, `skin`, `hat` (`panama`, `top`, `bowler`, `cap`, `bun`, `curly`, `hair`, `none`), `hatCol`,
    `hair`, `mustache`, `collar`, `tie`, `skirt`, `scale`.
  - Corpo de feijão inteiro na cor da roupa (sem pescoço), cabeça cor de pele com cabelo, braços e pernas de dois pedaços
    com **cotovelo e joelho que dobram**, mãozinha e sapato redondos. Rosto desenhado em canvas na frente da cabeça
    (camada `NOINK`): `smile`, `grin`, `laugh`, `shock`, `proud`, `neutral`, `cheer`, `talk` (boca mexendo com `mouth`).
  - `pose({...})` todo quadro: `walk` (fase da caminhada, com joelho dobrando e ginga), `armL/armR` (abrir pro lado),
    `fwdL/fwdR` (levantar pra frente), `elbowL/elbowR`, `lean`, `hop`, `squash`, `tilt`, `nod`, `face`, `blink`.
    Respiração e chapéu balançando já vêm prontos.
  - `hold`: grupo preso na mão direita (a mala do Santos Dumont é `suitcase()`); `roller(cor)` é mala de rodinha.
  - Sombreado em degraus pela textura `GRAD` (3 tons). Se o rosto ficar sujo/escuro, suba o tom mais escuro.
- `scene.ts`: o mundo e a história.
  - `T`: o instante de cada palavra-chave (s). `SHOTS`: cenas com quadros a/b e luz `day`/`golden`. `FLASHES`: flash
    branco nas trocas de lugar/tempo.
  - `DumontWorld.update(f)`: pose de tudo no quadro `f`. Cada cena é um `if (s.id === …)`.
  - Gestos com impulso: `gest(t0, d)` recua um pouco antes e passa do ponto depois (nada de braço de robô); `flap()`
    mexe a boca enquanto fala.
  - `KEYS`: câmera por cena `{t, pos, look, fov, roll}`, com `CUTS` para cortes secos; `camAt` desliza com smootherstep e
    treme nos impactos (`kick`).
  - `ANCH` + `warpF`: estica a coreografia pro tempo da SUA narração. Grave a voz, tire o tempo das palavras e ponha
    `[tempo na voz, tempo na coreografia]` de cada palavra-chave.
  - Dois lugares num mundo só: o aeroporto fica na origem e Paris em `x + 1000` (`PX`). Use o mesmo truque pra mudar de
    lugar sem recarregar nada.
- `Dumont.tsx`: a composição (mesma cadeia de acabamento da Torre de Pisa).
- `revisao.ts`: a revisão antes do render (passo 9). Já vem ligada em `Dumont.tsx` e `Cidade.tsx`; num desenho novo,
  ligue assim no componente, logo depois de criar o mundo:
  ```tsx
  const rv = (getInputProps() as { revisao?: { passo?: number } }).revisao;
  useMemo(() => {
    if (!rv) return;
    const cam = camera as THREE.PerspectiveCamera;
    revisar({ raiz: world.root, cam, atualiza: (f) => world.update(f, cam, scene), total: TOTAL, fps: FPS,
      cenaDe: (f) => shotAt(f).id, sol: world.sun, passo: rv.passo,
      atores: [atorDeChar("Caio", world.caio), ...world.walkers.map((c, i) => atorDeChar(`figurante ${i + 1}`, c, { fundo: true }))],
      // ignorar: (m) => m.name === "cobertor",   elenco: { 3: ["Caio"] }
    });
  }, [rv, world, camera, scene]);
  ```
  `fundo: true` pros figurantes (não acusa parado/tapado), `voa: true` pra quem não pisa no chão (voando, dentro de
  bolha), `junto: [mala]` pro que o boneco carrega fora do `root`. **Dê `name` aos grupos do mundo** (`g.name = "poste"`):
  o relatório usa o nome ("mão dentro de porta do Caio" em vez de "Box 1,1×2,1×0,1 m").
  No 2D (cartões), copie `revisao.ts` pra pasta do desenho e use `atorDeCartao(nome, cartão, altura)` no lugar de
  `atorDeChar`; ligue do mesmo jeito em `Pisa.tsx`/`Bridge.tsx`.
- A Cidade dos Sonhos (`templates/cidade3d/`) mostra: bolhas de sonho com bonecos miniatura (`Dream`), boneco que fica
  transparente (`makeFadeable`/`setAlpha`), rostos "triste" com lágrima, "apaixonado" e "sonhando", cabelo comprido com
  flor, porta com vão de verdade (`house(..., { openDoor: true })`), coluna de cartazes, três lugares em `x + 0`,
  `x + 1000` e `x + 2000`.

**Conferência**: `COMP=Dumont3D node scripts/bridge-stills.mjs out/<nome>/x_ 30,120,200,290,375,520 0.4`.
**Render**: `npx remotion render src/index.ts Dumont3D out/<nome>/video.mp4 --codec h264 --crf 16 --gl=angle`
(no Mac, `TMPDIR=<pasta com espaço>` e `--browser-executable` do Chrome).

**Consertos do 3D (o que deu errado no Santos Dumont e como resolver)**
- **Bonecos de manequim** (cabeça branca, braço duro, tudo robótico; foto em `references/3d/erro_manequim.jpg`): cabeça
  cor de pele com cabelo, corpo de feijão na cor da roupa, braços e pernas com cotovelo e joelho, ginga na caminhada,
  respiração e gestos com impulso (`gest`). Resultado em `references/3d/consertado.jpg`.
- **Câmera dentro da cabeça do personagem**: nos diálogos, faça um plano de cada um (câmera atrás e ao lado de quem
  escuta, olhando pra quem fala), nunca a câmera entre os dois. Confira a distância da câmera até cada cabeça (> 0,8 m).
- **Aeroporto pálido e vazio**: gente andando no fundo com mala de rodinha (`walkers`, longe da câmera, em z −12), cartazes
  coloridos, plantas, painel de partidas; cores mais quentes.
- **Avião antigo parecendo um monte de caixas**: faça o 14-Bis como pipa de pano e bambu - células abertas com pano
  translúcido, varas finas em todas as arestas, asas em V, hélice atrás (veja `bis14()`).
- **Figurante cruzando na frente da câmera** ou **planta tapando o plano**: tire do caminho da linha de visão.

**Consertos do 3D (o que deu errado na Cidade dos Sonhos e como resolver)** — todos achados pela revisão do passo 9
- **Porta aberta pintada na parede**: um retângulo preto na fachada de uma casa maciça faz o boneco sair de dentro da
  parede e o rodapé cortar as pernas dele. Faça um vão de verdade (blocos em volta, fundo de 1,2 m forrado de escuro)
  e a porta abrindo pra dentro dele, no máximo 90°.
- **Porta passando por dentro do boneco**: o boneco só aparece no vão depois que a porta passou de ~1,3 rad.
- **Cabeça atravessando o poste**: espiar inclinando pra frente atrás de um poste fino joga a cabeça dentro dele. Esconda
  o boneco atrás de algo grosso (coluna de cartazes, 1 m de diâmetro), 0,9 m atrás, e faça ele espiar deslizando pro lado.
- **Figurantes atravessando árvores da calçada**: a copa fica na altura da cabeça; desvie a faixa de caminhada perto de
  cada árvore. Dois figurantes na mesma faixa em sentidos opostos se atravessam: uma faixa por sentido.
- **Touca do Meia-Noite dentro do teto da padaria** (o boneco tem ~3 m com a touca; o teto estava em 3,2 m e a lâmpada
  pendurada bem onde ele se debruçava): teto a 3,9 m e lâmpada mudada de lugar. A revisão nova acusa isso como
  "acessório-atravessando". Na mesma revisão: as pernas dele cruzavam o tampo do balcão ("perna atravessa"), consertado
  pondo ele 40 cm mais longe; e a touca balançava sozinha (`hat.rotation.z` com seno), tirado.
- **Boneco estátua ouvindo ou triste**: só a respiração parece congelado. Some balanço de cabeça (`tilt`, `nod`, `yaw`)
  com senos de 1,7-2,7 rad/s e amplitude 0,05-0,12; mais lento que isso não aparece em 1 s.
- **Primeira frase sumindo da narração**: gravação que começa falando no segundo 0 não tem silêncio inicial; o
  `encaixa.py` já trata, mas confira na tabela dele que a primeira frase está lá.

**Consertos do 3D (o que deu errado no Menor a cada risada e como resolver)**
- **Personagem fora do quadro**: o vídeo é em pé, então o ângulo de lado é estreito. Com fov 46 (vertical) só cabem
  ~13° pra cada lado: a 2 m de distância, 0,48 m. Dois bonecos lado a lado a 1 m um do outro não cabem num plano
  lateral. Ponha os dois **em profundidade** (câmera na diagonal, por cima do ombro de um olhando o outro) ou afaste a
  câmera até a meia-largura (`dist × tan(fov/2) × 9/16`) cobrir os dois com folga. Confira o quadro de cada cena na
  folha de fotos antes de mexer em qualquer outra coisa.
- **Sentado no chão com o pé enterrado**: `sit` é de cadeira (joelho dobrado pra baixo). No chão use `floor: 1`
  (pernas quase esticadas pra frente) com o `root` em `y = -0,45 × escala`.
- **Boneco pequeno (30 cm)**: `near` da câmera em 0,04 nos closes dele, câmera na altura do rosto dele (y ≈ 0,2-0,3),
  sombra do sol com `Rr` pequeno (5-7 m). O aviso "câmera a menos de 0,8 m da cabeça" da revisão vale pra boneco
  de tamanho normal; num boneco de 30 cm é de propósito.
- **Boneco segurando outro na mão**: posicione quem segura, chame `pose`, `root.updateMatrixWorld(true)`, leia
  `armR.tip.getWorldPosition()` e mova quem segura até a mão cair onde você quer; o outro boneco vai na mão.
- **Parede com buraco** (boca de cano, janela por onde o boneco passa): monte a parede em pedaços em volta do vão, um
  túnel `BackSide` escuro dentro dele com `name` próprio (e `ignorar` esse nome na revisão), e não deixe o boneco pular
  ali dentro (a cabeça bate no alto).
- **Planos de um túnel virados errado**: gire a geometria (`PlaneGeometry(...).rotateX(-π/2).rotateY(π/2)`), não o
  `mesh.rotation` com dois ângulos (a ordem XYZ do three.js deixa o chão em pé).
- **Luz vermelha do alarme estourando o plano**: `PointLight` perto da câmera com intensidade 10 deixa tudo rosa;
  use 1-3 e alcance curto.
- **Manchas marrons no rosto** (no close e no plano médio, sobretudo com a câmera olhando pro lado do sol): é a sombra
  do cabelo, do nariz e dos braços caindo na cabeça com o mapa de sombra grosso. No `Char`, a pele da cabeça **não
  recebe sombra** (`head.receiveShadow = false`) e o nariz **não faz sombra** (`castShadow = false`); o corpo e o chão
  continuam com sombra. Já vem assim em `templates/gelo3d/chars.ts`. No gancho e na capa (rosto enchendo a tela),
  aperte também a caixa da sombra em volta da cabeça (±1,3 m) e ponha o sol pela frente e de cima.
- **Cenas internas**: paredes e teto com `cast: false` (o sol passa e ilumina o cômodo); só móveis e bonecos fazem
  sombra.

**Personagem do canal**: crie um `Char` com o cabelo, a roupa e o jeito da pessoa (cachos = várias esferas de cabelo
sobrepostas na cabeça) e mostre de frente, de lado e de costas antes de usar na história.
