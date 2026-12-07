# Menor a cada risada — short 3D de 60 s (v3)

História do usuário: "Nessa cidade, toda vez que alguém ri de você, você fica um centímetro menor". O Léo tem 30 cm
porque o Bruno, o valentão da escola, sempre ria dele. No teste de incêndio o Bruno fica preso no laboratório quente;
só o Léo cabe no cano de ventilação; ele não consegue abrir a porta, então conta piadas (a regra fala de rir DE você,
não de rir COM você), os dois riem, o Léo cresce, os dois abrem a porta juntos, e o Bruno vira o melhor amigo dele.
É ficção, então não tem fato pesquisado. Os nomes Léo e Bruno foram escolhidos por mim.

## Roteiro (narração: voz do ElevenLabs do usuário, encaixada com voz/encaixa.py; o vídeo foi cronometrado nela)
| s | fala | cena |
|---|---|---|
| 0,21 | Nessa cidade, toda vez que alguém ri de você, você fica um centímetro menor. | a cidade de casas pastel com a escola amarela; na rua um homem escorrega na casca de banana, duas crianças riem e ele encolhe duas vezes |
| 5,16 | Por isso o Léo tinha só trinta centímetros. | o Léo do lado de uma mochila maior que ele; crianças gigantes passando atrás |
| 7,65 | Culpa do Bruno, o valentão da escola, que sempre achava um motivo pra rir dele. | o Bruno chega visto de baixo (da altura do Léo), cruza os braços; depois aponta e ri, e o Léo encolhe aos pulinhos |
| 12,00 | Até o dia do teste de incêndio. | a escola por fora, crianças entrando, a professora na porta |
| 14,04 | O alarme tocou, a porta do laboratório emperrou, e o Bruno ficou preso lá dentro. | o sino vermelho tocando; todo mundo corre; a porta bate e emperra; o Bruno empurra por dentro |
| 18,57 | E a sala estava esquentando. | o termômetro subindo, o aquecedor ficando vermelho, o Bruno suando e se abanando |
| 20,72 | Ninguém cabia nos canos. Só o Léo. | um menino tenta enfiar a cabeça na boca do cano; a professora segura o Léo na mão e ele entra |
| 23,19 | Ele entrou pela ventilação e caiu do lado do Bruno. | o Léo andando abaixado dentro do cano; a grade do teto cai e ele cai do lado do Bruno |
| 26,24 | Mas com trinta centímetros, ele não movia aquela porta. | o Léo empurra a porta com toda a força e escorrega sentado |
| 30,10 | Foi aí que o Léo lembrou de um detalhe. | a lâmpada da ideia |
| 32,26 | A regra fala de quando riem de você. Não fala de quando riem com você. | duas bolhas: o Bruno apontando e o Léo encolhendo; os dois rindo juntos e o Léo crescendo (a primeira estoura no "com") |
| 36,54 | Então ele contou a piada mais boba que sabia. | o Léo falando e gesticulando; o Bruno de braços cruzados, segurando a risada |
| 39,61 | O Bruno riu. O Léo riu junto. E cresceu um centímetro. | o Bruno explode de rir, o Léo ri junto e cresce com brilho |
| 43,19 | Cento e vinte piadas depois, ele já tinha o tamanho do Bruno. | o Léo cresce em 14 pulinhos, o relógio gira, o Bruno levanta; os dois do mesmo tamanho |
| 46,77 | E os dois juntos empurraram a porta. | os dois empurram; a porta cede e abre de uma vez no corredor; todo mundo comemora |
| 49,45 | Depois daquele dia, ninguém mais riu de ninguém naquela escola. | no pátio um menino tropeça com a bandeja; ninguém ri; o Bruno e o Léo ajudam ele a levantar |
| 53,13 | Só com. | o menino ri e todo mundo ri junto |
| 53,99 | E o Bruno virou o melhor amigo do Léo. | os dois andando pro portão rindo, "toca aqui"; a câmera sobe até a cidade (60 s) |

## Arquivos
- `../roteiros/menor-a-cada-risada-narracao.txt`: o texto mandado pro ElevenLabs.
- `voz/encolhe/voice_guia.wav` + `words_guia.json`: voz-guia Piper (`voz/voz_guia.py`).
- `voz/encolhe/elevenlabs.mp3`: a narração do usuário (61,1 s). `voz/encaixa.py` cortou os silêncios, achou 25 trechos e
  pôs cada um no tempo da voz-guia → `voice_el.wav` + `words.json` (fala termina em 56,1 s). As cenas foram
  cronometradas direto nesses tempos.
- `src/videos/encolhe/scene.ts`: três lugares num mundo só (cidade e escola na origem, corredor + laboratório em
  x = 1000, cano em x = 2000), 26 cenas, câmera, foco e desfoque.
- `src/videos/encolhe/chars.ts`: bonecos (rosto novo "puff", segurando a risada; pose `floor`, sentado no chão).
- `src/videos/encolhe/Encolhe.tsx`: composição `MenorACadaRisada`, com a revisão ligada; cor quente no laboratório.
- `audio/encolhe_som.py`: trilha original, efeitos (encolher, crescer, alarme, porta, risadas sintetizadas) e mix.
- `redes/menor-a-cada-risada.md`: textos pra postar.

## Como refazer
```
python voz/encaixa.py voz/encolhe/elevenlabs.mp3 ../roteiros/menor-a-cada-risada-narracao.txt voz/encolhe/words_guia.json voz/encolhe --dur 60
COMP=MenorACadaRisada node scripts/revisao.mjs out/encolhe/rev 1
COMP=MenorACadaRisada node scripts/bridge-stills.mjs out/encolhe/s_ 43,123,200,269,336,400 0.4
python audio/encolhe_som.py voz/encolhe/voice_el.wav voz/encolhe/words.json out/encolhe/
TMPDIR=<pasta com espaço> bash scripts/render3.sh MenorACadaRisada out/encolhe 1800
ffmpeg -i out/encolhe/video.mp4 -i out/encolhe/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -shortest ../videos/menor-a-cada-risada.mp4
python scripts/pacote.py --nome menor-a-cada-risada --video ../videos/menor-a-cada-risada.mp4 --redes redes/menor-a-cada-risada.md --roteiro ../roteiros/menor-a-cada-risada-narracao.txt --words voz/encolhe/words.json --capa 44.6 --script SCRIPT-menor-a-cada-risada.md --skill ../.claude/skills/desenho-animado --saida ../entregas
```

## Revisão antes do render
Primeira passada: 41 avisos. Consertado: o Bruno com a mão dentro da porta (cenas 9 e 22) e a cabeça dos dois na porta
cedendo; a mão do menino na parede do cano; a cabeça do Léo batendo no alto da boca do cano e no teto quando cai; os
braços do Léo no batente ao sair; a câmera dentro dos armários do corredor; o homem da banana parado; pé enterrado de
quem senta no chão (pose nova `floor`). Também, pelas fotos: enquadramentos das cenas 2, 3, 4, 5, 10, 11, 12, 18, 19 e 22
(o quadro em pé é estreito), alarme estourando tudo de rosa, chão do cano em pé.
Fica de propósito: o Léo em pé na mão da professora (cena 12, "flutuando"); o Bruno atrás da parede/janela da porta
(cenas 8 e 23, ele está dentro do laboratório); câmera perto da cabeça do Léo nos closes (ele tem 30 cm); crianças do
fundo saindo do quadro.

## Versão 2: desfoque mais leve
O usuário achou o desfoque exagerado, principalmente no começo. Agora o gancho (até 12 s) e os planos abertos ficam sem
desfoque, os planos médios com 3 px e os closes com no máximo 5 px (antes 9-16), com `maxCoC` 8 e `nearScale` 0,6
(antes 24 e 1,2). A regra foi pra skill (SKILL.md, "Desfoque leve") e pra todos os exemplos.

## Versão 3: regras atuais da série
- Roteiro com 155 palavras (ritmo 10 % mais calmo): tirei "só" ("Por isso o Léo tinha trinta centímetros."), o fim
  de "Culpa do Bruno, o valentão da escola." e "já"; a última fala virou "Se você gostou da história, comenta
  centímetro." (no lugar de "E o Bruno virou o melhor amigo do Léo.").
- Gancho (0-1,6 s): close do Léo levando um susto e encolhendo, enchendo a tela, com o título "E se RIR de você / te
  encolhesse?" escrito em cima. Depois o vídeo segue pela cena da rua.
- "Comenta CENTÍMETRO" escrito na imagem final (55,55 s), com arpejo de glock no som.
- As cenas continuam cronometradas na voz da v2: `src/videos/encolhe/warp.ts` (gerado por `scripts/warp_gen.py`) leva o
  tempo real da voz nova pro tempo da coreografia, uma âncora por palavra igual, e nunca mais rápido que 1,35x.
- Fundo nunca preto: as bocas do cano e as partes escuras viraram roxo escuro (#4a3f62).
- Capa feita: composição `MenorACadaRisadaCapa` ("ELE TEM / 30 CM?!", o Léo em choque, o Bruno rindo atrás).

| s | começa a frase |
|---|---|
| 0,25 | Nessa cidade, toda vez que alguém ri de você… |
| 5,12 | Por isso o Léo tinha trinta centímetros. |
| 7,49 | Culpa do Bruno, o valentão da escola. |
| 10,44 | Até o dia do teste de incêndio… |
| 29,83 | Aí ele lembrou de um detalhe. |
| 31,83 | A regra fala de quando riem de você. Não com você. |
| 53,08 | Só… |
| 54,18 | Se você gostou da história, comenta centímetro. |

```
python voz/voz_guia.py <modelo pt_BR-faber-medium> ../roteiros/menor-a-cada-risada-narracao.txt voz/encolhe/v3 --dur 60 --pausa 0.55 --pausa-bloco 1.0
python scripts/warp_gen.py voz/encolhe/v3/words_guia.json voz/encolhe/words_coreo.json voz/encolhe/v3/warp.json src/videos/encolhe/warp.ts --ancora "Se=53.99" --gancho 1.6=2.2
python voz/encaixa.py <mp3 do ElevenLabs> ../roteiros/menor-a-cada-risada-narracao.txt voz/encolhe/v3/words_guia.json voz/encolhe/v3 --dur 60 --corta 0.85
cd audio && python encolhe_som.py ../voz/encolhe/v3/voice_el.wav ../voz/encolhe/v3/words.json ../out/encolhe/ && cd ..
bash scripts/render3.sh MenorACadaRisada out/encolhe 1800
npx remotion still src/index.ts MenorACadaRisadaCapa out/encolhe/capa.png --scale 1.3333333333 --browser-executable /usr/bin/google-chrome
```
Revisão (`out/encolhe/rev3`): fica de propósito o mesmo da v2, mais a porta estourando (quadros de impacto) e o chão
perto da câmera nos planos na altura do Léo (ele tem 30 cm).
