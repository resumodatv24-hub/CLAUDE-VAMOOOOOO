# O Programa — short 3D de 60 s

História do usuário: nessa cidade, toda vez que o protagonista faz algo, ele ouve vozes do céu que ninguém mais ouve
(risada quando cai, "óóóh" quando acerta). Toda semana alguém pega as coisas, entra numa van preta e sai da cidade. Um
dia é a vez da mãe dele; ele corre até o fim da cidade, descobre que o céu é falso, rasga, e vê o prefeito numa sala
preta cheia de telas: a cidade é um programa de TV e o público vota em quem sai. O prefeito tenta impedir, mas ele pega
o microfone e conta todas as maldades do prefeito; os votos vão todos pro prefeito, que vai embora na van, e a mãe
volta confusa. Agora, quando ouve as vozes, ele fica feliz: sabe que é famoso.
É ficção, então não tem fato pesquisado. O nome Davi foi escolhido por mim; a mãe, a Dona Cida, o Guarda Zé e o
Prefeito Bento são do elenco pronto, e tudo acontece na cidade pronta (praça, bairro, campo no fim da cidade).

**Título** (escrito no primeiro quadro; 27 caracteres): Minha cidade era um REALITY
**Comenta:** FAMOSO (falado e escrito no fim, 54,5 s).
**Capa:** "O CÉU / É FALSO?!" (o `title.py` deu 98/100 pro par: título e capa sem palavra repetida).

## Roteiro (narração: voz do ElevenLabs do usuário, 155 palavras, encaixada com voz/encaixa.py)
| s | fala | cena |
|---|---|---|
| 0,00 | (gancho, 1,6 s) | close do Davi em choque, visto de dentro do estúdio pelo rasgo do céu, título em cima |
| 0,19 | Nessa cidade, toda vez que o Davi faz algo, ele ouve vozes do céu. | aérea da cidade descendo pra praça; o Davi chuta uma pedrinha e olha pra cima |
| 4,64 | Só ele ouve. | o Guarda Zé passa atrás dele sem ouvir nada |
| 5,93 | Quando ele cai, o céu ri. | ele cai sentado (estrelinhas); a plateia ri lá de cima |
| 8,21 | Quando ele acerta, o céu faz: óóóh. | a bolinha de papel cai na lixeira; "óóóh" |
| 11,22 | E toda semana, alguém vai embora numa van preta. | a van preta descendo a rua do bairro |
| 14,41 | Semana passada, foi a Dona Cida. | a Dona Cida, de mala, entra na van |
| 17,15 | Um dia, a van parou na casa dele. | a van para no portão da casa do Davi |
| 19,46 | Era a vez da mãe. | dentro de casa: a mãe chorando com a mala; corte pro Davi em choque |
| 21,12 | O Davi correu até o fim da cidade. | ele sai correndo pela porta e pela estrada até o campo |
| 23,56 | E bateu a cara no céu. | PÁ: o céu é uma parede pintada (morros, estrada) que balança |
| 25,16 | O céu era de pano. | ele aperta e puxa o pano |
| 27,09 | Ele rasgou. | o rasgo |
| 27,94 | E lá atrás, numa sala cheia de telas, estava o prefeito. | pelo rasgo, o estúdio roxo; dentro, a cadeira gira na palavra "prefeito" |
| 32,05 | A cidade era um programa de televisão. | o telão ao vivo: o Davi se vê e abana; a tela abana junto |
| 34,50 | E toda semana, o público votava em quem saía. | o telão da votação (a mãe na frente), o prefeito rindo |
| 37,64 | O prefeito tentou segurar ele. | o prefeito pula; o Davi abaixa e escapa pro microfone |
| 39,50 | Mas o Davi pegou o microfone e contou todas as maldades dele. | ao vivo: o Davi pega o microfone; corte pro telão com as maldades (saco de dinheiro, multa e criança chorando, o prefeito rindo do tombo) e o Davi falando na frente |
| 43,74 | Todos os votos foram pro prefeito. | a barra do prefeito sobe até o topo |
| 45,79 | E quem entrou na van foi ele. | o prefeito sobe a calçada de mala e entra na van; o Zé aponta |
| 48,10 | A mãe voltou, sem entender nada. | a mãe confusa no portão; o Davi corre e abraça; a van sai |
| 50,32 | Agora, quando ouve as vozes, o Davi sorri. | na praça ele cai de novo, a plateia ri, e ele ri junto |
| 53,43 | Ele é famoso. | ele abana e faz reverência pro céu; aplausos |
| 54,49 | Comenta famoso. | a câmera sobe pela praça; "Comenta FAMOSO" na tela |

## Como funciona
- **O céu de pano** (`scene.ts`, `skyWallMat`): um plano de 300x150 m no fim da cidade (x = -170), num shader que
  pinta o mesmo céu visto do campo (degradê e nuvens), dois morros, o campo e a estrada continuando, e as costuras a
  cada 10 m. Uniforms: `bump` (o calombo da cara no PÁ), `rip` (a onda que corre pelo pano), `hand` (o apertão) e
  `tear` (o rasgo, com `discard` e borda serrilhada). Atrás, pano roxo com costuras. As cores fixas do GLSL passam
  por `L()` (sRGB → linear), senão saem lavadas.
- **O estúdio** atrás do céu: paredes roxas (nunca preto), treliças com spots, telão 4,6x2,6 m e 8 telas pequenas
  (canvas), mesa de botões, a cadeira que gira, o pedestal do microfone, a câmera de TV no tripé (gira pra quem está
  no ar) e a luz de "gravando".
- **Ao vivo**: nas cenas 16 e 19, a cena é desenhada da câmera de TV (`liveCam`) num alvo de 512x288 antes do
  acabamento, e esse alvo vira a textura do telão (o telão fica escondido nesse desenho).
- **O telão** (`drawBig`): cidade, votação (a mãe na frente até "votos", aí a barra do prefeito dispara) e maldades.
- **A van preta** (`vanPreta`): oca, porta de correr, degrau; `entra()` leva o boneco até a porta, sobe e entra.
- Som (`audio/programa_som.py`): a plateia do céu só tem eco de auditório e não tem grave, pra soar "de cima":
  murmúrio, risada (14 vozes sintetizadas), "óóóh" (16 vozes em "o") e aplausos com vivas. Van com motor, freio e porta
  de correr; o PÁ é um "bóóóin" de pano; o rasgo; zumbido e bipes do estúdio; microfonia curta; bipes subindo nos votos.
  A trilha é um tema de programa de auditório que fica menor na van, para seco no PÁ, vira mistério no pano e volta
  maior no final.

## Arquivos
- `../roteiros/o-programa-narracao.txt`: o texto mandado pro ElevenLabs.
- `voz/programa/voice_guia.wav` + `words_guia.json`: voz-guia Piper.
- `voz/programa/elevenlabs.mp3`: a narração do usuário (62,9 s). `voz/encaixa.py` cortou 85 % de cada silêncio →
  `voice_el.wav` + `words.json` (fala termina em 56,3 s). A coreografia foi cronometrada direto nessas palavras (sem
  mapa de tempo).
- `src/videos/programa/scene.ts`: 24 cenas, câmera, foco, desfoque, o céu de pano, o estúdio, a van.
- `src/videos/programa/Programa.tsx`: composições `OPrograma` e `OProgramaCapa`, com a revisão ligada.
- `audio/programa_som.py`: trilha original, efeitos e mix. `redes/o-programa.md`: textos pra postar.

## Como refazer
```
python voz/encaixa.py voz/programa/elevenlabs.mp3 ../roteiros/o-programa-narracao.txt voz/programa/words_guia.json voz/programa --dur 60
COMP=OPrograma node scripts/revisao.mjs out/programa/rev
cd audio && python programa_som.py ../voz/programa/voice_el.wav ../voz/programa/words.json ../out/programa/ && cd ..
bash scripts/render3.sh OPrograma out/programa 1800
python scripts/legenda.py out/programa/video.mp4 out/programa/mix.wav voz/programa/words.json ../roteiros/o-programa-narracao.txt ../videos/o-programa.mp4 --fim 54.49
npx remotion still src/index.ts OProgramaCapa out/programa/capa.png --scale 1.3333333333 --browser-executable /usr/bin/google-chrome
```

## Revisão antes do render
Consertado nas passadas automáticas e nas fotos:
- o Davi de costas pra câmera (cenas 2, 3, 24);
- a van tapando a câmera (cenas 7 e 21): agora as câmeras ficam do lado da calçada;
- o telão preto (a cidade desenhada pela metade);
- a tela ao vivo escura (a câmera de TV estava dentro do próprio corpo);
- o céu de pano lavado (cores do shader sem conversão);
- enquadramento vertical nas cenas 5, 7, 9, 15, 17, 18, 19, 20 e 22;
- figurantes atravessando canteiros, bancos e lojas: novas faixas atrás da fonte;
- o Davi passando por dentro da mãe (cena 10);
- o prefeito preso na cadeira e com os pés no ar: a cadeira gira com ele e o assento ficou mais baixo;
- a câmera raspando na câmera de TV (cena 19);
- figurantes sem sombra (área da sombra maior nas cenas 2, 3, 6, 8 e 24);
- gente parada: a mãe (10), o prefeito (16, 17, 19), o Davi (20);
- o Zé faltando na cena 3.

Depois, o agente `revisor` (`.claude/agents/revisor.md`) achou 12 defeitos que a revisão automática não pega, porque
acontecem fora do quadro ou atrás de alguém. Todos estavam no primeiro render, então o vídeo foi renderizado de novo.
- **Os mais graves:**
  - a Dona Cida e o prefeito não chegavam a entrar na van: andavam devagar demais e a porta fechava vazia;
  - as maldades nunca apareciam no telão: agora a cena 19 corta pro telão em 41,1 s.
- **Câmera:**
  - a lixeira fora do quadro na cesta;
  - a barra do prefeito tapada pela cartola;
  - o Davi de costas no pano (agora ele olha pra câmera com a mão no pano);
  - o Davi sumindo atrás do prefeito na fuga;
  - o Davi cortado na borda nas cenas 1, 4 e 23.
- **Outros:**
  - o abraço sem rosto;
  - o gancho fechado demais;
  - o teto e a mesa do estúdio quase pretos;
  - desfoque nos primeiros 12 s.

A segunda passada do revisor aprovou todos esses consertos e não achou nenhum problema novo. O relatório está em
`out/programa/agente/relatorio.md`.

Fica de propósito (último `out/programa/rev6/revisao.md`):
- **"dentro de van por dentro":** a Dona Cida e o prefeito entrando na van. O forro roxo do lado da calçada também cobre
  o vão da porta, mas visto de fora ele não aparece, e nas fotos nada atravessa. Na hora de entrar, eles abaixam a
  cabeça.
- **atravessando:**
  - as pernas do Davi encostando no chão no tombo (ele senta no chão);
  - as mãos na alça das malas (Torus), na bolinha de papel e no microfone (segurando);
  - "cerca" em (0, 0, 0) quando alguém passa pelo vão do portão: a cerca é uma malha só e a conta pega a caixa
    inteira.
- **cabeça-cortada:** gente na borda do quadro por 1 a 6 quadros enquanto a câmera anda (cenas 2, 3, 7, 21, 24).
- **sem Davi na cena 17:** é o telão da votação, com o prefeito na frente.
