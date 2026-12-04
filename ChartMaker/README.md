# ChartMaker Mobile 1.1.1

Editor de charts de Friday Night Funkin' para Android (8.0 ou superior), feito para tela de toque.
Cria, edita, testa, importa e exporta charts para **Psych Engine 1.0+**, **Psych Engine 0.7.3 ou anterior**,
**Codename Engine** e **FNF V-Slice**. Funciona 100% offline.

APK: `dist/ChartMaker-Mobile-1.1.1.apk` (≈195 KB, sem bibliotecas externas; versionCode 3).

---

## O que foi testado de verdade, e onde (leia antes)

| Item | Onde | Situação |
|---|---|---|
| Compilação e assinatura do APK | `./build.sh` (android.jar API 34, minSdk 26) | ✅ `apksigner verify`: esquemas v2/v3 OK |
| Núcleo: modelo, edição, importação, exportação, validação, salvamento/backup/ZIP, **motor de áudio** (mixer, relógio, calibração, tap tempo) | JVM: `./scripts/run-core-tests.sh` | ✅ **312 verificações passando** |
| Interface Android completa: todas as telas, toques no editor, tour interativo, atalhos, correções automáticas, modo de teste, exportação para ZIP e para pasta (SAF) | Robolectric 4.14 com renderização real (Skia), Android **8.0 (API 26) e 14 (API 34)**: `./scripts/run-ui-tests.sh` | ✅ **19 testes passando** (ver lista abaixo) |
| Telas em 3 temas e 4 tamanhos (celular 360 dp, celular pequeno 320 dp, paisagem, tablet 800 dp) | Robolectric, capturas em `docs/capturas/depois/` | ✅ conferidas visualmente (antes: `docs/capturas/antes/`) |
| **Aparelho real ou emulador** | O usuário rodou a **1.1.0** num Moto G23 (Android 14) | ⚠️ Telas e projeto de exemplo OK segundo o usuário; música importada travava (corrigido na 1.1.1, ver abaixo). A **1.1.1 não rodou em aparelho**: este ambiente não tem emulador nem acesso ao repositório do Google |
| Decodificação de OGG/MP3 (`MediaCodec`) e saída de som real (`AudioTrack`) | Moto G23 do usuário (1.1.0): WAV do exemplo OK, música importada travava — corrigido na 1.1.1, **ainda não confirmado no aparelho** | ⚠️ **Só no aparelho.** O Robolectric não tem codecs nem saída de áudio: lá o teste usa WAV e o relógio de reserva. A latência real e os timestamps do `AudioTrack` foram testados num **aparelho simulado** na JVM (ver medições) |
| Build pelo Android Studio/Gradle | — | ⚠️ Arquivos incluídos, não testados |
| Charts exportados abertos dentro das engines | — | ⚠️ Não testado em jogo; a estrutura é comparada com arquivos oficiais nos testes |

Se algo der erro no celular, o app grava um relatório e mostra os detalhes técnicos na próxima vez que for aberto
(tela "Recuperação"). Mande esse texto para corrigir.

### Testes de interface (Robolectric; Flow, Tour, Shortcuts e Audio rodam em API 26 e API 34, a galeria em API 34)
- **FlowTest**: tutorial → novo projeto → novo chart → importar música → editor (o tour abre sozinho e é pulado) → colocar notas e
  hold → tocar/pausar → seleção → modo de teste → tela de resultado → exportar Psych 1.0 em ZIP (confere o JSON dentro) → exportar
  para pasta via SAF (confere os arquivos gravados).
- **TourTest**: primeira abertura → 9 páginas do tutorial → "Abrir o projeto de exemplo" → tour de 7 passos feito com **toques reais
  enviados pela janela** (passam pelo "buraco" do destaque como no celular): colocar nota, apagar, fazer hold, tocar, abas, testar.
  Confere que toques fora do destaque (inclusive no balão) são bloqueados. Também: pular o tour e reabrir pelas Configurações
  (o projeto de exemplo é reaproveitado, não duplicado).
- **ShortcutsTest**: "Sel. seção" → Copiar → Colar na linha (a primeira nota cai na linha) → Desfazer → "Seção → próx." →
  Verificar → Corrigir… → confirmação → nota duplicada removida.
- **AudioTest**: carrega WAV, toca a partir de 3000 ms com offset, posição após 1,5 s ≈ 3800 ms; em 0,5× 1 s real anda 500 ms;
  pausa estável; seek.
- **GalleryTest** (8 cenários): capturas de todas as telas (editor e suas abas, menu, teste e resultado, configurações do chart,
  Descobrir BPM, exportação, configurações, calibração, estados vazios) nos temas Escuro, Preto (AMOLED) e Claro, em retrato,
  paisagem, celular pequeno e tablet. **SmokeTest**: o app abre (API 34).

---

## O que mudou na 1.1.1 — música importada travando

**Sintoma relatado (Moto G23, Android 14, vídeo do usuário):** com uma música importada (MP3/OGG), o play tocava ~0,2 s e
parava; o tempo no editor avançava ~0,18 s a cada toque no play e o modo de teste ficava parado no "3". O projeto de exemplo
(WAV) funcionava.

**Causa encontrada:** `PcmSource.read(out, off, n)` recebe `off` como **posição no array** (o mixer passa `2 × quadros`), e o
leitor de WAV seguia isso. O `DecoderSource` (MP3/OGG via `MediaCodec`) tratava `off` como **número de quadros** e escrevia no
dobro da posição. A primeira leitura (posição 0) funcionava — exatamente 8192 quadros, ~186 ms a 44,1 kHz, o que se ouve no
vídeo —, a seguinte estourava o array, a exceção matava a thread de áudio e o relógio (que só avança com o que foi escrito)
congelava. A forma de onda aparecia porque ela sempre lê na posição 0. Os testes da 1.1.0 só usavam WAV, por isso não pegaram.

**Correções:**
- `DecoderSource.read` usa o `off` corretamente; o contrato está escrito no `PcmSource` e há teste dele (WAV e buffer).
- **A decodificação saiu da thread de áudio**: cada faixa é decodificada por uma thread própria num buffer de ~2 s à frente
  (`core/audio/BufferedSource`). A thread de áudio e a interface nunca esperam o decodificador: se ele atrasar ou travar, aquele
  trecho toca em silêncio, o tempo continua andando e a tela continua respondendo. No início do play o app espera até 0,4 s o
  decodificador chegar na posição (a tela fica no ponto de partida enquanto isso).
- **Decodificador mais robusto**: alimenta todas as entradas livres antes de esperar saída; sem progresso por 1,5 s conta como
  travado; erro ou travamento → o `MediaCodec` é recriado no mesmo ponto (até 2 vezes seguidas). Se o `flush()` do aparelho
  falhar uma vez, as buscas seguintes recriam o decodificador em vez de usar `flush()`. Se mesmo assim falhar 4 vezes seguidas,
  aquele trecho fica em silêncio e aparece um aviso (uma vez) sugerindo converter para OGG ou WAV.
- A thread de áudio nunca termina por erro ao montar um bloco (toca silêncio e registra no log `ChartMaker`).
- HE-AAC (M4A cuja taxa de saída é o dobro da do arquivo): a duração passa a usar a taxa real de saída.

**Testado na JVM** (`testBufferedAudio`): saída idêntica ao caminho direto (20 s a 1,25×, diferença 0); decodificador bloqueado
por 3 s → render mais lento 0,1 ms e `start()` 0,02 ms (nada espera), silêncio no buraco e retomada na posição certa;
decodificador que falha sempre → nunca lança exceção para a thread de áudio, aviso uma única vez, silêncio depois; saltos curtos
para a frente não reiniciam o decodificador; o `off` da leitura. **Não testado em aparelho**: precisa ser confirmado no Moto G23.

---

## O que mudou na 1.1.0

### Parte 1 — sincronização do áudio
- **Motor novo**: a música é decodificada em streaming (`MediaCodec`, ou leitura direta de WAV) e **Inst e Voices são misturados
  num único fluxo PCM** tocado por um só `AudioTrack`. Os dois começam, pausam e seguem juntos por construção (mesma amostra),
  sem o desvio que dois `MediaPlayer` independentes tinham.
- **Relógio preciso**: a posição vem dos timestamps do `AudioTrack` (frame que está saindo no alto-falante + instante), suavizada
  para não dar pulos; sem timestamp, usa a posição da cabeça de reprodução; se a saída não informar nada, usa o relógio do sistema.
- **Seek preciso**: depois de um seek o decodificador descarta as amostras até o ponto exato (pelo tempo de apresentação).
- **Velocidade** (0,25× a 2×): reamostragem no próprio mixer; o relógio converte com marcadores de velocidade, sem acumular desvio.
- **Som das notas** e **metrônomo** (clique mais forte no início de cada seção) são sintetizados **dentro do mesmo fluxo**, na
  amostra exata em que a nota cruza a linha (busca binária nas notas). Antes, o clique era um som separado disparado pela tela.
- **Calibrar áudio** (Configurações e menu do editor): passo 1, tocar junto com cliques (mede o atraso do toque); passo 2, ajuste
  visual do atraso do som. A compensação vale no editor e no modo de teste (no teste também o atraso do toque). É global do
  aparelho: **não é salva no chart nem exportada**.
- **Descobrir BPM** (Configurações do chart): toque no ritmo; com música tocando, também sugere o offset (pede confirmação).
- **Forma de onda** alinhada pelo offset e pelo tempo de apresentação do decodificador; WAV (8/16/24/32 bits e float) é lido
  direto do arquivo.

### Parte 2 — aparência
- Sistema visual único (`Theme` + `U`): espaçamentos, raios, tamanhos de texto, cores de superfície, toque mínimo de 48 dp;
  diálogo próprio (`Sheet`) com animação e ícones; botões com dica ao segurar (tooltip nativo).
- Editor com abas **Ferramentas / Seleção / Tempo** (a aba Seleção abre sozinha ao selecionar), painel lateral em paisagem,
  grade redesenhada (notas com relevo e contorno, holds com núcleo e ponta, receptores contornados, brilho na linha de reprodução,
  selos de seção com JOG/OPO, lado em foco destacado, seleção com halo) e animações ao colocar/apagar notas.
- Cartões de projeto com capa em destaque (ou capa gerada), 2 colunas em tablets; tela do projeto com a capa grande e cartões de
  chart; estados vazios ilustrados; transições entre telas.
- Modo de teste redesenhado (notas com relevo, explosão ao acertar, brilho no hold, barra de progresso, contagem) e **tela de
  resultado** (nota S/A/B/C/D, precisão, barras por julgamento, combo, holds soltos, atraso médio e atalho para calibrar).

### Parte 3 — tutorial, funções incompletas, atalhos
- **Tutorial** de 9 páginas com ilustrações animadas de cada gesto, e **tour interativo no editor**: balões apontando os botões
  reais, que avançam quando você faz a ação. Pode pular a qualquer momento; reabre em Configurações → Tutorial interativo ou no menu
  ⋮ do editor. Sair do editor no meio guarda o passo.
- **Projeto de exemplo** "Primeira Batida": música original gerada pelo app (sem direitos autorais), com Inst e Voices e um chart pronto.
- **Atalhos**: selecionar a seção, colar na linha de reprodução, "Seção → próx." (duplica a seção na seguinte com um toque).
- **Correções automáticas** (Verificar problemas → Corrigir…), sempre com confirmação e desfazíveis: remover duplicadas, encurtar
  holds que passam por cima de outra nota, transformar holds muito curtos (< 30 ms) em notas normais.

### Funções incompletas ou com defeito encontradas, e o que foi feito
| Encontrado | Correção |
|---|---|
| Tutorial: um espaçador ocupava a altura toda e escondia a ilustração e o texto | Componente `U.spacer`; tutorial refeito |
| Som das notas era um som separado, disparado pela tela (atrasava conforme o quadro) | Sintetizado dentro do fluxo de áudio, na amostra exata |
| Inst e Voices em dois `MediaPlayer` (podiam se afastar) e relógio interpolado sem timestamps | Motor novo (Parte 1) |
| Duração da música lida só pelo `MediaMetadataRetriever` | Lida pela mesma leitura que toca a música, com o MMR como reserva |
| Forma de onda ignorava o tempo de apresentação do decodificador (podia ficar deslocada da música) | Alinhada; WAV lido direto (cache novo `.peaks2`) |
| Verificação só corrigia duplicadas | Também notas dentro de hold e holds curtos |
| **Backups**: os nomes não ordenavam por data quando vários eram criados no mesmo segundo (`-1`, `-10`, `-2`…). A recuperação de projeto corrompido podia pegar um backup **mais antigo**, e a limpeza podia apagar os mais novos | Nome com milissegundos + sufixo `_001`; teste novo que falhava antes da correção |
| Editor: o pincel de contorno desenhava preenchido (receptores, halo da seleção, anéis ficavam blocos sólidos) | Corrigido |
| Painel lateral em paisagem cortava a última fileira de botões (o `FlowLayout` ignorava o padding) | `FlowLayout` respeita padding e margens |
| Tutorial em 360 dp: botão "Próximo" cortado | Pontos das páginas numa linha própria |
| Tour: tocar no balão fora dos botões deixava o toque passar para a tela de baixo | O balão consome o toque |

---

## Medições do áudio (como foram feitas)

Feitas na JVM (`CoreTests.testAudio`), com o mixer real e um **aparelho simulado**: o simulador gera timestamps como o Android
(latência fixa, períodos de 240 frames, ruído de ±1 ms no relógio) e o editor lê o relógio a 60 quadros/s.

| Medição | Resultado |
|---|---|
| Inst 44,1 kHz e 48 kHz → saída 48 kHz, offset 37,3 ms: erro máximo do início de cada batida (68 batidas) | 0,023 ms |
| Inst × Voices depois de um seek para 61,2 s | 0,020 ms de diferença |
| Velocidades 1 → 0,5 → 1,25 → 0,75 → 1,5 → 1×, 187,5 s de música, 429 batidas | erro máximo 0,027 ms |
| Som das notas: distância entre o clique e o tempo da nota | 0,103 ms |
| Aparelho simulado 48 kHz, latência 60 ms, 200 s | relógio com erro máx. 0,88 ms; maior correção entre quadros 0,42 ms |
| Aparelho simulado 44,1 kHz, latência 180 ms (Bluetooth), 0,75×, 200 s | erro máx. 0,66 ms; maior correção 0,42 ms |
| Calibração: atraso real 85 ms ± 12 ms de variação humana | estimado 85,7 ms |
| Tap tempo: 128 BPM com ±8 ms de variação e uma batida pulada | 127,95 BPM |

**Não medido**: latência real de um celular, comportamento do `MediaCodec` com OGG/MP3 reais (o defeito da 1.1.0 com eles
está explicado na seção da 1.1.1), e se um aparelho específico
fornece timestamps. Use **Calibrar áudio** no seu celular (com o fone que você usa).

---

## Instalação

1. Copie `ChartMaker-Mobile-1.1.1.apk` para o celular e toque nele.
2. Permita "Instalar apps desconhecidos" para o app de arquivos/navegador, se o Android pedir.
3. O APK é assinado com uma chave de desenvolvimento própria (não é da Play Store). Se a versão 1.0.0 instalada foi assinada com
   outra chave, o Android não deixa atualizar: exporte seus projetos em .zip, desinstale a antiga e instale esta.

Nenhuma permissão de armazenamento é pedida: arquivos são escolhidos pelo seletor do sistema (Storage Access Framework).

---

## Como usar (resumo)

1. **Primeira abertura**: tutorial com os gestos. No fim, "Abrir o projeto de exemplo" leva ao editor com o tour interativo.
2. **Tela inicial** → `+ Novo projeto` (nome e capa opcional). Menu ⋮ de cada projeto: abrir, renomear, alterar/remover capa,
   duplicar, restaurar backup, exportar projeto (.zip) e excluir (com confirmação). O botão de importar no topo traz um projeto .zip.
3. **Projeto** → `+ Novo chart`: nome da música, artista, BPM (ou **Descobrir BPM** tocando no ritmo), velocidade das notas,
   dificuldade, personagens, cenário, música (Inst) e vocais (Voices) em OGG/MP3/WAV, e offset.
4. **Editor**
   - Grade vertical; **Ambos** os lados (oponente à esquerda, jogador à direita), só o **Jogador** ou só o **Oponente**.
   - Aba **Ferramentas**: ✎ Notas (toque = coloca; toque na nota = apaga; arrastar = hold), ▢ Selecionar (toque, caixa, arrastar
     para mover, bolinha no fim do hold = comprimento), ✋ Rolar, Snap (1/4 a 1/128), tipo de nota, lados.
   - Aba **Seleção**: Sel. seção, Seção → próx., Colar (na linha), Excluir, Duplicar, Copiar, Recortar, Hold −/+, Espelhar,
     Trocar lado, Tipo…, Limpar.
   - Aba **Tempo**: seção anterior/próxima, ±1 batida, velocidade (0,25×–2×), metrônomo, som das notas, zoom, seção, BPM, offset
     (com ajuste ao vivo ouvindo a música).
   - Em qualquer ferramenta: régua da esquerda ou dois dedos rolam; pinça = zoom. Segure um botão para ver o nome.
   - Menu ⋮: configurações do chart, verificar problemas (com correções automáticas), exportar, seção, selecionar tudo, forma de
     onda, calibrar áudio, tutorial interativo, ajuda, salvar.
5. **Testar**: joga a partir da linha de reprodução, como jogador, oponente ou autoplay; no fim, tela de resultado.
6. **Exportar**: engine → (Psych: versão) → dificuldades, nome/pasta, pasta raiz (mod), incluir áudio → "Validar e ver arquivos" →
   salvar **numa pasta** ou **como ZIP**.

Salvamento automático <1 s após cada alteração (gravação atômica); backups ao abrir e a cada 5 min de edição (10 mais recentes);
recuperação após fechamento inesperado; temas Escuro, Preto (AMOLED) e Claro.

---

## Engines com exportação funcional

Os formatos foram tirados do código-fonte oficial de cada engine (não há campos inventados). **Nada mudou nos formatos nesta
versão**; só o texto "gerado por" passou a dizer v1.1.1.

| Engine | Arquivos gerados | Fonte consultada |
|---|---|---|
| **Psych Engine 1.0.0+** | `data/<música>/<música>[-dif].json` com `"format": "psych_v1"`; notas `[tempo, coluna, sustain, tipo]` com colunas **absolutas** (0-3 jogador, 4-7 oponente); campo `offset`. Áudio em `songs/<música>/Inst.ogg`, `Voices.ogg` | ShadowMario/FNF-PsychEngine (branch main): `backend/Song.hx`, `PlayState.generateSong`, `ChartingState` |
| **Psych Engine 0.7.3 ou inferior** | Mesmo caminho; JSON `{"song": {...}}`; colunas **relativas** a `mustHitSection` de cada seção; sem `offset` | Tag 0.7.3: `backend/Song.hx`, `backend/Section.hx`, `ChartingState.addSection/saveLevel` |
| **Codename Engine** | `songs/<música>/charts/<dif>.json` (`codenameChart`, `strumLines` oponente/jogador/GF, `noteTypes`, `scrollSpeed`, `chartVersion` 1.6.0), `songs/<música>/meta.json`, `songs/<música>/song/Inst.ogg`, `Voices.ogg` | CodenameCrew/CodenameEngine: `ChartData.hx`, `Chart.hx`, `Paths.hx` + chart oficial do Bopeebo |
| **FNF V-Slice** | `data/songs/<id>/<id>-chart.json` (versão 2.0.0, todas as dificuldades) e `<id>-metadata.json` (versão 2.2.4, `timeChanges`, `playData`, `ratings`, `offsets`), `songs/<id>/Inst.ogg`, `Voices.ogg` | FunkinCrew/Funkin: `SongData.hx`, `SongRegistry.hx`, `Song.hx`, `Paths.hx` + arquivos oficiais do Bopeebo |

Detalhes:
- Psych: a dificuldade "normal" vira `musica.json` (sem sufixo), como o Psych procura; há opção para gerar `musica-normal.json`.
  Para a música aparecer no menu, ela ainda precisa estar numa week (`weeks/*.json`) do seu mod: o app não gera weeks.
- V-Slice: os arquivos seguem a estrutura de `assets/`. Para um mod Polymod, o `_polymod_meta.json` do mod é por sua conta.
  Vocais vão como `Voices.ogg` único (o jogo usa esse arquivo quando não há `Voices-<personagem>.ogg`).
- Eventos nunca são exportados (pedido do projeto). Por isso o "lado em foco" das seções só vai para o Psych (que o guarda na seção);
  Codename e V-Slice usam eventos de câmera para isso, e o app avisa na exportação.
- O app não converte áudio: MP3/WAV são copiados como estão, com aviso (as engines normalmente esperam .ogg).
- A calibração de áudio é do aparelho e **nunca** entra no chart nem no offset exportado.

## Importação

Psych (0.7.x e 1.0, detectado automaticamente), Codename (chart + `meta.json` na mesma seleção) e V-Slice (`-chart.json` +
`-metadata.json`, uma entrada por dificuldade). Tudo o que não cabe no editor é listado antes de confirmar: eventos, mudanças de
BPM, strumlines extras, colunas acima de 4 teclas, variações do V-Slice, parâmetros de notas, campos de skin do Psych, etc.
O Psych não guarda o nome da dificuldade no arquivo: ela é deduzida do nome (`musica-hard.json` → `hard`).

## Limitações conhecidas

- **Não testado em aparelho real** (ver a tabela no topo), principalmente o áudio com OGG/MP3 e a latência de cada celular.
- **BPM único por chart.** Mudanças de BPM vindas de importação são avisadas; os tempos em ms das notas são preservados.
- Apenas 4 teclas por lado (oponente + jogador).
- Sem editor/exportação de eventos (por decisão do projeto).
- Áudio não é convertido para OGG.
- Mudar o offset durante a reprodução reinicia o fluxo de áudio (uma pausa curta, sem perder a posição). Mudar a velocidade
  só reinicia quando o aparelho não informa a posição do áudio.

---

## Compilar

### Opção A — `build.sh` (usado para gerar o APK entregue)
Precisa de JDK 11+, das ferramentas do Android SDK (`aapt2`, `zipalign`, `apksigner`, `d8` ou `dx`) e de um `android.jar`
**API 34** (o código usa APIs acima da 26 só depois de checar `Build.VERSION.SDK_INT`; minSdk continua 26).

```bash
ANDROID_JAR=$ANDROID_HOME/platforms/android-34/android.jar \
BUILD_TOOLS=$ANDROID_HOME/build-tools/34.0.0 \
./build.sh
# resultado: build/ChartMaker-Mobile-1.1.1.apk
```
Sem keystore informado (`KEYSTORE`, `KS_PASS`, `KEY_PASS`, `KS_ALIAS`), o script cria uma chave de desenvolvimento em `~/.android/`.
Sem SDK, um `android.jar` API 34 pode ser montado a partir do `org.robolectric:android-all` (o `scripts/run-ui-tests.sh` mostra como).

### Opção B — Android Studio / Gradle (não testada)
Abra a pasta no Android Studio (AGP 8.5, compileSdk 34). Não há dependências externas. Se o AGP reclamar do atributo
`package` no `AndroidManifest.xml`, remova-o (o `namespace` já está no `app/build.gradle`).

### Testes
```bash
./scripts/run-core-tests.sh               # núcleo na JVM: PASSED 312  FAILED 0
./scripts/run-ui-tests.sh                 # interface no Robolectric (precisa de Maven; 1ª vez baixa ~600 MB)
SHOTS=depois ./scripts/run-ui-tests.sh    # prefixo das capturas em tools/uitest/target/shots
./scripts/run-ui-tests.sh TourTest        # uma classe
```
O núcleo cobre: JSON, edição/desfazer/seções/BPM, correções automáticas e cópia de seção, validação, salvamento/backup (ordem e
limpeza)/recuperação de arquivo corrompido/ZIP (com proteção contra "zip slip"), exportação nos 4 formatos com JSON válido e
reimportação idêntica, comparação com os charts oficiais do Bopeebo, projeto de exemplo, e o motor de áudio (medições acima).

---

## Arquitetura

`Projeto → Chart interno → Exportador específico → Arquivos da engine`

```
app/src/main/java/com/chartmaker/
  core/                    Java puro (sem Android), testável na JVM
    model/                 Project, Chart, Section, Note (formato interno, independente de engine)
    edit/ChartEditor       todas as edições + desfazer/refazer + correções automáticas
    validate/              ChartValidator (problemas comuns)
    export/                Exporter (interface), PsychV1, PsychV073, Codename, VSlice, Exporters (registro)
    imp/                   ImportService (detecção) + importadores
    storage/               ProjectStore (arquivos, backups, ZIP, marcador de sessão), ProjectJson
    audio/                 Mixer (Inst+Voices, reamostragem, velocidade, cliques e metrônomo), BufferedSource
                           (decodifica à frente numa thread própria), PlaybackClock,
                           Calibration (atraso do toque, tap tempo, offset), WavSource, PcmSource
    sample/                SampleProject (música original sintetizada + chart de exemplo)
    json/                  leitor/escritor JSON próprio
  mobile/                  Android
    MainActivity, Screen   pilha de telas (com transições)
    screens/               Projetos, Projeto, Config. do chart, Editor (+EditorView), Teste (+PlayfieldView),
                           Exportação, Configurações, Calibração, Tutorial
    audio/                 AudioPlayer (fluxo único → AudioTrack, relógio), DecoderSource (MediaCodec, recria se quebrar), WaveformLoader
    ui/                    Theme, U, Sheet (diálogos), Tour, Illustration, CoverDrawable, ícones vetoriais, componentes
```
Para adicionar uma engine: implemente `core.export.Exporter`, registre em `Exporters.all()` e acrescente um cartão em `ExportScreen`.
Novos tipos de nota já funcionam (o tipo é uma string livre em `Note.type`).

Desempenho: APK de ~190 KB, sem bibliotecas; a música é decodificada em blocos (não inteira na memória); a forma de onda ocupa
~100 bytes por segundo de música; desfazer guarda só referências.
