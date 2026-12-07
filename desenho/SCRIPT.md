# Cidade dos Sonhos — short 3D de 60 s (v3)

História do usuário: "Nessa cidade, tudo que você sonha vira realidade por 24 horas".
É ficção, então não tem fato pesquisado. As piadas são da própria história (v1: padeiro, dinossauro, sorvete de jiló, relógio parado — trocada a pedido;
v2: o Caio e a menina dos sonhos).

## Roteiro v3 (60 s, regras atuais da série)
O que mudou da v2 (40 s): 148 palavras (ritmo 10 % mais calmo); abre com o rosto do Caio enchendo a tela, já reagindo,
com o título "E se o seu SONHO virasse real?" escrito em cima (0-1,6 s); três cenas novas (o espelho, o meio da rua, a
noite sem dormir) e uma quarta no fim (os dois sonhando juntos); a última fala é "Se você gostou da história, comenta
sonho." com "Comenta SONHO" escrito na imagem final (55,1 s); desfoque leve (0 no gancho e nos planos abertos, 3 nos
médios, 4 nos closes; `LensBlur({ maxCoC: 8, nearScale: 0.6 })`); fundo do quarto nunca preto.
As cenas antigas continuam cronometradas na voz da v2: `src/videos/cidade/warp.ts` (gerado por
`scripts/warp_cidade.py`) leva o tempo real do vídeo pro tempo da coreografia; as cenas novas moram em 100-135 s da
coreografia, então o mapa pula (corte) entre os trechos.

| s | fala | cena |
|---|---|---|
| 0,00 | (gancho) | close do Caio passando do susto pro amor, com corações; título em cima |
| 0,25 | Nessa cidade, tudo que você sonha vira realidade. | (a partir de 1,6 s) praça com a torre do relógio; bolhas estouram em brilho |
| 3,83 | Mas só por vinte e quatro horas. | close do relógio: os ponteiros dão a volta do dia |
| 6,88 | Uma noite, o Caio sonhou com a menina dos sonhos dele. | o Caio dormindo; a bolha do sonho com a menina dentro |
| 10,60 | E quando abriu a porta de manhã, lá estava ela, do outro lado da rua. | a porta abre; ela do outro lado da rua; olhos de coração |
| 15,45 | Ele passou o dia inteiro criando coragem pra dar oi. | o sol passa depressa; ele vai e volta, se esconde atrás da coluna |
| 18,85 | Ensaiou no espelho. | (nova) a câmera é o espelho: ele arruma o cabelo e treina o "oi" |
| 20,01 | Chegou até o meio da rua. E voltou correndo. | (nova) ele anda até o meio da faixa, ela levanta os olhos do livro, ele congela, volta correndo e espia atrás da coluna |
| 23,95 | Mas quando o sol começou a ir embora, o Caio ficou triste. | pôr do sol; ele sentado no degrau, com uma lágrima |
| 27,79 | Vinte e quatro horas. Ela ia sumir. | o relógio no fim do dia; ela pisca transparente |
| 30,64 | Ele nem dormiu. Passou a noite inteira olhando o relógio. | (nova) sentado na beira da cama no escuro, olhando o despertador; os ponteiros giram a noite inteira |
| 34,74 | No dia seguinte, ele abriu a porta devagar. | a porta range e abre uma fresta |
| 37,76 | E ela continuava lá. | ela continua do outro lado; ele sai pulando |
| 39,73 | Aí ela atravessou a rua e disse: eu sonhei com você. | ela atravessa; a bolha dela abre com o Caio dentro |
| 44,40 | E foi aí que o Caio entendeu. | a bolha dele abre, com ela dentro |
| 46,83 | Quando duas pessoas sonham o mesmo sonho, ele dura pra sempre. | as duas bolhas viram uma; os dois de mãos dadas |
| 50,70 | E agora os dois sonham juntos, toda noite. | (nova) de noite, a bolha sai da janela dele e a dela vem do outro lado; as duas viram uma só |
| 53,63 | Se você gostou da história, comenta sonho. | a praça, os dois de mãos dadas, a câmera sobe; "Comenta SONHO" na tela (55,1 s) |

Capa: composição `CidadeSonhosCapa` ("ELA VAI / SUMIR?!", o Caio em choque, a menina ficando transparente).

## Roteiro v2 (narração final: voz do ElevenLabs gerada pelo usuário; o vídeo foi cronometrado na voz Piper pt_BR "faber", 1,05x)
O começo ficou igual; o meio e o final foram refeitos com um protagonista, o Caio, e a menina dos sonhos dele.

| s | fala | cena |
|---|---|---|
| 0,25 | Nessa cidade, tudo que você sonha vira realidade. | praça com a torre do relógio; bolhas de sonho estouram em brilho no "realidade" |
| 3,12 | Mas só por vinte e quatro horas. | close do relógio: os ponteiros dão a volta do dia, o céu vai à noite e volta |
| 5,35 | Uma noite, o Caio sonhou com a menina dos sonhos dele. | o Caio dormindo; a bolha do sonho sai da cabeça e a menina aparece dentro, com corações |
| 8,62 | E quando abriu a porta de manhã, lá estava ela, do outro lado da rua. | a porta abre, ele se espreguiça; do outro lado da rua ela acena; olhos de coração |
| 12,65 | Ele passou o dia inteiro criando coragem pra dar oi. | vista do alto, o sol passa depressa e o povo zune; ele vai até o meio-fio, volta correndo, se esconde atrás do poste, ensaia o "oi"; ela lendo no banco |
| 15,66 | Mas quando o sol começou a ir embora, o Caio ficou triste. | pôr do sol no fim da rua; ele sentado no degrau, com uma lágrima |
| 19,05 | Vinte e quatro horas. Ela ia sumir. | o relógio tiquetaqueando no fim do dia; anoitece e ela começa a piscar transparente no meio de brilhos |
| 22,04 | No dia seguinte, ele abriu a porta devagar. | a porta range e abre uma fresta; ele espia com medo |
| 24,78 | E ela continuava lá. | ela continua do outro lado, acenando; ele sai pulando de braços pra cima |
| 26,58 | Aí ela atravessou a rua e disse: eu sonhei com você. | ela atravessa na faixa; a bolha dela abre com o Caio dentro |
| 30,46 | E foi aí que o Caio entendeu. | a bolha dele abre de novo, com ela dentro |
| 32,70 | Quando duas pessoas sonham o mesmo sonho, ele dura pra sempre. | as duas bolhas se juntam numa só, os dois de mãos dadas; na praça, eles atravessam de mãos dadas com a bolha em cima, e a câmera sobe até o mesmo plano do começo |

## Arquivos
- `voz/tts.py`: gera a voz-guia Piper `voice_raw.wav` e os tempos `words_piper.json` (estimados por sílabas). O vídeo foi cronometrado nela.
- `voz/narracao_elevenlabs.mp3`: a narração do usuário. `voz/encaixa.py` corta os silêncios (silencedetect -40 dB, 0,18 s),
  acha os 17 trechos falados e põe cada um no instante que melhor casa com as palavras da voz-guia → `voice_el.wav` + `words.json`.
- `src/videos/cidade/scene.ts`: três lugares num mundo só (praça na origem, rua do Caio em x = 1000, quarto em
  x = 2000), bolhas de sonho com bonecos miniatura, coreografia, câmera, foco e desfoque por cena.
- `src/videos/cidade/chars.ts`: bonecos 3D (cópia do Santos Dumont + chapéu de cozinheiro, touca de dormir, óculos,
  avental, cabelo comprido com flor, rostos "eca", "dormindo", "sonhando", "preocupado", "triste" (com lágrima) e
  "apaixonado" (olhos de coração), pose sentada e voando, cabeça que vira, boneco que fica transparente).
- `src/videos/cidade/Cidade.tsx`: composição `CidadeSonhos` (contorno → lente → bloom → tone map → cor).
- `audio/cidade_som.py`: trilha original + efeitos + mix (48 kHz, 40,000 s).

## Como refazer (v3)
```
python voz/voz_guia.py <modelo pt_BR-faber-medium> ../roteiros/cidade-dos-sonhos-narracao.txt voz/cidade --dur 60 --pausa 0.72 --pausa-bloco 1.25
python scripts/warp_cidade.py voz/cidade/words_guia.json ../roteiros/cidade-dos-sonhos-narracao.txt voz/words_piper.json voz/cidade/warp.json src/videos/cidade/warp.ts
python voz/encaixa.py <mp3 do ElevenLabs> ../roteiros/cidade-dos-sonhos-narracao.txt voz/cidade/words_guia.json voz/cidade --dur 60 --corta 0.85
COMP=CidadeSonhos node scripts/revisao.mjs out/cidade/rev4 1
cd audio && python cidade_som.py ../voz/cidade/voice_el.wav ../voz/cidade/words.json ../out/cidade/ && cd ..
bash scripts/render3.sh CidadeSonhos out/cidade 1800
npx remotion still src/index.ts CidadeSonhosCapa out/cidade/capa.png --scale 1.3333333333 --browser-executable /usr/bin/google-chrome
```

## Como refazer (v2, 40 s)
```
python voz/tts.py <pasta do modelo pt_BR-faber-medium> voz   # voz-guia (renomeie words.json -> words_piper.json)
python voz/encaixa.py voz/narracao_elevenlabs.mp3 ../roteiros/cidade-dos-sonhos-narracao.txt voz/words_piper.json voz --dur 40 --depois "No dia seguinte=21.98"
COMP=CidadeSonhos node scripts/revisao.mjs out/rev   # revisão antes do render
python audio/cidade_som.py voz/voice_el.wav voz/words.json out/cidade/
bash scripts/render3.sh   # 3 partes em paralelo -> out/cidade/video.mp4
python scripts/pacote.py --nome cidade-dos-sonhos --video ../videos/cidade-dos-sonhos.mp4 --redes redes/cidade-dos-sonhos.md --roteiro ../roteiros/cidade-dos-sonhos-narracao.txt --words voz/words.json --capa 34.3 --script SCRIPT.md --skill ../.claude/skills/desenho-animado --saida ../entregas
ffmpeg -i out/cidade/video.mp4 -i out/cidade/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest cidade-dos-sonhos.mp4
```
Obs.: `--scale 1.3333` dá 2559,9 px de altura e o Remotion recusa; use 4/3 com todas as casas.

## Revisão antes do render (o que ficou de propósito)
v3 (`out/cidade/rev4`): consertado o Caio raspando na coluna quando volta correndo (o esconderijo foi 25 cm pra trás) e
as câmeras perto demais (gancho, espelho, capa). Fica de propósito, além do que já estava na v2: a menina sentada no
banco (a perna encosta no assento), o Caio escondido atrás da coluna (cena 21), as pernas dele balançando na beira da
cama (cena 22, criança sentada não alcança o chão), os dois bonecos miniatura dentro da mesma bolha (cena 23) e a bolha
entrando pela borda de cima por um quadro.

v2:
`COMP=CidadeSonhos node scripts/revisao.mjs out/rev`. Consertado: figurantes atravessando as árvores da calçada (desviam),
dois figurantes se atravessando na mesma faixa, a porta passando pelo Caio (ele só aparece com a porta aberta), bonecos
parados nas cenas 7, 8, 11, 15, 16 e 17 (balanço de cabeça). Fica de propósito: o Caio deitado debaixo do cobertor
(cena 3), escondido atrás da coluna (cena 7), a mão dele no batente da porta (cena 12) e os dois bonecos miniatura
entrando na mesma bolha (cena 18).
A narração do ElevenLabs começa falando no segundo 0; a versão antiga do encaixa.py pulava o "Nessa cidade". Consertado.
