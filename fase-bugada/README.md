# Fase Bugada: mod para o Sonic 3 A.I.R.

5 segundos depois que **qualquer fase** começa, ela começa a bugar: a música, a
tela, as cores e **a própria fase** (blocos, chão, paredes e colisão). Quanto mais
tempo você fica, pior fica.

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
| Intensidade | Fraca / Média / Forte | Média |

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
**forte**, 10 s e 25 s depois.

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

**Pontos de risco** (só o teste no jogo confirma):

- zonas com rolagem especial no plano da frente (por exemplo, a parte que gira do
  Ice Cap) podem ignorar o rasgo de tela ou piscar diferente;
- **Mushroom Hill, Carnival Night e outras zonas com cenário que muda** (paredes
  que abrem, partes que se movem) podem misturar o bug com o efeito delas;
- o som abafado e a aceleração com a trilha **remasterizada**: lá, "acelerar"
  pula para a versão rápida da música;
- jogando muito tempo no estágio 3 (mais de uns 10 minutos), o registro enche.
  Aí a fase para de piorar, mas o bug de tela e som continua.

**Me mande:**

- **Vídeo curto** (ou prints) de cada estágio e de qualquer coisa estranha, como
  o jogo travar, uma tela preta que não volta ou o som que não volta ao normal.
- O arquivo **`logfile.txt`** da pasta de dados do jogo (a mesma onde fica a
  pasta `mods`; no Windows é `%APPDATA%\Sonic3AIR\logfile.txt`). Mande depois de
  fechar o jogo.
- Se aparecer uma **janela de erro de script**, o texto dela (print ou copiar).
- Em qual **zona e ato**, com qual **personagem** e com qual **intensidade**
  aconteceu cada problema.

---

## 6. Estrutura

```
fase-bugada/
├── FaseBugada/            ← o mod (copiar para a pasta mods/)
│   ├── mod.json           ← nome, versão e as 3 opções
│   └── scripts/           ← LemonScript (comentado em português)
├── FaseBugada.zip         ← o mod compactado
└── README.md              ← este arquivo
```
