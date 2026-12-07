# O amigo imaginário — short 3D de 60 s

História do usuário: "Nessa cidade", os amigos imaginários são de verdade (gente e bichos que nem existem), mas quando a
pessoa esquece, o amigo vai sumindo, e pedir pra não esquecer não adianta; por isso só os velhinhos ainda têm os deles.
O Nico e a Lia são melhores amigos, com forte de cobertor e travesseiro. O Nico nunca teve amigo imaginário. Um dia a
mão dele acorda transparente; correndo pra casa da Lia, o braço some; ela nem olha e desmonta o forte, e ele entende que
o amigo imaginário era ele (por isso não tinha outros amigos). Ele pede, grita, nada. Então monta o forte de novo e
deixa uma carta; a Lia volta, lê, lembra e promete nunca mais esquecer. Na praça, o Nico finalmente imagina um amigo:
sai um hipopótamo. Mas era o suficiente. É ficção, então não tem fato pesquisado. Os nomes Nico e Lia foram escolhidos
por mim.

**Título** (escrito no primeiro quadro e no YouTube): "E se VOCÊ fosse imaginário?" · **Pede no fim:** "Se você gostou
da história, comenta hipopótamo." (falado pelo usuário no ElevenLabs, que mudou a última frase pra ficar mais claro) e
"Comenta HIPOPÓTAMO" escrito na tela a partir de 57,0 s.

## Roteiro (narração: voz do ElevenLabs do usuário; tempos reais da voz)
| s | fala | cena |
|---|---|---|
| 0,00 | (título na tela até 1,6 s) | primeiro quadro = capa: o rosto do Nico em choque no quarto dele, a mão transparente brilhando |
| 0,08 | Nessa cidade, os amigos imaginários são de verdade. | a praça do chafariz vista de cima, cheia de gente com amigos imaginários |
| 3,65 | Tem gente, e bicho que nem existe. | o menino com o amigo de cartola azul; a menina do boné com o bicho rosa de chifrinho |
| 6,18 | Mas quando a pessoa esquece, o amigo vai sumindo. | o rapaz no banco, só no celular; o bicho verde do lado dele ficando transparente |
| 9,67 | E pedir pra não esquecer não adianta. | o bicho puxa a manga dele, pede, e some num brilho |
| 11,63 | Por isso, só os velhinhos ainda têm os deles. | o velhinho com o passarinho e a velhinha com a ovelha no banco |
| 14,18 | O Nico e a Lia eram melhores amigos, com forte de cobertor e tudo. | pega-pega na praça; dentro do forte de cobertor, com lanterna e ursinho, rindo |
| 18,53 | Mas o Nico nunca teve amigo imaginário. | o Nico no banco olhando os outros com os amigos deles |
| 20,83 | Pensava, pensava, e nada. | ele faz força, fica vermelho; sai uma fumacinha murcha |
| 23,13 | Um dia, a mão dele acordou transparente. | o Nico acorda na cama e vê a mão transparente |
| 26,23 | Ele correu pra casa da Lia, e o braço sumiu. | ele corre pela rua; o braço vai sumindo |
| 28,85 | Ela nem olhou pra ele. E começou a desmontar o forte. | no quarto da Lia: ela passa por ele sem ver e desmonta o forte peça por peça |
| 32,11 | Aí ele entendeu. O amigo imaginário era ele. | close: ele percebe; o corpo inteiro fica meio transparente |
| 35,30 | Por isso não tinha outros amigos. | lembrança em sépia: as crianças brincam de bola e a bola passa por dentro dele |
| 37,42 | Ele pediu, gritou, nada. | ele pede e grita do lado da Lia; ela não ouve |
| 39,53 | Então ele teve uma ideia. | sentado no chão, triste; no "ideia", uma estrela em cima da cabeça |
| 41,73 | Montou o forte de novo, e deixou uma carta. | monta o forte aos pulinhos (cortes com fumacinha), escreve a carta no chão e prende no forte |
| 44,45 | A Lia voltou, leu a carta, e lembrou. | a Lia entra pela porta, lê; no "lembrou", o Nico volta inteiro com brilhinhos |
| 47,00 | E prometeu nunca mais esquecer. | promessa de dedinho dentro do forte, coraçõezinhos |
| 49,50 | Na praça, o Nico finalmente imaginou um amigo. | fim de tarde, o Nico e a Lia no banco; ele pensa com força |
| 52,36 | Saiu um hipopótamo. | puf! um hipopótamo do lado do banco |
| 53,88 | Mas era o suficiente. | o Nico abraça o focinho dele |
| 55,62 | Se você gostou da história, comenta hipopótamo. | o Nico em cima do hipopótamo, a Lia andando do lado, a câmera sobe; "Comenta HIPOPÓTAMO" na tela de 57,0 s até o fim |

## Arquivos
- `../roteiros/o-amigo-imaginario-narracao.txt`: o texto da narração (160 palavras, com a última frase do usuário).
- `voz/amigo/elevenlabs.mp3`: a narração do usuário. `voice_guia.wav` + `words_guia.json`: voz-guia. `voice_el.wav` +
  `words.json`: a voz encaixada (`--corta 0.85`, fala até 58,2 s). As palavras do fim (de "Saiu" a "hipopótamo") foram
  acertadas à mão pelo volume da voz, porque o encaixe juntou "Saiu um hipopótamo" com "Mas era o suficiente".
- `src/videos/amigo/warp.ts`: identidade (as cenas foram cronometradas direto na voz do ElevenLabs).
- `src/videos/amigo/scene.ts`: três lugares num mundo só (a praça do chafariz na origem, de dia e no fim da tarde, com a
  rua do sul; o quarto da Lia em x = 1000, com o forte de cobertor que desmonta e monta; o quarto do Nico em x = 2000; a
  capa em x = 3000), 26 cenas, câmera, foco, desfoque leve, luz por cena (dia, fim de tarde, lembrança em sépia, quartos).
- `src/videos/amigo/chars.ts`: bonecos com transparência por parte (`fade(corpo, mão, braço)`): o Nico some aos poucos.
  Cada peça transparente tem uma cópia que só escreve profundidade (`renderOrder = 10`), então só a frente dele aparece
  (sem o cabelo "quadriculado" por dentro).
- `src/videos/amigo/Amigo.tsx`: composição `OAmigoImaginario` (título no primeiro quadro, "Comenta HIPOPÓTAMO" no fim)
  e `OAmigoImaginarioCapa` (a capa feita).
- `audio/amigo_som.py`: trilha original (o tema do amigo imaginário em fá maior, na caixinha de música, glockenspiel e
  vibrafone; ré menor quando a Lia não vê o Nico; o tema na tuba quando sai o hipopótamo), efeitos (brilhinhos, puf,
  cobertor, almofadas, bola, lápis e papel, porta, coraçõezinhos, o ronco do hipopótamo, passarinhos) e mix.
- `redes/o-amigo-imaginario.md`: textos pra postar.
- `out/amigo/capa.png`: a capa feita (1440x2560).

## Como refazer
```
COMP=OAmigoImaginario node scripts/revisao.mjs out/amigo/rev 1
COMP=OAmigoImaginario node scripts/bridge-stills.mjs out/amigo/s_ 0,360,880,1782 0.3
cd audio && python amigo_som.py ../voz/amigo/voice_el.wav ../voz/amigo/words.json ../out/amigo/ && cd ..
npx remotion still src/index.ts OAmigoImaginarioCapa out/amigo/capa.png --scale 1.3333 --gl=angle
TMPDIR=<pasta com espaço> bash scripts/render3.sh OAmigoImaginario out/amigo 1800
ffmpeg -i out/amigo/video.mp4 -i out/amigo/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart ../videos/o-amigo-imaginario.mp4
python scripts/pacote.py --nome o-amigo-imaginario --video ../videos/o-amigo-imaginario.mp4 --redes redes/o-amigo-imaginario.md --roteiro ../roteiros/o-amigo-imaginario-narracao.txt --words voz/amigo/words.json --capa-img out/amigo/capa.png --script SCRIPT-o-amigo-imaginario.md --skill ../.claude/skills/desenho-animado --saida ../entregas
```

## Revisão antes do render
Várias passadas da revisão automática e das fotos. Consertado: manchas de sombra do cabelo no rosto (a cabeça não recebe
sombra), o telhado tapando a praça vista de cima, enquadramentos apertados (cenas 3, 5, 7, 8, 9, 13, 14, 16, 19, 20,
24), o cobertor da cama sem cobrir as pernas, o hipopótamo tapando o Nico (agora do lado do banco), as crianças da
lembrança fora do quadro, coxas dentro do banco (assento 4 cm mais alto, sem inclinar o corpo sentado), pernas dentro
das almofadas do forte, o Nico deslizando por dentro do forte na montagem (agora são cortes com fumacinha), a Lia
atravessando o batente da porta (caminho em dois trechos), bonecos parados demais, a cabeça do Nico entrando no forte
quando ri, e o Nico transparente ficando opaco (a cópia de profundidade agora desenha depois do resto).

Fica de propósito (29 avisos no fim):
- **pé no ar:** bonecos sentados no banco (o rapaz, os velhinhos, o Nico, a Lia) e o Nico montado no hipopótamo: pé
  pendurado é o certo.
- **sombra desligada:** o Nico transparente (cenas 17 e 19) não faz sombra, porque ninguém vê ele.
- **atravessando:** a perna da Lia no chão por 1 quadro quando ela levanta (30,63 s) e as pernas do Nico no banco por 2
  quadros quando ele pula (53,93 s): rápido demais pra ver.
- **tapado / sem sombra:** o menino e o amigo de cartola lá no fundo, atrás do chafariz, na cena 9.
- **cabeça cortada:** por um instante na borda nas cenas 1, 3, 14 e 25 (boneco entrando ou saindo do quadro).
- A bola passando por dentro do Nico na lembrança (é a história), o Nico abraçando e montando o hipopótamo, as pernas
  debaixo do cobertor da cama.

## Dicas do vídeo sobre postar shorts, aplicadas aqui
- **Primeiro quadro = capa no feed:** o rosto do Nico em choque ocupando ~40 % da altura, a mão transparente, e o
  título escrito em cima por 1,6 s.
- **Título** até 50 caracteres começando com "E se", uma palavra em maiúscula, sem hashtag.
- **Capa feita** da série (fundo laranja com raios, texto branco/amarelo com contorno preto, protagonista em choque),
  pra subir no campo Miniatura.
- **Descrição em branco, sem hashtag, sem tags; vídeo relacionado preenchido; uso de IA respondido; programado às 8h.**
- **Pedido de comentário de uma palavra no fim**, falado e escrito, nunca "se inscreve" no meio.
- **Texto na tela só nesses dois lugares** (título no começo e "Comenta" no fim): sem legenda no resto.

## Depois de 48 h
(anotar aqui: retenção, duração média, segundo em que a curva cai)
