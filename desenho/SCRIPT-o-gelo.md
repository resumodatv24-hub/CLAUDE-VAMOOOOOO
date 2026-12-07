# O Gelo — short 3D de 60 s

História do usuário: "Nessa cidade, toda vez que alguém espirra, o tempo para por 10 segundos, menos pra quem
espirrou". Por isso espirrar é proibido. O Tito é alérgico a tudo e vive espirrando, ninguém gosta dele, e o Rafa, o
valentão da escola, chama ele de Gelo. Um dia a bola do Rafa vai pra rua e um caminhão vem; o Tito espirra, vê a cena
com tudo parado, corre e puxa o Rafa pra calçada. Quando o tempo volta, todo mundo entende e aplaude. Agora, quando
ele espirra, todo mundo diz "saúde", e o Rafa até dá flores pra ele de brincadeira (e ele espirra).
É ficção, então não tem fato pesquisado. Os nomes Tito e Rafa foram escolhidos por mim.

**Título** (escrito no primeiro quadro; 30 caracteres): E se ESPIRRAR parasse o tempo?
**Comenta:** SAÚDE (falado e escrito no fim, 56,9 s).
**Capa:** "SÓ 10 / SEGUNDOS?!" (o `title.py` deu 100/100 pro par: título e capa sem palavra repetida).

## Roteiro (narração: voz do ElevenLabs do usuário, 153 palavras, encaixada com voz/encaixa.py)
| s | fala | cena |
|---|---|---|
| 0,00 | (gancho, 1,6 s) | close do Tito em choque, o mundo congelado em volta (cinza e frio, só ele colorido), título em cima |
| 0,16 | Nessa cidade, toda vez que alguém espirra, o tempo para por dez segundos. | rua de lojas; um homem espirra e a rua inteira congela (pombos no ar, menino do sorvete, carros) |
| 5,00 | Menos pra quem espirrou. | o homem, o único colorido, anda e dá tchauzinho pra moça parada |
| 6,40 | Por isso, espirrar é proibido. | a placa de "proibido espirrar" |
| 8,68 | Mas o Tito é alérgico a tudo. Poeira, gato, perfume, flor. | o Tito (nariz vermelho) passando pela vassoura, pelo gato, pelo perfume, pela flor |
| 14,00 | Cada espirro dele congelava a cidade inteira. | ele espirra; a câmera sobe e a onda de gelo cobre a cidade |
| 16,61 | Por isso, ninguém gostava dele. | todo mundo olhando torto pra ele |
| 18,42 | Na escola, o Rafa, o valentão, chamava ele de Gelo. | o pátio da escola; o Rafa (boné) apontando |
| 22,05 | E todo mundo ria. | as crianças rindo em volta |
| 23,02 | Um dia, a bola do Rafa foi pra rua. Ele correu pra buscar. | o chute, a bola quicando pelo portão, o Rafa correndo pra rua |
| 26,77 | Nessa hora, o Tito espirrou. Tudo parou. E aí ele viu. | o Tito espirra no portão; tudo congela; ele olha |
| 31,02 | Um caminhão, a dois metros do Rafa. | o caminhão parado a dois metros do Rafa, que está abaixado pegando a bola |
| 33,63 | O Tito correu. Agarrou o Rafa e puxou ele pra calçada. | ele corre no mundo parado, agarra o Rafa e puxa |
| 38,47 | Quando o tempo voltou, o caminhão passou direto. | a cor volta; o caminhão passa buzinando onde o Rafa estava |
| 40,92 | E todo mundo entendeu. A escola inteira aplaudiu o Tito. | as crianças no portão entendem e aplaudem |
| 44,86 | Agora, ninguém mais zoa ele. | cumprimentos, "toca aqui" |
| 46,98 | Quando ele espirra e o tempo volta, todo mundo diz: saúde. | ele espirra; congela; quando volta, todo mundo grita "saúde" |
| 50,93 | O Rafa até deu flores pra ele. De brincadeira. | o Rafa entrega o buquê, rindo |
| 53,80 | E o Tito espirrou. | ele espirra no buquê; tudo congela de novo |
| 55,32 | Se você gostou da história, comenta saúde. | a câmera sobe pelo pátio congelado; "Comenta SAÚDE" na tela |

## Como funciona o "tempo parado"
- `scene.ts`: `SNEEZES` (o "TCHIM" de cada espirro) e `FREEZES` ([início, fim, ...] de cada congelamento, em tempo da
  coreografia). `tw(t)` é o relógio do mundo: ele não anda durante um congelamento, então tudo que usa `tw` fica
  parado (pombos, carros, bola, caminhão, gente), e quem espirrou (`sneezer(t)`) continua usando `t` e anda.
- `Gelo.tsx`: `FreezeEffect` no fim do acabamento tira a cor, esfria o tom e põe uma vinheta de geada, com peso
  `frozenK(t)` (rampa curta). Quem espirrou fica colorido por uma máscara: o mundo é desenhado preto num alvo de 1/3
  do tamanho (com a camada `NOINK` desligada, senão as gotinhas viram quadrados), e o boneco de quem espirrou é
  desenhado branco por cima numa cena separada (`mats.solo`) e depois volta pro lugar.
- Som (`audio/gelo_som.py`): cada espirro é um "ahh… TCHIM!" sintetizado; no congelamento, tic-tac travando, "shing"
  de gelo descendo e sopro ao contrário; o ambiente da cidade e a trilha somem (uns 15 dB mais baixos) e fica só um
  brilho frio; quando volta, um "fuuup" e tudo continua. O caminhão vem roncando, para no gelo e passa buzinando
  quando o tempo volta. As crianças dizem "saúde" (vozes sintetizadas, "sa-ÚDE!").

## Arquivos
- `../roteiros/o-gelo-narracao.txt`: o texto mandado pro ElevenLabs.
- `voz/gelo/voice_guia.wav` + `words_guia.json`: voz-guia Piper (`--vel 0.95`); as cenas foram cronometradas nela.
- `voz/gelo/elevenlabs.mp3`: a narração do usuário (62,5 s). `voz/encaixa.py` cortou 85 % de cada silêncio e encaixou
  → `voice_el.wav` + `words.json` (fala termina em 57,8 s).
- `src/videos/gelo/warp.ts` + `voz/gelo/warp.json`: tempo real da voz → tempo da coreografia (115 âncoras).
- `src/videos/gelo/scene.ts`: a cidade (rua de lojas, escola com portão e pátio, a rua do caminhão), 24 cenas,
  câmera, foco e desfoque. `chars.ts`: rostos novos "ahh", "sneeze", "angry" e o nariz vermelho (`Look.nose`).
- `src/videos/gelo/Gelo.tsx`: composições `OGelo` e `OGeloCapa`, com a revisão ligada.
- `audio/gelo_som.py`: trilha original, efeitos e mix. `redes/o-gelo.md`: textos pra postar.

## Como refazer
```
python voz/voz_guia.py <modelo pt_BR-faber-medium> ../roteiros/o-gelo-narracao.txt voz/gelo --dur 60 --vel 0.95
python voz/encaixa.py voz/gelo/elevenlabs.mp3 ../roteiros/o-gelo-narracao.txt voz/gelo/words_guia.json voz/gelo --dur 60
python scripts/warp_gen.py voz/gelo/words.json voz/gelo/words_guia.json voz/gelo/warp.json src/videos/gelo/warp.ts --dur 60 --gancho 1.6=1.6
COMP=OGelo node scripts/revisao.mjs out/gelo/rev
cd audio && python gelo_som.py ../voz/gelo/voice_el.wav ../voz/gelo/words.json ../out/gelo/ && cd ..
bash scripts/render3.sh OGelo out/gelo 1800
python scripts/legenda.py out/gelo/video.mp4 out/gelo/mix.wav voz/gelo/words.json ../roteiros/o-gelo-narracao.txt ../videos/o-gelo.mp4 --fim 56.9
npx remotion still src/index.ts OGeloCapa out/gelo/capa.png --scale 1.3333333333 --browser-executable /usr/bin/google-chrome
```

## Revisão antes do render
Consertado pelas passadas automáticas e pelas fotos: câmera do gancho dentro do nariz; quadrados cinza em volta das
gotinhas na máscara; parede clara da onda de gelo; vitrines lisas (prateleiras pintadas); o homem saindo do quadro;
a câmera atravessando um carro (cena 7) e passando rente a poste; pedestre dentro do poste; criança tapando a câmera
(cena 9); o Tito de costas (10, 22, 23); caminhão e puxão mal enquadrados (15-17); crianças dentro da moita, do banco,
do portão e da pilastra; o Tito por cima do Rafa; a bola passando pela cabeça das crianças (21); o buquê que parecia
sorvete (agora com cabos, pétalas e folhas); o buquê entrando na cabeça do Tito no espirro final; a câmera final
raspando nos dois; o Tito parado nas cenas 9, 17, 19 e 24.

Fica de propósito (último `out/gelo/rev/revisao.md`):
- **parado:** quem está congelado (a moça, o menino do sorvete, a florista, o varredor, o Rafa abaixado diante do
  caminhão, e todo mundo no congelamento final). É a regra da cidade.
- **tapado:** o caminhão passando na frente do Tito e do Rafa (cena 17, 0,3 s) e um pombo parado no ar na frente da
  moça do perfume (cena 7, plano aéreo); a moça atrás da placa por 0,1 s (cena 4).
- **cabeça-cortada:** gente na borda do quadro por 1-3 quadros enquanto a câmera anda.
- Depois do render: no gancho e na capa o rosto enche a tela e a sombra do sol (caixa de 12 m) virava quadradinhos e
  as mãos levantadas jogavam manchas no rosto. No `gancho()` a caixa da sombra fica em 1,3 m em volta da cabeça, o sol
  vem pela frente e de cima, e o nariz não joga sombra (virava mancha no queixo). Só os 48 quadros do gancho foram
  renderizados de novo.
- Na conferência do primeiro render apareceram manchas marrons no rosto em vários planos (portão, pátio, "saúde",
  flores): a sombra do cabelo, do nariz e dos braços caindo na cabeça. Agora a pele da cabeça não recebe sombra e o
  nariz não faz sombra (`chars.ts`); o vídeo inteiro foi renderizado de novo.
- A bola congelada do pátio passava rente à câmera num quadro da cena 24: mudei a bola de lugar depois da última
  passada.
