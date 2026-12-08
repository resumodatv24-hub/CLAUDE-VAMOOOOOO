# O Portal — short 3D de 60 s

História do usuário: nessa cidade, uma vez na vida você ouve sussurros chamando seu nome, e um portal aparece na sua
frente. Dá pra entrar ou fugir, e quem entra nunca volta. Um dia o protagonista chuta a bola longe demais, o amigo vai
buscar, o portal aparece pra ele, ele tenta fugir, tropeça no cadarço e cai de costas lá dentro. O protagonista se
sente culpado e promete: quando o portal dele vier, vai buscar o amigo. Quando vem, ele escreve uma carta pra mãe e
entra. Do outro lado é a mesma cidade, perfeita, com todo mundo que já entrou: ninguém briga, nada falta, e por isso
ninguém volta. O amigo está lá jogando bola e só dá uma carta pra mãe dele. O protagonista faz o impensável: volta, e
entrega a carta. Agora ele entende o portal e sabe onde quer ficar, porque ainda tem gente esperando ele.
É ficção, então não tem fato pesquisado. A história foi organizada pelo agente `roteirista` (`PLANO-o-portal.md`).
O nome Juca foi escolhido por mim; o Pipo e a Mãe (Clara) são do elenco pronto; a mãe do Pipo, a moça da regra, o
padeiro e os meninos do sorvete são figurantes. Tudo acontece na cidade pronta (bairro, campo, casa, praça).

**Título** (escrito no primeiro quadro; 33 caracteres): E se um PORTAL chamasse seu nome?
**Comenta:** CARTA (falado e escrito no fim, 57,1 s).
**Capa:** "NINGUÉM / VOLTA?!" (o `title.py` deu 100/100 pro par: título e capa sem palavra repetida).

## Roteiro (narração: voz do ElevenLabs do usuário, 153 palavras, encaixada com voz/encaixa.py)
| s | fala | cena |
|---|---|---|
| 0,00 | (gancho, 1,6 s) | close do Juca de noite, em choque, com a luz roxa dos sussurros; título em cima |
| 0,08 | Nessa cidade, uma vez na vida, você ouve sussurros chamando seu nome. | aérea do bairro descendo até uma moça na calçada; ela para e olha em volta (bolinhas roxas girando na cabeça) |
| 5,02 | E um portal aparece. | o portal abre na frente dela (espiral roxa e azul, faíscas) |
| 6,29 | Ou você entra, ou foge. | ela estica a mão, encantada... e foge correndo |
| 8,00 | Quem entra nunca volta. | o portal fecha; corte pro mural de fotos com flores e velas; o Juca encosta numa foto |
| 9,78 | O Juca e o Pipo jogavam bola. | o campo: os dois tocando bola |
| 12,43 | O Juca chutou longe demais. | o chutão: a bola passa por cima do Pipo até a arquibancada; o Juca põe a mão na cabeça |
| 14,24 | O Pipo foi buscar, e ouviu o próprio nome. | o Pipo corre até a bola, abaixa e congela (os sussurros) |
| 16,83 | Fugiu, tropeçou no cadarço, e caiu de costas no portal. | o portal abre atrás dele; ele corre; close: o pé pisa no cadarço solto; ele cai de costas pra dentro; clarão; o portal fecha e sobra a bola |
| 20,63 | O Juca se sentiu culpado. | o Juca chega correndo e pega a bola |
| 22,61 | E prometeu: quando o meu portal vier, eu busco ele. | o quarto de tardinha: ele segura a bola, olha pra cima e ergue a bola decidido |
| 26,19 | Uma noite, os sussurros chamaram o Juca. | de noite, sentado no pé da cama; os sussurros; a luz roxa enche o quarto |
| 29,41 | Escreveu uma carta pra mãe. | na escrivaninha, chorando, escreve; dobra e deixa o envelope com coração na mesa |
| 30,75 | E entrou. | o quintal de noite: de costas, ele entra no portal; clarão |
| 31,66 | Do outro lado, a mesma cidade, com todos que entraram. | a mesma praça, dourada, céu rosa; ele sai do portal e olha em volta; gente acenando |
| 35,15 | Só que perfeita. | a fonte com um anel de flores |
| 36,51 | Ninguém briga. Nada falta. | dois meninos dividem o sorvete; o padeiro dá pão |
| 38,55 | Por isso ninguém volta. Ninguém quer. | o Juca olha pro portal dele encolhendo devagar |
| 41,20 | O Pipo estava lá, jogando bola. | o Pipo fazendo embaixadinha; vê o Juca e acena |
| 43,41 | Só deu uma carta: entrega pra minha mãe. | o Pipo balança a cabeça e dá o envelope |
| 46,02 | O Juca fez o que ninguém nunca fez. | ele corre pro portal pequeno; todo mundo em choque |
| 48,63 | Voltou. | pula no portal; clarão; cai no quintal de casa, de manhã |
| 49,53 | E entregou a carta. | na porta da casa do Pipo, a mãe dele pega a carta e aperta no peito, chorando |
| 51,27 | Agora ele entende o portal. | na calçada, ele olha o portal pequeno no quintal |
| 53,20 | E sabe onde quer ficar. | vira pra casa |
| 54,74 | Aqui ainda tem gente esperando ele. | a Mãe sai pela porta com a carta dele; ele corre e abraça; o portal fecha |
| 57,09 | Comenta carta. | a câmera sobe; "Comenta CARTA" na tela |

## Como funciona
- **O portal** (`scene.ts`, classe `Portal`): um disco num shader com espiral roxa e azul girando, centro lilás
  claro e borda brilhante (nunca preto; cores fixas do GLSL passam por `L()`), um anel que brilha no bloom, 12
  faíscas girando em volta e uma luz roxa (`PointLight`). Abre com `back()` (passa um pouco e volta) e fecha
  encolhendo. **Atravessar:** o disco é opaco, então a parte do corpo que já passou some atrás dele pra câmera que está
  do lado de cá; quando o boneco passa inteiro, ele é escondido. Um clarão branco-lilás (`FLASHES`, em `Portal.tsx`)
  cobre o momento: 19,1 s (o Pipo), 31,55 s (o Juca entra) e 48,6 s (o Juca volta). O disco fica **fora** da
  camada `NOINK`: assim ele tapa também o contorno preto do pedaço que já passou (sem ele, aparecia um contorno
  fantasma do boneco por cima do disco).
- **Os sussurros**: 7 bolinhas roxas em espiral girando em volta da cabeça de quem é chamado (a moça, o Pipo, o
  Juca). No som, ar soprado com formantes de vogal, em sílabas, girando de um lado pro outro, com eco grande.
- **O cadarço**: dois tubinhos brancos presos no pé direito do Pipo (só no campo; do outro lado ele está amarrado).
  No close dos pés (cena 9) entra outro cadarço, no mundo (`laco`, refeito a cada quadro): o Pipo corre até 18,0 s
  (`TS`) e para com o pé esquerdo na frente, pisando na ponta; o cadarço sai do tênis direito, estica pelo chão até
  debaixo do pé esquerdo e a perna direita dá puxões. Câmera de lado, rente ao chão.
- **As luzes**: dia, tardinha (o quarto), noite (azul-arroxeado, nunca preto, com a luz roxa do portal), o outro lado
  (dourado, céu rosa, flores em volta da fonte) e manhã. Muda o céu, a neblina, a luz do céu e do sol.
- **A carta**: dois envelopes com coração (a do Juca pra mãe dele, a do Pipo pra mãe dele), sempre na mão de alguém
  ou na mesa.
- Som (`audio/portal_som.py`): sussurros, portal (abre com "vuum" subindo, zumbido enquanto está aberto, fecha com
  "plim"), clarão com grave e brilho, a bola (chute, quique), o cadarço esticando, o "uôôô" do Pipo caindo, grilos de
  noite, lápis e papel, a fonte, passarinhos e gente rindo do outro lado. A trilha é mistério (menor) na regra,
  brincadeira no campo, tensão que para seco no tropeção, caixinha de música triste na culpa e na noite, dourada e
  cheia de brilho do outro lado, corrida no pulo e um acorde cheio no abraço.

## Arquivos
- `../roteiros/o-portal-narracao.txt`: o texto mandado pro ElevenLabs.
- `PLANO-o-portal.md`: o plano do agente roteirista.
- `voz/portal/voice_guia.wav` + `words_guia.json`: voz-guia Piper (`--vel 1.03`).
- `voz/portal/elevenlabs.mp3`: a narração do usuário (64,1 s). `voz/encaixa.py` cortou 85 % de cada silêncio →
  `voice_el.wav` + `words.json` (fala termina em 57,9 s). As cenas foram cronometradas direto nessas palavras.
- `src/videos/portal/scene.ts`: 28 cenas, câmera, foco, desfoque, o portal, as luzes.
- `src/videos/portal/Portal.tsx`: composições `OPortal` e `OPortalCapa`, com a revisão ligada e os clarões.
- `audio/portal_som.py`: trilha original, efeitos e mix. `redes/o-portal.md`: textos pra postar.

## Como refazer
```
python voz/encaixa.py voz/portal/elevenlabs.mp3 ../roteiros/o-portal-narracao.txt voz/portal/words_guia.json voz/portal --dur 60
COMP=OPortal node scripts/revisao.mjs out/portal/rev
cd audio && python portal_som.py ../voz/portal/voice_el.wav ../voz/portal/words.json ../out/portal/ && cd ..
bash scripts/render3.sh OPortal out/portal 1800
python scripts/legenda.py out/portal/video.mp4 out/portal/mix.wav voz/portal/words.json ../roteiros/o-portal-narracao.txt ../videos/o-portal.mp4 --fim 57.09
npx remotion still src/index.ts OPortalCapa out/portal/capa.png --scale 1.3333333333 --browser-executable /usr/bin/google-chrome
```

## Revisão antes do render
Consertado nas fotos e nas passadas automáticas (`out/portal/rev1`, `rev2`, `rev3`) e nas duas passadas do agente
revisor (`out/portal/agente/relatorio.md`):
- o agente achou 12 problemas antes do render, todos consertados: os sapatos do Pipo boiando no disco (clarão mais
  cedo, 19,1 s), o contorno fantasma do Juca por cima do disco (disco fora do `NOINK`, clarão 31,55 s), o tropeço que
  não aparecia (cadarço no mundo, pé pisando nele), o Juca escrevendo no ar (mão na mesa, papel debaixo dela), o chão
  do campo piscando (campo a 8 mm e grama a 2 mm do chão em `cidade.ts`, `cam.near` 0,15), a bola tapando o rosto na
  promessa, o Pipo de costas quando o Juca chega, e as câmeras das cenas 2, 5, 22, 25 e 27;
- enquadramento: a moça e o portal na mesma foto (cena 2), o Juca no mural, o Pipo de frente quando ouve o nome, a
  cama (cabeça cortada), a escrivaninha (de frente pro rosto), a fonte sem o portal na frente, os meninos do sorvete,
  o padeiro, o Pipo e o Juca juntos na conversa, o pouso no quintal, a calçada (o portal ao lado do Juca, não atrás);
- as pernas do Juca atravessando o assento da cadeira (ele senta mais pra frente);
- a câmera raspando na janela (escrivaninha) e no chão (close dos pés);
- a mão dentro da bola: na promessa ele segura com as duas mãos; o Pipo leva a bola embaixo da mão;
- o Juca colado na câmera no quintal (começa mais longe);
- o abraço de costas e tapado pela caixa de correio: câmera nova na calçada, os dois virados três-quartos pra ela, e
  o abraço balança (tapinha nas costas, cabeça mexendo);
- gente parada: o Pipo no campo, o Juca na promessa e na conversa.

Fica de propósito (último `out/portal/rev3/revisao.md`):
- **"dentro de portal"** (o Pipo em 19,1 s; o Juca em 31,4-31,8 s e 32,5 s): é a travessia; o disco esconde o que já
  passou e o clarão cobre;
- **mão dentro de** cesta, sorvete, pão, carta e bola: estão segurando;
- **flutuando**: o Juca sentado no pé da cama (gancho e cena 13) e na cadeira da escrivaninha (cena 14), pés
  balançando sem alcançar o chão;
- **"cerca" em (0, 0, 0)** na cena 28: falso positivo conhecido (ele passa pelo portãozinho aberto em z = -3);
- **cabeça cortada** do Pipo no close dos pés (cena 9), do Juca de costas no ombro da cena 22 (a câmera olha o Pipo
  por cima do ombro dele) e de figurantes no fundo (cena 19);
- **a Mãe atrás da parede** no começo da cena 28: ela está saindo pela porta;
- **rosto atrás de poste** (a moça, 2 quadros na aérea) e **atrás do portal** (atravessando).
