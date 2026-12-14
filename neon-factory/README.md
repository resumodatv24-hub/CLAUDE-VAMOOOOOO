# Neon Factory Zone: fase nova para o Sonic 3 A.I.R.

Uma fábrica abandonada à noite, com luzes neon. Este é um mod para o
**Sonic 3 A.I.R.** versão **26.03.28.0 (estável)** ou mais nova: funciona na
versão de Android/celular e na de PC. Os scripts foram conferidos contra o
código da 26.03.28.0 estável e da 26.08.15.0 de testes.

> **Situação: Parte B de 3: Ato 1 completo.**
> O Ato 1 agora é uma fase grande (86 x 12 chunks, ~11.000 px), com:
> - rotas alta, média e baixa;
> - 2 loops;
> - esteiras que trocam de sentido (botão e mini Boss);
> - 2 badniks novos (**Faísca** e **Prensinha**);
> - um corredor que só o **Knuckles** abre;
> - o mini Boss **Prensa-Mestra**, a placa de fim de ato e os resultados.
>
> (Parte A, já testada: paleta, starpost, loop e fundo.)
> Próxima parte: **C** = Ato 2 com o Boss e as duas músicas originais.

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
**última zona** da lista (depois de Death Egg / Doomsday). Escolha o personagem
e aperte Start.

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
estar ligada**; sem ela o jogo carrega a Hidden Palace original.

### Depois do mini Boss
Depois dos resultados do Ato 1, **por enquanto a fase recomeça do início do
Ato 1**, porque o Ato 2 ainda não existe. Na Parte C, ela passa para o Ato 2.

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
- Música: toca **Flying Battery Zone Ato 1** até você colocar a sua
  (veja `NeonFactoryZone/audio/LEIA-ME_musica.txt`).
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
| `nfz_miniboss.lemon` | mini Boss Prensa-Mestra, placa de fim de ato, fim do ato |
| `gerado/` | objetos e anéis de cada ato e os dados de cada ato (**gerados** pelo build) |

Os objetos novos usam IDs livres (`0xc0`..`0xc5`) numa cópia da tabela de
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
(Ato 1), `layout_nfz2.txt` + `objetos_nfz2.txt` (Ato 2, Parte C). O build acha
os atos sozinho.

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
  | `prensa_mestra X chao` | mini Boss; a arena é a última tela antes da parede do fim do mapa |

- Os "path swappers" dos loops são colocados sozinhos.

### 4.3 Cores e arte

- Cores do cenário: `PALETA_TERRENO` em `ferramentas/nfz/arte.py`. São 16 cores,
  cada canal de 0 a 7, como no Mega Drive; a cor 0 é transparente.
  O cenário usa as **linhas de paleta 2 e 3**. As linhas 0 (personagem) e 1
  (anéis, molas, explosões) são do próprio jogo e o mod não mexe nelas.
- Desenho do metal/vigas: `desenhar_terreno()` no mesmo arquivo.
- Fundo: `ferramentas/nfz/fundo.py` (4 camadas de 512 px que se repetem).
- Objetos novos (esteira, botão, badniks, parede, mini Boss): `ferramentas/nfz/sprites.py`.

---

## 5. O que testar nesta etapa (e o que me mandar)

### Parte B (Ato 1 completo)

Teste com **Sonic**, **Tails** e **Knuckles** (e, se der, Sonic & Tails juntos):

1. [ ] **Esteiras** (depois do 1º loop e depois da descida): empurram quem está
       em pé em cima delas; as setas neon mostram o sentido (ciano = direita,
       rosa = esquerda) e a esteira anima no mesmo sentido. Pulando, ela não empurra.
2. [ ] **Botão** (rosa, antes de cada esteira): pisar inverte **todas** as
       esteiras, uma vez por pisada, com um "clique".
3. [ ] **Faísca** (tomada-robô roxa): anda, pisca e solta um choque azul. Pular
       ou rolar nela destrói (explosão, sem bichinho). Encostar durante o choque machuca.
4. [ ] **Prensinha** (pistão no teto do túnel de baixo e perto do 2º loop): desce
       quando você passa embaixo e sobe devagar. Machuca, mas dá para destruir
       pulando nela.
5. [ ] **Rotas**:
       - baixa: caia no buraco do platô e saia pela mola do fim do túnel;
       - alta: mola vermelha nas plataformas finas leva às vigas;
       - média: em cima do platô.
6. [ ] **Bloco do Knuckles** (depois da 2ª esteira):
       - Sonic e Tails sobem pela mola vermelha;
       - Knuckles quebra a parede da entrada do corredor de baixo empurrando
         (pedaços voam) e acha 2 monitores lá dentro;
       - Sonic **não** quebra a parede.
7. [ ] **2º loop** e os **4 starposts** funcionam (morra depois de um e confira
       se volta nele).
8. [ ] **Mini Boss** na última tela:
       - a câmera trava, toca a música de mini Boss e a prensa desce do alto;
       - ela segue você, fica de olhos vermelhos e desce com tudo; a tela
         treme e **as esteiras invertem**;
       - acerte pulando nela no alto ou rolando quando ela estiver no chão:
         pisca branco a cada acerto;
       - com 6 acertos explode e cai.
9. [ ] Depois do mini Boss:
       - volta a música da fase e cai a **placa de fim de ato**;
       - aparecem os resultados;
       - depois a fase recomeça (por enquanto).
10. [ ] Morrer durante o mini Boss: volta no último starpost e a luta recomeça
        normalmente.
11. [ ] Com a opção de teste **desligada**, a Hidden Palace original continua
        funcionando.

**Pontos de risco** (só o teste no jogo confirma):

- os objetos novos são desenhados por um gancho do S3AIR: se algum aparecer
  invisível ou como "lixo" colorido, mande print;
- a explosão dos badniks sem bichinho;
- a placa de fim de ato e os resultados numa zona que originalmente não tem placa.

**Me mande:**

- **Prints** de: a fase logo no começo, o loop, a área das plataformas, e
  qualquer coisa estranha.
- O arquivo **`logfile.txt`** da pasta de dados do jogo (a mesma onde fica a
  pasta `mods`, no Windows `%APPDATA%\Sonic3AIR\logfile.txt`). Mande depois de
  fechar o jogo.
- Se aparecer uma **janela de erro de script**, o texto dela (print ou copiar).
- Ligue **Opções → Mods → Neon Factory Zone → "Mensagem de diagnóstico"** e
  me diga a linha que aparece na tela ao entrar na fase (começa com `NFZ: tiles ...`).
  Os números esperados no Ato 1 são: tiles 10432, blocos 1320, chunks 4736,
  layout 1262, colisão 1536, paleta 64. Se aparecer
  `Neon Factory: ERRO, nao achei o arquivo ...`, me mande esse texto também.
- Se algo dos itens 3, 4, 6 ou 8 der errado: um **vídeo curto** ou prints em
  sequência ajudam muito (dá para ver em que estado o objeto travou).
- Para conferir sem o jogo: `preview/ato1/objetos.png` (caixa verde = objeto
  apoiado, vermelha = flutuando), `preview/ato1/colisao.png` e
  `preview/ato1/quadros.png` (telas simuladas com o fundo).

---

## 6. Limitações conhecidas (Parte B)

- O letreiro de entrada e os resultados ainda podem mostrar **"Hidden Palace"**
  e "ACT 2" (a Hidden Palace é o ato 2 da zona 0x16 para o jogo). Isso é
  resolvido na Parte C.
- Depois dos resultados, a fase recomeça (o Ato 2 vem na Parte C).
- A música ainda é a do Flying Battery (as músicas próprias vêm na Parte C).
- A mola amarela é um pouco mais forte, porque o jogo reforça as molas
  amarelas na Hidden Palace.
- O cenário ainda não tem animação de neon nem ciclo de cores.
- Os badniks andam em linha reta (não sobem rampas): coloque-os em chão plano.

---

## 7. Estrutura do projeto

```
neon-factory/
├── NeonFactoryZone/          ← o mod (copiar para savedata/mods/)
│   ├── mod.json, icon*.png
│   ├── scripts/              ← LemonScript (gerado/ = feito pelo build)
│   ├── rawdata/              ← .bin gerados + nfz.json
│   ├── sprites/              ← fundo, objetos novos e prévias do Act Select (gerados)
│   └── audio/                ← instruções para sua música
├── editor/                   ← O QUE VOCÊ EDITA (layout e objetos)
├── ferramentas/
│   ├── build.py              ← gera tudo
│   ├── nfz/                  ← código do gerador (Python + Pillow)
│   ├── testes/               ← verificação dos .bin
│   └── verificador_lemon/    ← compila os scripts fora do jogo
├── preview/                  ← imagens geradas para conferência
└── NeonFactoryZone.zip       ← o mod compactado
```
