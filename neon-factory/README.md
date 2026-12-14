# Neon Factory Zone: fase nova para o Sonic 3 A.I.R.

Uma fábrica abandonada à noite, com luzes neon. Este é um mod para o
**Sonic 3 A.I.R.** versão **26.03.28.0 (estável)** ou mais nova: funciona na
versão de Android/celular e na de PC. Os scripts foram conferidos contra o
código da 26.03.28.0 estável e da 26.08.15.0 de testes.

> **Situação: Parte C de 3: a fase completa, com 2 atos.**
> - **Ato 1** (96 x 12 chunks): rotas alta, média e baixa, 2 loops, esteiras
>   que trocam de sentido, os badniks **Faísca** e **Prensinha**, o corredor do
>   **Knuckles** e o mini Boss **Prensa-Mestra**.
> - Cena **"Empacotado!"**: depois dos resultados do Ato 1, o personagem corre
>   sozinho, cai num alçapão, uma garra o pega e o fecha numa caixa, e um
>   canhão atira a caixa para o Ato 2 (Start pula a cena).
> - **Ato 2** (70 x 16 chunks, mais vertical): começa com a caixa caindo do
>   céu e quebrando. No fim, o Boss **Eggman Neon Crusher** (nave oficial do
>   Eggman com uma garra magnética nova), a cápsula, os resultados e a volta ao
>   menu principal.
> - **Duas músicas originais** compostas por código ("Turno da Noite" no Ato 1 e
>   "Hora Extra" no Ato 2) e o letreiro "NEON FACTORY" com o ato certo.
>
> Partes A e B já foram testadas.

---

## 1. Instalar

1. Abra o Sonic 3 A.I.R. e vá em **Mods**. Use o botão que abre a pasta de mods
   (no Windows ela fica em `%APPDATA%\Sonic3AIR\mods`; no Android, use a opção
   do próprio menu Mods para abrir/importar a pasta).
2. Copie a pasta **`NeonFactoryZone`** inteira para essa pasta de mods.
   Se você baixou o `NeonFactoryZone.zip`, extraia ele lá dentro: tem que ficar
   `mods/NeonFactoryZone/mod.json`.
3. No jogo, em **Mods**, ative **Neon Factory Zone** e aplique.

## 2. Chegar na fase

### Pelo Act Select (o jeito normal)
Menu principal → **Extras → Act Select**. A **Neon Factory Zone** é a
**última zona** da lista (depois de Death Egg / Doomsday). Ela tem **2 atos**
(troque o ato como nas outras zonas; cada um tem a sua imagem de prévia).
Escolha o personagem e aperte Start.

### Modo de teste: a Hidden Palace vira a Neon Factory
Em **Opções → Mods → Neon Factory Zone**, ligue
**"Hidden Palace = Neon Factory (teste)"**. Com isso, *qualquer* entrada na
Hidden Palace (Act Select, Level Select ou jogo normal) carrega a Neon Factory.
Desligue para voltar a jogar a Hidden Palace original.

### Direto ao abrir o jogo (Dev Mode, para testes rápidos)
No `config.json` da pasta do jogo (onde fica o executável), deixe assim:

```
"StartPhase": "3",
"DevMode":
{
    "Enabled": "1",
    "LoadLevel": "0x1601",
    "UseCharacters": "1",
    ...
}
```

`UseCharacters`: 0 = Sonic & Tails, 1 = Sonic, 2 = Tails, 3 = Knuckles,
4 = Knuckles & Tails. Para isso funcionar, a opção de teste acima **tem que
estar ligada**; sem ela o jogo carrega a Hidden Palace original. Por esse
caminho a fase sempre começa no **Ato 1**; para ir direto ao Ato 2, use o
Act Select.

### A sequência da fase
1. Ato 1 → mini Boss → placa → resultados.
2. Cena "Empacotado!" (alçapão, garra, caixa, canhão). **Start** pula a cena.
3. Ato 2: a caixa cai do céu, quebra e o personagem pula para fora.
4. Boss → a nave foge → a cápsula desce voando → abra a cápsula → resultados →
   **volta ao menu principal**.

Pontos e vidas passam do Ato 1 para o Ato 2. Os starposts do Ato 1 não valem
no Ato 2.

---

## 3. Como o mod funciona (resumo técnico)

- A fase ocupa o **espaço da Hidden Palace Zone** (zona `0x16`, ato `0x1601`).
  Os scripts só trocam os dados quando a Neon Factory está ativa. Fora disso,
  a Hidden Palace original continua igual.
- Gráficos, layout e colisão ficam em `NeonFactoryZone/rawdata/*.bin`, no
  formato do próprio jogo (tiles 8x8, blocos 16x16, chunks 128x128, layout e
  tabela de colisão do Sonic & Knuckles). Eles são **gerados** pelo
  `ferramentas/build.py`; não edite os `.bin` à mão.
- O fundo é feito de 4 camadas PNG desenhadas como sprites (do mesmo jeito que
  a Death Egg Zone do S3AIR faz), por isso funciona em tela larga.
- O **Ato 2** usa o mesmo espaço `0x1601`. O mod guarda o ato numa variável
  própria (`nfz.ato`) e carrega os arquivos `nfz2_*.bin`. Para o jogo, a fase
  "aparece" como Ato 1 ou Ato 2 (`global.act.apparent`), e é isso que faz o
  letreiro, os resultados e a música mostrarem o ato certo.
- Música: `NeonFactoryZone/audio/` tem as duas músicas do mod
  (`nfz_musica_ato1.ogg`, `nfz_musica_ato2.ogg`, e as versões `_fast` para o
  tênis). Para trocar pela sua, veja `NeonFactoryZone/audio/LEIA-ME_musica.txt`.
  Se os arquivos faltarem, toca a Flying Battery (Ato 1 ou 2) no lugar, sem travar.
- Lutas: o tema oficial de mini Boss no Ato 1 e o de Boss no Ato 2.
- Todas as funções do jogo usadas pelos scripts existem nos scripts oficiais do
  S3AIR. Isso foi conferido com o compilador oficial de LemonScript
  (`ferramentas/verificador_lemon/`).

Arquivos dos scripts (`NeonFactoryZone/scripts/`):

| Arquivo | O que faz |
|---|---|
| `main.lemon` | ponto de entrada, inclui os outros |
| `nfz_estado.lemon` | liga/desliga a fase, opções do mod, entrada no Act Select |
| `nfz_carregamento.lemon` | carrega tiles, blocos, chunks, layout, colisão, paleta; troca a música |
| `nfz_tela.lemon` | limites da câmera, posição inicial, desenho do cenário e do fundo |
| `nfz_objetos.lemon` | objetos novos: esteira, botão, Faísca, Prensinha, parede quebrável e como eles são desenhados |
| `nfz_miniboss.lemon` | mini Boss Prensa-Mestra, placa de fim de ato, passagem para o Ato 2 |
| `nfz_cena.lemon` | cena "Empacotado!" (alçapão, garra, caixa, canhão) e a caixa que cai no começo do Ato 2 |
| `nfz_boss.lemon` | Boss Eggman Neon Crusher, cápsula e volta ao menu |
| `gerado/` | objetos e anéis de cada ato e os dados de cada ato (**gerados** pelo build) |

Os objetos novos usam IDs livres (`0xc0`..`0xc7`) numa cópia da tabela de
tipos de objeto da Hidden Palace, e são desenhados com os PNGs de
`NeonFactoryZone/sprites/` (gerados por `ferramentas/nfz/sprites.py`) pelo
mesmo gancho que o S3AIR usa para os sprites novos dos personagens
(`Standalone.onWriteToSpriteTable`).

---

## 4. Editar a fase

Tudo que você edita fica na pasta **`editor/`**. Depois de editar, rode o build:

```bash
cd neon-factory
pip install numpy pillow        # só na primeira vez
python3 ferramentas/build.py
```

O build mostra quantos tiles, blocos e chunks a fase usa, e avisa se passar
de algum limite do motor. Na primeira vez ele baixa 3 arquivos pequenos de
colisão do disassembly público do S3K para `ferramentas/cache/`. Eles servem
só para escolher as formas de colisão e não vão dentro do mod.

Cada ato tem seus arquivos: `editor/layout_nfz1.txt` + `editor/objetos_nfz1.txt`
(Ato 1), `layout_nfz2.txt` + `objetos_nfz2.txt` (Ato 2). O build acha
os atos sozinho e gera as imagens do Act Select de cada ato.

Depois do build, confira as imagens em **`preview/ato1/`** (uma pasta por ato):

- `fase.png`: a fase inteira remontada a partir dos `.bin` (o que o jogo vai
  desenhar), com objetos, anéis e posição inicial marcados;
- `colisao.png`: a colisão (verde = caminho 1, laranja = caminho 2,
  branco = os dois);
- `grade.png`: a grade de chunks com coordenadas, para ajudar a editar;
- `objetos.png`: as caixas reais dos objetos (verde = apoiado, vermelho =
  flutuando), as esteiras em azul com a seta do sentido e até onde cada
  Prensinha desce (linha rosa).

Para conferir se os `.bin` estão certos:
`python3 ferramentas/testes/verificar_binarios.py` (tem que terminar com `OK`).

Copie de novo a pasta `NeonFactoryZone` para a pasta de mods depois de cada
build. O jogo recarrega mods ao reabrir o menu Mods ou ao reiniciar.

### 4.1 Layout: `editor/layout_nfz1.txt`

Cada caractere entre `@mapa` e `@fim` é um **chunk de 128x128 pixels**.
A coluna N começa em x = N×128 e a linha N em y = N×128.

| Caractere | Peça |
|---|---|
| `.` | ar |
| `#` | bloco sólido |
| `/` `\` | rampa de 45° subindo / descendo (para a direita) |
| `(` `)` | rampa suave subindo: metade de baixo / metade de cima |
| `[` `]` | rampa suave descendo: metade de cima / metade de baixo |
| `_` | chão na metade da altura do chunk |
| `-` | plataforma fina, atravessável por baixo |
| `=` | viga fina sólida |
| `O` + `o` | loop: `O` no canto superior esquerdo de um quadrado 2x2, as outras 3 casas são `o`; precisa de chão (`#`) logo abaixo |

As peças foram feitas para encaixar: por exemplo, `()` sobe meio chunk de
cada vez, e `/` sobe um chunk inteiro. Limites: até 32 linhas; largura ×
altura até ~3800 chunks; até 255 chunks **diferentes**.

### 4.2 Objetos e anéis: `editor/objetos_nfz1.txt`

Uma linha por objeto: `tipo X Y [opções]`. O próprio arquivo explica tudo.
Resumo:

- **X**: `300`, `0x12c` ou `chunk:deslocamento` (ex.: `12:64` = 12×128+64).
- **Y**: um número, `chao` (procura o chão de cima para baixo) ou `chao@Y`
  (procura a partir da altura Y, útil quando há plataformas por cima).
  Com `chao`, o build já põe cada objeto na altura certa. `teto@Y` procura o
  teto para cima (para a Prensinha).
  Cuidado: embaixo de plataformas finas ou vigas, `chao` acha a plataforma.
  Para pôr algo no chão de baixo, use `chao@Y` com um Y abaixo da plataforma.
- Tipos: `inicio`, `inicio_knuckles`, `anel`, `aneis` (fileira),
  `circulo` (anéis em círculo, ex.: dentro do loop),
  `mola` (vermelha/`amarela`, `cima`/`baixo`/`direita`/`esquerda`),
  `monitor` (`vida`, `eggman`, `aneis`, `tenis`, `escudo_fogo`, `escudo_raio`,
  `escudo_bolha`, `invencivel`), `starpost`, `espinhos`.
- Objetos novos:

  | Linha | O que é |
  |---|---|
  | `esteira X chao 768 [esquerda]` | esteira rolante; X = meio; largura múltipla de 32. Empurra 2 px por quadro quem está em pé nela. O build divide esteiras longas em pedaços de 256 px. |
  | `botao X chao` | ao ser pisado, inverte **todas** as esteiras |
  | `faisca X chao [alcance=64]` | badnik: anda para os lados, pisca e solta um choque. Durante o choque não pode ser atacado. |
  | `prensinha X teto@Y` | badnik preso no teto: desce quando alguém passa embaixo (até 4 px do chão) |
  | `parede X chao` | parede de 32x128 que só o Knuckles (ou a forma Super) quebra empurrando |
  | `prensa_mestra X chao` | mini Boss; a arena é a última tela antes da parede à direita |
  | `eggman X chao` | Boss do Ato 2; mesma regra da arena |
  | `empacotadora X Y canhao=X2` | a cena "Empacotado!": X/Y = alçapão (em cima de um buraco de 1 chunk); a sala fica 128 a 384 px abaixo; a caixa fica 320 px à direita; o canhão fica em X2, embaixo de um poço aberto até o topo do mapa |

- Os "path swappers" dos loops são colocados sozinhos.

### 4.3 Cores e arte

- Cores do cenário: `PALETA_TERRENO` em `ferramentas/nfz/arte.py`. São 16 cores,
  cada canal de 0 a 7, como no Mega Drive; a cor 0 é transparente.
  O cenário usa as **linhas de paleta 2 e 3**. As linhas 0 (personagem) e 1
  (anéis, molas, explosões) são do próprio jogo e o mod não mexe nelas.
- Desenho do metal/vigas: `desenhar_terreno()` no mesmo arquivo.
- Fundo: `ferramentas/nfz/fundo.py` (4 camadas de 512 px que se repetem).
- Objetos novos (esteira, botão, badniks, parede, chefes, garra, caixa,
  canhão, letreiro "NEON FACTORY"): `ferramentas/nfz/sprites.py`.

### 4.4 Músicas

As duas músicas são compostas em código, em estilo FM de Mega Drive:

- `ferramentas/musica/partituras.py`: as notas (melodia, baixo, acordes,
  bateria). Cada parte tem 32 tempos; o formato é explicado no arquivo.
- `ferramentas/musica/sintetizador.py`: os "instrumentos".
- Para gerar de novo: `python3 ferramentas/musica/gerar_musica.py` (precisa de
  `numpy` e do `ffmpeg`). Ele grava os `.ogg`, o `audio_replacements.json` com
  o ponto de loop e uma imagem da onda em `preview/musica/`.

---

## 5. O que testar nesta etapa (e o que me mandar)

### Parte C (a fase completa)

Teste com **Sonic**, **Tails** e **Knuckles**, e se der com **Sonic & Tails** juntos:

1. [ ] **Act Select**: a Neon Factory tem **Ato 1 e Ato 2**, cada um com a sua
       imagem de prévia.
2. [ ] **Letreiro de entrada**: mostra **"NEON FACTORY"** (não "Hidden Palace")
       e **ACT 1** / **ACT 2** certo.
3. [ ] **Música**:
       - Ato 1 toca "Turno da Noite" (synthwave, 140 BPM);
       - Ato 2 toca "Hora Extra" (mais rápida, tom menor);
       - elas fazem a volta (loop) sem estalo;
       - com o **tênis** a música acelera e volta ao normal depois.
4. [ ] **Mini Boss** (fim do Ato 1): tema de mini Boss; depois volta a música
       do Ato 1, a placa cai e os resultados mostram **ACT 1**.
5. [ ] **Cena "Empacotado!"**, logo depois dos resultados:
       - o personagem corre sozinho para a direita e cai no alçapão;
       - a garra desce, pega, leva até a caixa e fecha a caixa;
       - a caixa anda até o canhão, o canhão treme e atira (tela treme);
       - a caixa sobe e começa o Ato 2;
       - aperte **Start** em outra tentativa: a cena é pulada na hora;
       - com Sonic & Tails: o Tails fica parado durante a cena e volta no Ato 2.
6. [ ] **Começo do Ato 2**: a caixa cai do céu, quebra em pedaços de papelão e
       o personagem pula para fora e já pode ser controlado. Pontos e vidas
       vieram do Ato 1.
7. [ ] **Ato 2**:
       - loop no começo, plataformas finas e vigas por cima;
       - túnel de baixo, com o armário do Knuckles (parede que só ele quebra);
       - rampas até o andar de cima e a subida final;
       - esteiras, botões e badniks funcionando como no Ato 1;
       - starposts: morra depois de um e confira se volta nele **no Ato 2**
         (sem caixa caindo).
8. [ ] **Boss "Eggman Neon Crusher"** (fim do Ato 2):
       - a câmera trava, toca o tema de Boss e a nave desce do alto, com a
         garra pendurada;
       - **ímã**: a garra acende, aparecem ondas e você é puxado para baixo da
         nave (só no chão); depois a garra desce até o chão (tela treme) e machuca;
       - **raios**: a garra pisca e atira 3 bolas neon; com 4 acertos ou menos
         restantes, atira duas vezes;
       - pule na nave: cara de dor e som de acerto; com **8 acertos** ela explode;
       - a nave foge para a direita e a **cápsula** desce voando;
       - abra a cápsula: os bichinhos saem, os resultados mostram **ACT 2** e
         o jogo **volta ao menu principal**.
9. [ ] **Knuckles no Boss**: em vez do Eggman, a cabeça é a do Egg Robo (é
       assim no jogo original). Se a cabeça aparecer como "lixo" colorido,
       mande print (é um risco conhecido, veja abaixo).
10. [ ] Morrer no Boss: volta no último starpost do Ato 2 e a luta recomeça.
11. [ ] Com a opção de teste **desligada**, a Hidden Palace original continua
        funcionando (inclusive o letreiro e a música dela).

**Pontos de risco** (só o teste no jogo confirma):

- a cabeça do Egg Robo (Knuckles) talvez não tenha a arte carregada nesta fase;
- a posição da cápsula em tela larga (ela usa a posição da câmera);
- o personagem escondido durante a cena e dentro da caixa no começo do Ato 2:
  se ele aparecer piscando, parado no ar ou em pose estranha, mande vídeo/prints;
- se a câmera não acompanhar a caixa até o canhão.

**Me mande:**

- **Prints** (ou um vídeo curto) da cena "Empacotado!", da caixa caindo no Ato 2,
  do Boss com cada ataque, e de qualquer coisa estranha.
- O arquivo **`logfile.txt`** da pasta de dados do jogo (a mesma onde fica a
  pasta `mods`; no Windows é `%APPDATA%\Sonic3AIR\logfile.txt`). Mande depois de
  fechar o jogo.
- Se aparecer uma **janela de erro de script**, o texto dela (print ou copiar).
- Ligue **Opções → Mods → Neon Factory Zone → "Mensagem de diagnóstico"** e
  me diga a linha que aparece na tela ao entrar em cada ato (começa com `NFZ: tiles ...`).
  Os números esperados são:
  - **Ato 1:** tiles 10464, blocos 1328, chunks 4864, layout 1392, colisão 1536, paleta 64;
  - **Ato 2:** tiles 10176, blocos 1264, chunks 4224, layout 1334, colisão 1536, paleta 64.

  Se aparecer `Neon Factory: ERRO, nao achei o arquivo ...`, me mande esse texto também.
- Se a música não tocar (ou tocar a Flying Battery): diga em qual ato e mande
  o `logfile.txt`.
- Para conferir sem o jogo, veja estas imagens em `preview/ato1/` e `preview/ato2/`:
  - `objetos.png`: caixa verde = objeto apoiado, vermelha = flutuando;
  - `colisao.png`;
  - `quadros.png`.

---

## 6. Limitações conhecidas (Parte C)

- O letreiro troca só o nome da zona. O resto da animação é a da Hidden Palace.
- A mola amarela é um pouco mais forte, porque o jogo reforça as molas
  amarelas na Hidden Palace.
- O cenário ainda não tem animação de neon nem ciclo de cores.
- Os badniks andam em linha reta (não sobem rampas): coloque-os em chão plano.
- Depois do Boss o jogo volta ao menu principal (a fase não continua para
  outra zona).

---

## 7. Estrutura do projeto

```
neon-factory/
├── NeonFactoryZone/          ← o mod (copiar para savedata/mods/)
│   ├── mod.json, icon*.png
│   ├── scripts/              ← LemonScript (gerado/ = feito pelo build)
│   ├── rawdata/              ← .bin gerados + nfz.json
│   ├── sprites/              ← fundo, objetos novos e prévias do Act Select (gerados)
│   └── audio/                ← músicas do mod (.ogg) + audio_replacements.json
├── editor/                   ← O QUE VOCÊ EDITA (layout e objetos)
├── ferramentas/
│   ├── build.py              ← gera tudo
│   ├── nfz/                  ← código do gerador (Python + Pillow)
│   ├── musica/               ← compositor e sintetizador das músicas (numpy)
│   ├── testes/               ← verificação dos .bin
│   └── verificador_lemon/    ← compila os scripts fora do jogo
├── preview/                  ← imagens geradas para conferência
└── NeonFactoryZone.zip       ← o mod compactado
```
