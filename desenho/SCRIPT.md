# Cidade dos Sonhos — short 3D de 40 s

História do usuário: "Nessa cidade, tudo que você sonha vira realidade por 24 horas".
É ficção, então não tem fato pesquisado. As piadas são da própria história (pão pela janela, dinossauro no prédio,
sorvete de jiló, relógio parado).

## Roteiro (narração, voz Piper pt_BR "faber", 1,05x)
| s | fala | cena |
|---|---|---|
| 0,25 | Nessa cidade, tudo que você sonha vira realidade. | praça com a torre do relógio; bolhas de sonho estouram em brilho no "realidade" |
| 3,08 | Mas só por vinte e quatro horas. | close do relógio: os ponteiros dão a volta do dia, o céu vai à noite e volta |
| 5,20 | O padeiro sonhou que voava, e passou o dia entregando pão pela janela. | padeiro voando na rua, joga a baguete na sacada |
| 8,86 | A dona Cida sonhou com um dinossauro, e o prédio inteiro teve que levar ele pra passear. | dino lambe a dona Cida; os vizinhos seguram a guia |
| 13,48 | O Léo sonhou que chovia sorvete. | chove sorvete verde na praça |
| 15,24 | Por sorte, ele tava com fome. | a bola cai certinho na casquinha |
| 17,01 | Por azar, era sorvete de jiló. | cara de "eca" + trombone triste |
| 18,87 | Até que uma noite, o seu Tião, o relojoeiro da praça, sonhou que o relógio da torre parava. | noite; seu Tião dormindo na cadeira de balanço |
| 24,00 | E parou. | os ponteiros travam com um TUNC; a música corta |
| 24,95 | Sabe o que isso quer dizer? | manhã; seu Tião coça a cabeça olhando a torre |
| 26,25 | Se o relógio não anda, as vinte e quatro horas nunca acabam. | ponteiro tremendo sem sair do lugar; seu Tião entende e ri |
| 29,65 | Agora o padeiro voa pra sempre, o dinossauro virou morador, e o Léo continua comendo jiló. | pôr do sol: padeiro voando, dino na janela do prédio, Léo no banco |
| 34,39 | E é por isso que ninguém nunca vai embora dessa cidade. | todo mundo acenando; a câmera sobe e mostra a cidade |

## Arquivos
- `voz/tts.py`: gera `voice_raw.wav` e `words.json` (tempo de cada palavra estimado por sílabas dentro de cada frase).
- `src/videos/cidade/scene.ts`: mundo, bonecos, coreografia, câmera, foco e desfoque por cena.
- `src/videos/cidade/chars.ts`: bonecos 3D (cópia do Santos Dumont + chapéu de cozinheiro, touca de dormir, óculos,
  avental, rostos "eca", "dormindo" e "preocupado", pose sentada e voando, cabeça que vira).
- `src/videos/cidade/Cidade.tsx`: composição `CidadeSonhos` (contorno → lente → bloom → tone map → cor).
- `audio/cidade_som.py`: trilha original + efeitos + mix (48 kHz, 40,000 s).

## Como refazer
```
python voz/tts.py <pasta do modelo pt_BR-faber-medium> voz
python audio/cidade_som.py voz/voice_raw.wav voz/words.json out/cidade/
npx remotion render src/index.ts CidadeSonhos out/cidade/video.mp4 --codec h264 --crf 16 --scale 1.3333333333333333 --gl=angle
ffmpeg -i out/cidade/video.mp4 -i out/cidade/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest cidade-dos-sonhos.mp4
```
Obs.: `--scale 1.3333` dá 2559,9 px de altura e o Remotion recusa; use 4/3 com todas as casas.
