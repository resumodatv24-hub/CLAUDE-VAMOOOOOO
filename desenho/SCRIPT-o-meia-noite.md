# O Meia-Noite — short 3D de 60 s

História do usuário: "Nessa cidade", na noite de Halloween, sai do nevoeiro o Meia-Noite (alto, magro, pálido, sorriso
grande demais), conta até cem na parede da igreja e procura alguém. A cada ano ele vem diferente (um velho mancando,
alguém assobiando, esse ano de pijama), por isso a cidade tem esconderijos no lugar da garagem e esconde-esconde vale
nota. O Davi se esconde na padaria, é achado, acorda no mesmo lugar cinza e parado na meia-noite; um senhor explica que
ali fica quem o Meia-Noite pega e que todo ano o sino toca e um volta. Na vez do Davi, ele atravessa o nevoeiro e sai
no corpo do Meia-Noite, com a roupa dele; entende que o velho mancando era o senhor e o assobio uma senhora; não
consegue parar e pega a irmã. É ficção, então não tem fato pesquisado. O nome Davi foi escolhido por mim.

**Título** (escrito no primeiro quadro e no YouTube): "E se o MEIA-NOITE te achasse?" · **Pede no fim:** "Comenta
MEIA-NOITE" (escrito na tela; veja "Falta" no fim).

## Roteiro (narração: voz do ElevenLabs do usuário; tempos reais da voz)
| s | fala | cena |
|---|---|---|
| 0,00 | (título na tela até 1,6 s) | primeiro quadro = capa: o rosto do Davi em choque bem perto, o Meia-Noite sorrindo atrás |
| 0,08 | Nessa cidade, na noite de Halloween, um nevoeiro cobre as ruas, e dele sai o Meia-Noite. | a cidade vista de cima à noite, abóboras; o nevoeiro descendo a rua; a silhueta alta saindo dele |
| 6,45 | Alto demais, magro demais, pálido, com um sorriso grande demais. | a câmera sobe dos pés até o sorriso |
| 11,15 | Ele encosta na parede da igreja, conta até cem, e vai procurar alguém. | encostado na torre, mão nos olhos, contando; no "procurar" vira a cabeça com o sorriso |
| 14,71 | Cada ano ele vem diferente. Já foi um velho mancando. Já foi alguém assobiando sem parar. | lembrança em sépia: os três Meia-Noites no nevoeiro; o velho de bengala mancando; o do assobio, com notinhas |
| 19,69 | Esse ano, veio de pijama. | de volta à noite: o Meia-Noite de pijama e touca andando pela praça |
| 21,55 | Por isso a cidade se prepara: esconderijo no lugar da garagem, e esconde-esconde vale nota na escola. | de dia: a mãe abre o alçapão no quintal e o Davi pula dentro; na escola, o Davi na lixeira, criança no arbusto, a professora dá estrelinha dourada |
| 26,88 | O Davi se escondeu na padaria. | à noite o Davi corre pra padaria e se esconde atrás do balcão |
| 28,52 | O Meia-Noite achou. E tudo apagou. | o sorriso aparece por cima do balcão, os braços levantam; tela preta |
| 31,16 | Ele acordou no mesmo lugar, só que cinza, mudo, parado na meia-noite. | o Davi acorda na padaria cinza; o relógio da torre parado na meia-noite |
| 35,67 | Um senhor tirou o chapéu: aqui fica quem o Meia-Noite pega. Todo ano o sino toca, e um volta. | o senhor de bengala tira o chapéu; gente cinza ao fundo; o sino balança |
| 40,99 | Quando chegou a vez do Davi, o nevoeiro veio, e todo mundo sorriu grande demais. | o Davi anda até o nevoeiro; o senhor, a senhora e os outros sorriem grande demais |
| 45,35 | Ele atravessou, e saiu no corpo do Meia-Noite. Com a roupa dele. | o Davi entra no nevoeiro; flash; sai o Meia-Noite com a camiseta laranja e o boné azul; close com medo |
| 48,78 | Aí ele entendeu. O velho mancando era aquele senhor. O assobio era de uma senhora de lá. | sépia: o Meia-Noite velho vira o senhor; o do assobio vira a senhora |
| 54,44 | E o Davi não conseguia parar. Foi direto até a irmã dele. E pegou. | o Meia-Noite-Davi anda sem querer; a irmã com o ursinho no esconderijo; os braços descem; tela preta |
| 58,35 | (na tela) Comenta MEIA-NOITE | o quintal à noite: o esconderijo aberto e vazio, o ursinho largado do lado, o nevoeiro; a câmera sobe |

## Arquivos
- `../roteiros/o-meia-noite-narracao.txt`: o texto mandado pro ElevenLabs (178 palavras).
- `voz/meianoite/voice_guia.wav` + `words_guia.json`: voz-guia Piper (as cenas foram cronometradas nela, fala até 56,9 s).
- `voz/meianoite/elevenlabs.mp3`: a narração do usuário. `voice_el.wav` + `words.json`: a voz encaixada (fala até
  58,3 s, mais lenta que a guia).
- `voz/meianoite/warp.json` + `src/videos/meianoite/warp.ts`: o mapa tempo da voz → tempo da coreografia (uma âncora por
  palavra). O vídeo usa `gf(quadro)` em tudo, então a coreografia acompanha a voz de verdade sem mexer em cada número.
- `src/videos/meianoite/scene.ts`: três lugares num mundo só (praça da igreja na origem, escola em x = 1000, padaria em
  x = 2000), 28 cenas, câmera, foco, desfoque leve, luz por cena (noite, dia, padaria, cinza, lembrança em sépia).
- `src/videos/meianoite/chars.ts`: bonecos com rostos novos (`creep`: sorriso de orelha a orelha; `creepfear`: o
  mesmo sorriso com olhos de medo; `whistle`: biquinho) e proporções novas (`legK`, `armK`, `bodyH`, `bodyW`, `headY`,
  `stripes`) pro Meia-Noite alto e magro.
- `src/videos/meianoite/MeiaNoite.tsx`: composição `OMeiaNoite` (título no primeiro quadro, "Comenta MEIA-NOITE" no fim)
  e `OMeiaNoiteCapa` (a capa feita).
- `audio/meianoite_som.py`: trilha original (a cantiga do Meia-Noite na caixinha de música, em ré menor), efeitos
  (nevoeiro, sino de igreja, relógio parado, bengala, assobio, sininho da padaria, coração) e mix.
- `redes/o-meia-noite.md`: textos pra postar.
- `out/meianoite/capa.png`: a capa feita (1440x2560).

## Como refazer
```
COMP=OMeiaNoite node scripts/revisao.mjs out/meianoite/rev 1
COMP=OMeiaNoite node scripts/bridge-stills.mjs out/meianoite/s_ 0,360,880,1782 0.3
python audio/meianoite_som.py voz/meianoite/voice_el.wav voz/meianoite/words.json out/meianoite/
npx remotion still src/index.ts OMeiaNoiteCapa out/meianoite/capa.png --scale 1.3333 --gl=angle
TMPDIR=<pasta com espaço> bash scripts/render3.sh OMeiaNoite out/meianoite 1800
ffmpeg -i out/meianoite/video.mp4 -i out/meianoite/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest ../videos/o-meia-noite.mp4
python scripts/pacote.py --nome o-meia-noite --video ../videos/o-meia-noite.mp4 --redes redes/o-meia-noite.md --roteiro ../roteiros/o-meia-noite-narracao.txt --words voz/meianoite/words.json --capa-img out/meianoite/capa.png --script SCRIPT-o-meia-noite.md --skill ../.claude/skills/desenho-animado --saida ../entregas
```

## Revisão antes do render
Três passadas (34 → 14 → 9 avisos). Consertado: entrada do alçapão (agora pela frente), braço na parede, mãos do
Meia-Noite dentro da torre (cena 5) e do balcão (cena 13: agora os braços levantam por cima), poste de luz na frente da
câmera final (mudado pra (-9, 11)), pé enterrado, bonecos parados (todos respiram, balançam e olham em volta; o
Meia-Noite conta com a cabeça e o ombro). Pelas fotos: nevoeiro lavando tudo (mais leve), câmera atrás de cabeça nas
cenas 14 e 16, rosto escuro do Meia-Noite (a touca não faz mais sombra), o Meia-Noite tapado pelo Davi no gancho e na
capa, figurante cinza na frente da câmera.

Fica de propósito: o Davi dentro da lixeira e a criança atrás do arbusto (cena 11, estão escondidos; o rosto do Davi
tapado pela lixeira também); as duas transformações das cenas 23 e 24 (um boneco vira o outro, por isso um dentro do
outro); a cabeça do Meia-Noite fora do quadro no começo da cena 4 (a câmera sobe dos pés até o sorriso); a cabeça do
Davi fora do quadro pulando no alçapão (cena 10); o Davi parado na cena 14 (está desacordado).

## Dicas do vídeo sobre postar shorts, aplicadas aqui
- **Primeiro quadro = capa no feed:** o rosto do Davi em choque ocupando ~40 % da altura, o sorriso atrás, e o título
  escrito em cima por 1,5 s.
- **Título** até 50 caracteres começando com "E se", uma palavra em maiúscula, sem hashtag.
- **Capa feita** da série (fundo laranja com raios, texto branco/amarelo com contorno preto, protagonista em choque),
  pra subir no campo Miniatura.
- **Descrição em branco, sem hashtag, sem tags; vídeo relacionado preenchido; uso de IA respondido; programado às 8h.**
- **Pedido de comentário de uma palavra no fim**, nunca "se inscreve" no meio.
- **Texto na tela só nesses dois lugares** (título no começo e "Comenta" no fim): sem legenda no resto.
- **Depois de 48 h:** olhar retenção (meta 75 %), duração média e onde a curva cai; não apagar short parado.

## Falta
A última frase falada é "E pegou." — o "Comenta meia-noite." está só escrito na tela. Se o usuário gravar essa frase no
ElevenLabs (com a mesma voz), ela entra em 58,35 s e o som é refeito com `audio/meianoite_som.py`.

## Depois de 48 h
(anotar aqui: retenção, duração média, segundo em que a curva cai)

## Revisão nova (regras de acessórios, paredes e fundo preto)
Depois da entrega, a revisão ganhou acessórios, braços e pernas inteiros, fundo preto e câmera raspando em parede.
Ela achou no Meia-Noite: a touca entrando no teto e na lâmpada da padaria (cena 13), as pernas dele cruzando o tampo do
balcão (cena 13) e a touca balançando sozinha (cena 9). Consertado no código: teto a 3,9 m, lâmpada em x 1,2,
Meia-Noite 40 cm mais longe do balcão, sem balanço na touca e em nenhum chapéu. Fundo preto: nenhum. O vídeo foi
renderizado de novo com esses consertos (versão 2 de `videos/o-meia-noite.mp4`).
Fica de propósito: o senhor tirando o chapéu (cena 16, a mão levanta junto) e o chapéu dele dentro do Meia-Noite velho
na transformação (cena 23).
