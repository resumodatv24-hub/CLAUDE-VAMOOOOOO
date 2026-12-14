# Fase Bugada: mod para o Sonic 3 A.I.R.

5 segundos depois que **qualquer fase** começa, ela começa a bugar: a música, a
tela, as cores e **a própria fase** (blocos, chão, paredes e colisão). Quanto mais
tempo você fica, pior fica. Aos **5 minutos** o jogo "se corrompe por inteiro"
e mostra uma **tela azul falsa**; apertando **Start**, você volta ao menu.

- Feito para o **Sonic 3 A.I.R. 26.03.28.0 (estável)** ou mais novo, no Android e
  no PC.
- Os scripts foram conferidos com o compilador oficial de LemonScript nas versões
  26.03.28.0 e 26.08.15.0. Todas as funções do jogo que o mod usa existem nos
  scripts oficiais.

---

## 1. Instalar

1. Abra o jogo, vá em **Mods** e use o botão que abre a pasta de mods.
2. Extraia o `FaseBugada.zip` lá dentro. Tem que ficar `mods/FaseBugada/mod.json`.
3. Em **Mods**, ative **Fase Bugada** e aplique.

Ele funciona junto com outros mods, inclusive com o **Neon Factory Zone**.

## 2. Opções

Ficam em **Opções → Mods → Fase Bugada**:

| Opção | Valores | Padrão |
|---|---|---|
| Fase Bugada | Desligado / Ligado | Ligado |
| Começa a bugar depois de | 5 / 10 / 20 / 30 segundos | 5 segundos |
| Tipo de corrupção | Tudo / Só tela / Só cores / Só gráficos / Só som / Só fase / Tela e som | Tudo |
| Intensidade | Fraca / Média / Forte / **Caos** | Média |
| Tela azul aos 5 minutos | Desligada / Ligada | Ligada |

**Tipo de corrupção:**

| Tipo | O que buga |
|---|---|
| Tudo | tudo o que está descrito abaixo |
| Só tela | rasgo das faixas, tremedeira, tremor da câmera e flashes de cor |
| Só cores | só a paleta (as cores trocam) |
| Só gráficos | lixo nos tiles e, a partir do estágio 2, o desenho dos blocos errado (sem mudar a colisão) |
| Só som | música (engasgo, aceleração, abafado) e sons aleatórios |
| Só fase | blocos, chão, chunks e esferas do Blue Spheres. **Só começa no estágio 2**: no estágio 1 nada aparece |
| Tela e som | tudo, menos a estrutura da fase (tela, cores, gráficos e som; a colisão fica normal) |

**Caos** é a intensidade nova: o estágio 2 começa 5 s depois do início do bug e o
estágio 3, 12 s depois. Os efeitos são umas 4 vezes mais fortes e frequentes que
na Média, e a tremedeira da tela e a troca de chunks inteiros já aparecem no
estágio 2.

Se você desligar o mod no **menu de pausa**, a fase volta ao normal na hora,
assim que você sai da pausa.

## 3. O que acontece

O tempo só conta com o **relógio da fase andando**. Por isso, o letreiro de
entrada não conta e a pausa também não. No Blue Spheres e nas fases bônus não
tem relógio, então o tempo conta desde o começo.

| Momento (intensidade média) | O que buga |
|---|---|
| 0 a 5 s | nada, a fase está normal |
| **Estágio 1** (a partir de 5 s) | **Tela:** faixas da tela rasgam para o lado, a câmera treme, cores da paleta trocam, a tela pisca (negativo, vermelho, verde, escuro, estourado) e tiles piscam com lixo. **Som:** a música engasga, acelera aos trancos e fica abafada (como embaixo d'água), e sons do jogo tocam do nada. |
| **Estágio 2** (20 s depois) | **A fase quebra:** blocos viram outros blocos e o chão some (o desenho continua lá, mas você cai). O desenho dos blocos também fica errado. Isso muda a **colisão de verdade**. |
| **Estágio 3** (40 s depois) | Tudo fica mais forte e mais frequente, a tela inteira treme e **chunks inteiros** da fase (pedaços de 128x128) viram outros. |

Com a intensidade **fraca**, os estágios 2 e 3 começam 30 s e 70 s depois. Com a
**forte**, 10 s e 25 s depois. Com **Caos**, 5 s e 12 s depois.

### Pane total e tela azul (opção "Tela azul aos 5 minutos" ligada)

O tempo é contado **desde o começo da fase** (com o relógio andando, como acima),
não desde o começo do bug. Ele zera quando você morre e quando o ato termina.

| Tempo na fase | O que acontece |
|---|---|
| **4:50** | **Pane total:** todos os tipos de corrupção ligam no máximo, seja qual for a opção "Tipo de corrupção". A tela vai se enchendo de lixo e a música engasga cada vez mais. |
| **5:00** | O jogo **congela** com um zumbido e o som para. Depois aparece a **tela azul falsa** (com o tema do Sonic, não é a do Windows): ":(", "O SONIC 3 A.I.R. encontrou um problema e precisa ser reiniciado", uma porcentagem subindo, um código de erro com a zona e o ato. |
| depois de 1 s na tela azul | Aparece **"Aperte START para voltar ao menu"**. Apertando Start, o jogo volta ao **menu principal** (sem salvar nada a mais). |

Também vale no Blue Spheres e nas fases bônus (lá não tem relógio, então o tempo
conta desde a entrada). Os textos da tela azul ficam **sem acentos**, porque a
fonte do jogo pode não ter essas letras.

Com a opção **desligada**, não tem pane nem tela azul: a fase fica no estágio 3
para sempre.

Detalhes do comportamento:

- **Os pedaços da fase são compartilhados.** Quando um bloco de um chunk muda,
  muda em todos os lugares da fase que usam aquele chunk, como num bug de verdade.
- **Morreu?** O jogo recarrega a fase e tudo volta ao normal. Depois o bug
  recomeça do zero, 5 s depois.
- **Terminou o ato?** Quando a placa cai ou a cápsula abre, o mod **desfaz tudo**
  o que mudou e para. O próximo ato começa limpo.
- **Blue Spheres:** a tela e o som bugam igual. No estágio 2 as esferas começam a
  **trocar de tipo** (azul, vermelha, para-choque, anel). O contador de esferas
  azuis é corrigido junto, e a última azul nunca é trocada, então dá para vencer.
- **Fases bônus:** valem as mesmas regras. Na **máquina caça-níquel** só bugam a
  tela e o som, porque o labirinto que gira é desenhado de outro jeito.
- **Com o tênis**, a música não acelera por conta do bug (o tênis já acelera).

O mod não mexe no save, nos personagens nem nos objetos. Ele só muda a cópia da
fase que está na memória. Se você ficar preso (por exemplo, caiu num buraco sem
chão), é só morrer ou recomeçar.

---

## 4. Como funciona (resumo técnico)

Todas as funções abaixo existem nos scripts oficiais do S3AIR. Os comentários de
cada arquivo dizem de onde veio cada coisa.

- **Um gancho por quadro:** o mod substitui `RenderSprites` (sempre chamando a
  original). O jogo chama essa função uma vez por quadro nas fases, nos bônus e
  no Blue Spheres, e o mod só age nos modos `0x0c` (fases) e `0x34` (Blue Spheres).
- **Zerar:** `initializeMainGame` (fase carregada), `Standalone.onLevelStart`,
  `Standalone.onRestartAtCheckpoint`, `Standalone.onLevelFinished` e
  `EntryFunctions.sharedInit` (entrada por um menu).
- **Música:**
  - engasgo: `Audio.pauseChannel` / `resumeChannel`;
  - acelera: `Audio.enableAudioModifier`, o mesmo recurso do tênis;
  - abafado: `Game.setUnderwaterAudioEffect`;
  - sons do jogo: `playSound`.
- **Tela:**
  - rasgo: rolagem por linha em `0xffffe000`;
  - tremor: `camera.screenshake.state`;
  - flashes: a tinta global que o jogo aplica em `waitForNextFrame`;
  - cores: a paleta em `0xfffffc00`;
  - lixo de tiles: `VDP.setupVRAMRead/Write`.
- **Estrutura:**
  - layout em `0xffff8008` e chunks pela tabela `0x00f02a` (como
    `Debug.changeChunkAtScreenPosition`);
  - blocos 16x16 em `0xffff9000`;
  - redesenho com `fillPlaneA_Default`, como a Launch Base faz.
- **Tela azul:** o mod roda um laço próprio de quadros, do mesmo jeito que o menu
  de pausa (`GamePause`) faz, desenhando com `Renderer.drawRect` e
  `Renderer.drawText` (fonte `oxyfont_regular`). O Start volta ao menu com
  `Game.returnToMainMenu()`, como a tela de título faz.
- **Desfazer:** cada mudança é anotada (endereço e valor antigo) na memória
  compartilhada `0x8c0000`, e a "cura" desfaz de trás para a frente. O lixo de
  tiles é guardado em `0x8d0000` e sempre volta sozinho depois de alguns quadros.

| Arquivo (`FaseBugada/scripts/`) | O que faz |
|---|---|
| `main.lemon` | inclui os outros |
| `fb_estado.lemon` | opções, relógio, estágios e ganchos no jogo |
| `fb_registro.lemon` | registro das mudanças e a cura da fase |
| `fb_tela.lemon` | rasgo, tremor, flashes, paleta e lixo de tiles |
| `fb_som.lemon` | engasgo, aceleração, som abafado e sons aleatórios |
| `fb_estrutura.lemon` | blocos, chão, chunks e esferas do Blue Spheres |
| `fb_pane.lemon` | pane total (4:50) e tela azul falsa (5:00) |

Para conferir os scripts fora do jogo, use o verificador do projeto Neon Factory
(`neon-factory/ferramentas/verificador_lemon/`): o `lemoncheck` com o
`main.lemon` deste mod e o `conferir_substituicoes.py` com a pasta `scripts`.

---

## 5. O que testar (e o que me mandar)

Teste de preferência com **Sonic & Tails**, e depois com **Knuckles**:

1. [ ] **Angel Island Ato 1**: nos primeiros 5 s com o relógio andando, nada
       acontece. O letreiro não conta.
2. [ ] **Estágio 1**:
       - faixas da tela rasgam, a tela treme e pisca e as cores mudam;
       - aparecem tiles com lixo que somem sozinhos;
       - a música engasga, acelera e fica abafada;
       - sons aleatórios tocam.
3. [ ] **Estágio 2** (uns 20 s depois): blocos trocam e às vezes o chão some
       debaixo de você. A tela é redesenhada na hora, sem rastro do desenho velho.
4. [ ] **Estágio 3** (uns 40 s depois do começo do bug): pedaços grandes da fase
       viram outros e tudo fica bem mais caótico.
5. [ ] **Morrer** (de propósito, ou caindo num buraco do bug): a fase volta
       100% normal e o bug recomeça 5 s depois.
6. [ ] **Terminar um ato**:
       - quando a placa cai, a fase "se cura" na hora e os efeitos param;
       - os resultados aparecem normais;
       - o Ato 2 começa limpo e volta a bugar 5 s depois.
7. [ ] **Chefe:** o bug continua na luta. No chefe do fim do Ato 2, a fase se cura quando ele é vencido (ou quando a cápsula abre). No mini-chefe do Ato 1, ela continua bugada até a placa.
8. [ ] **Anel gigante → Blue Spheres:**
       - a tela e o som bugam e, depois, as esferas trocam de tipo;
       - dá para terminar o Special Stage;
       - ao voltar para a fase, ela está normal.
9. [ ] **Fase bônus** (no starpost com 50+ anéis): bugam também. Na caça-níquel,
       só tela e som.
10. [ ] **Tênis:** com ele ativo, a música fica na velocidade do tênis. Depois
        dele, volta ao normal.
11. [ ] **Pausa:** os efeitos param durante a pausa. Se você desligar o mod nas
        opções durante a pausa, a fase fica normal ao voltar.
12. [ ] **Opções:** "30 segundos" demora mais para começar; "Forte" é bem pior
        que "Fraca".
13. [ ] **Sair para o menu** no meio do bug: o menu e a próxima fase ficam normais,
        sem som abafado.

**Novidades da versão 1.1:**

14. [ ] **Ordem das opções:** "Começa a bugar depois de" aparece como
        5 / 10 / 20 / 30 segundos, nessa ordem.
15. [ ] **Tipo de corrupção**, um de cada vez (pode ser na Intensidade Forte para
        ir mais rápido):
        - Só tela: só rasgo, tremor e flashes, com as cores, o som e a fase normais;
        - Só cores: só a paleta muda;
        - Só gráficos: só lixo nos tiles e, depois, blocos com desenho errado, mas
          o chão continua firme;
        - Só som: a tela fica normal e só a música e os sons bugam;
        - Só fase: nada no estágio 1; no estágio 2 os blocos trocam e o chão some;
        - Tela e som: tudo bugado, menos a colisão (você nunca cai por causa do bug).
16. [ ] **Caos:** o bug fica pesado já uns 5 s depois de começar e a fase quebra em
        pedaços grandes logo em seguida. Dá para jogar um pouco, mas é bem difícil.
17. [ ] **Pane aos 4:50** (relógio da fase em 4:50): tudo liga no máximo, mesmo com
        "Só som" ou "Só cores".
18. [ ] **Tela azul aos 5:00:** o jogo congela com zumbido, o som para e aparece a
        tela azul. Confira se os textos aparecem inteiros (letras minúsculas,
        parênteses, dois-pontos e a porcentagem).
19. [ ] **Start na tela azul:** volta ao menu principal. Depois, entre numa fase:
        ela está normal, com som normal, e o bug recomeça do zero.
20. [ ] **Morrer aos 4 min** (por exemplo): o tempo zera e a tela azul só vem 5 min
        depois do novo começo.
21. [ ] **Tela azul desligada:** passando de 5:00, nada de tela azul; a fase
        continua no estágio 3.
22. [ ] **Tela azul no Blue Spheres** (opcional, se tiver paciência de ficar 5 min
        lá): também aparece e o Start volta ao menu.

**Pontos de risco** (só o teste no jogo confirma):

- zonas com rolagem especial no plano da frente (por exemplo, a parte que gira do
  Ice Cap) podem ignorar o rasgo de tela ou piscar diferente;
- **Mushroom Hill, Carnival Night e outras zonas com cenário que muda** (paredes
  que abrem, partes que se movem) podem misturar o bug com o efeito delas;
- o som abafado e a aceleração com a trilha **remasterizada**: lá, "acelerar"
  pula para a versão rápida da música;
- jogando muito tempo no estágio 3 (mais de uns 10 minutos, com a tela azul
  desligada), o registro enche. Aí a fase para de piorar, mas o bug de tela e som
  continua;
- **tela azul:** a fonte pode não ter alguma letra ou símbolo (se faltar, me diga
  qual); a imagem congelada por trás pode aparecer preta ou piscando em alguns
  aparelhos; e a volta ao menu acontece "de dentro" de um quadro da fase, então é
  o ponto que mais precisa de teste.

**Me mande:**

- **Vídeo curto** (ou prints) de cada estágio e de qualquer coisa estranha, como
  o jogo travar, uma tela preta que não volta ou o som que não volta ao normal.
- O arquivo **`logfile.txt`** da pasta de dados do jogo (a mesma onde fica a
  pasta `mods`; no Windows é `%APPDATA%\Sonic3AIR\logfile.txt`). Mande depois de
  fechar o jogo.
- Se aparecer uma **janela de erro de script**, o texto dela (print ou copiar).
- Em qual **zona e ato**, com qual **personagem**, com qual **intensidade** e com
  qual **tipo de corrupção** aconteceu cada problema.

---

## 6. Estrutura

```
fase-bugada/
├── FaseBugada/            ← o mod (copiar para a pasta mods/)
│   ├── mod.json           ← nome, versão e as 5 opções
│   └── scripts/           ← LemonScript (comentado em português)
├── FaseBugada.zip         ← o mod compactado
└── README.md              ← este arquivo
```
