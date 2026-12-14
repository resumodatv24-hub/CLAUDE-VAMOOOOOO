# Neon Factory Zone: fase nova para o Sonic 3 A.I.R.

Uma fábrica abandonada à noite, com luzes neon. Este é um mod para o
**Sonic 3 A.I.R.** versão **26.03.28.0 (estável)** ou mais nova: funciona na
versão de Android/celular e na de PC. Os scripts foram conferidos contra o
código da 26.03.28.0 estável e da 26.08.15.0 de testes.

> **Situação: ETAPA 1 de 3 (esqueleto de teste).**
> A fase carrega com cenário, colisão, fundo com parallax, rampa, loop, molas,
> anéis, monitores, espinhos e starposts. Ainda **não** tem badniks, esteiras,
> chefe, placa de fim de ato nem a fase em tamanho completo (etapas 2 e 3).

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

### Depois de terminar a AIZ
Fica para a etapa 3 (junto com a placa de fim de ato e o chefe).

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
| `nfz_objetos_gerado.lemon` | objetos e anéis (**gerado** pelo build) |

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

Depois do build, confira as imagens em **`preview/`**:

- `fase.png`: a fase inteira remontada a partir dos `.bin` (o que o jogo vai
  desenhar), com objetos, anéis e posição inicial marcados;
- `colisao.png`: a colisão (verde = caminho 1, laranja = caminho 2,
  branco = os dois);
- `grade.png`: a grade de chunks com coordenadas, para ajudar a editar.

Para conferir se os `.bin` estão certos:
`python3 ferramentas/testes/verificar_binarios.py` (tem que terminar com `OK`).

Copie de novo a pasta `NeonFactoryZone` para a pasta de mods depois de cada
build. O jogo recarrega mods ao reabrir o menu Mods ou ao reiniciar.

### 4.1 Layout: `editor/layout_nfz.txt`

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

### 4.2 Objetos e anéis: `editor/objetos_nfz.txt`

Uma linha por objeto: `tipo X Y [opções]`. O próprio arquivo explica tudo.
Resumo:

- **X**: `300`, `0x12c` ou `chunk:deslocamento` (ex.: `12:64` = 12×128+64).
- **Y**: um número, `chao` (procura o chão de cima para baixo) ou `chao@Y`
  (procura a partir da altura Y, útil quando há plataformas por cima).
  Com `chao`, o build já põe cada objeto na altura certa.
- Tipos: `inicio`, `inicio_knuckles`, `anel`, `aneis` (fileira),
  `mola` (vermelha/`amarela`, `cima`/`baixo`/`direita`/`esquerda`),
  `monitor` (`vida`, `eggman`, `aneis`, `tenis`, `escudo_fogo`, `escudo_raio`,
  `escudo_bolha`, `invencivel`), `starpost`, `espinhos`.
- Os "path swappers" dos loops são colocados sozinhos.

### 4.3 Cores e arte

- Cores do cenário: `PALETA_TERRENO` em `ferramentas/nfz/arte.py`. São 16 cores,
  cada canal de 0 a 7, como no Mega Drive; a cor 0 é transparente.
- Desenho do metal/vigas: `desenhar_terreno()` no mesmo arquivo.
- Fundo: `ferramentas/nfz/fundo.py` (4 camadas de 512 px que se repetem).

---

## 5. O que testar nesta etapa (e o que me mandar)

Teste com **Sonic**, depois com **Tails** e com **Knuckles**:

1. [ ] O mod aparece em **Mods** com o ícone e ativa sem erro.
2. [ ] **Neon Factory Zone** aparece no fim do **Act Select**, com 2 imagens de prévia.
3. [ ] A fase carrega (o letreiro ainda diz "Hidden Palace"; isso é esperado).
4. [ ] O personagem entra andando sozinho pela esquerda e depois obedece o controle.
5. [ ] O cenário aparece certo (metal com bordas neon ciano, faixas amarelas),
       **sem tiles embaralhados**, e o fundo (céu roxo, lua, cidade e fábrica)
       se move mais devagar que o cenário.
6. [ ] Dá para andar no chão, subir e descer a rampa suave e a de 45°.
7. [ ] O **loop** funciona indo para a direita em velocidade, e também passando
       por ele para a esquerda (sem cair através dele nem ficar preso).
8. [ ] As **plataformas finas** (lá em cima, depois da rampa de lançamento) dão
       para atravessar por baixo e ficar em pé em cima.
9. [ ] A **mola vermelha** no fundo do poço com espinhos joga de volta para cima.
       A **mola amarela** deitada empurra para a direita.
10. [ ] Os **monitores** quebram e dão o item; os **anéis** são coletados.
11. [ ] Os **2 starposts** acendem. Morra de propósito nos espinhos e veja se
        volta no último starpost, com o cenário certo.
12. [ ] A **música** é a do Flying Battery 1.
13. [ ] Com o mod ativo e a opção de teste **desligada**, a Hidden Palace
        original ainda funciona normalmente (Act Select → Hidden Palace).
14. [ ] Em tela larga (widescreen) o fundo cobre a tela inteira.

**Me mande:**

- **Prints** de: a fase logo no começo, o loop, a área das plataformas, e
  qualquer coisa estranha.
- O arquivo **`logfile.txt`** da pasta de dados do jogo (a mesma onde fica a
  pasta `mods`, no Windows `%APPDATA%\Sonic3AIR\logfile.txt`). Mande depois de
  fechar o jogo.
- Se aparecer uma **janela de erro de script**, o texto dela (print ou copiar).
- Ligue **Opções → Mods → Neon Factory Zone → "Mensagem de diagnóstico"** e
  me diga a linha que aparece na tela ao entrar na fase (começa com `NFZ: tiles ...`).
  Os números esperados são: tiles 7072, blocos 1248, chunks 4480, layout 504,
  colisão 1536, paleta 96. Se aparecer
  `Neon Factory: ERRO, nao achei o arquivo ...`, me mande esse texto também.
- Se usar o Dev Mode: um print com a visualização de colisão ligada, no loop.

---

## 6. Limitações conhecidas (etapa 1)

- O letreiro de entrada ainda mostra **"Hidden Palace Zone"** (etapa 3).
- Sem badniks, esteiras, prensas, chefe e placa de fim de ato (etapas 2 e 3).
  O fim da fase é só uma parede.
- A mola amarela é um pouco mais forte, porque o jogo reforça as molas
  amarelas na Hidden Palace.
- O cenário ainda não tem animação de neon nem ciclo de cores.
- Pontos de risco que só o teste no jogo confirma (os itens 5 e 7 da lista
  acima cobrem eles):
  - a cópia dos tiles para a VRAM (feita por script, a partir da memória extra);
  - as filas de desenho do fundo (sprites atrás do cenário);
  - a suavidade do loop (a colisão usa as formas prontas do S3K; o preview
    `colisao.png` mostra a curva que o jogo vai usar);
  - a altura de alguns objetos em relação ao chão.

---

## 7. Estrutura do projeto

```
neon-factory/
├── NeonFactoryZone/          ← o mod (copiar para savedata/mods/)
│   ├── mod.json, icon*.png
│   ├── scripts/              ← LemonScript
│   ├── rawdata/              ← .bin gerados + nfz.json
│   ├── sprites/              ← fundo e prévias do Act Select (gerados)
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
