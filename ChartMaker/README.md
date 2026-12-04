# ChartMaker Mobile 1.0.0

Editor de charts de Friday Night Funkin' para Android (8.0 ou superior), feito para tela de toque.
Cria, edita, testa, importa e exporta charts para **Psych Engine 1.0+**, **Psych Engine 0.7.3 ou anterior**,
**Codename Engine** e **FNF V-Slice**. Funciona 100% offline.

APK: `ChartMaker-Mobile-1.0.0.apk` (≈140 KB, sem bibliotecas externas).

---

## Situação real desta versão (leia antes)

| Item | Situação |
|---|---|
| Compilação do APK | ✅ Compilado e assinado (`apksigner verify`: esquemas v2/v3 OK; minSdk 26, targetSdk 34) |
| Núcleo (modelo, importadores, exportadores, validação, salvamento, backup, ZIP) | ✅ Testado na JVM: 240 verificações automáticas passando, incluindo charts oficiais reais |
| Interface Android (telas, editor, áudio, modo de teste) | ⚠️ **Compila, mas não foi executada em aparelho nem emulador** — o ambiente de desenvolvimento não tinha emulador Android. Foi revisada linha a linha, mas pode haver erros que só aparecem rodando |
| Build pelo Android Studio/Gradle | ⚠️ Arquivos Gradle incluídos, mas **não testados** (o ambiente não tinha acesso ao repositório Maven do Google). O APK entregue foi gerado pelo `build.sh` |

Se algo der erro no celular, o app grava um relatório e mostra os detalhes técnicos na próxima vez que for aberto
(tela "Recuperação") — mande esse texto para corrigir.

---

## Instalação

1. Copie `ChartMaker-Mobile-1.0.0.apk` para o celular e toque nele.
2. Permita "Instalar apps desconhecidos" para o app de arquivos/navegador, se o Android pedir.
3. O APK é assinado com uma chave de desenvolvimento própria (não é da Play Store). Para instalar uma versão futura
   assinada com outra chave, desinstale esta antes (exporte seus projetos em .zip primeiro).

Nenhuma permissão de armazenamento é pedida: arquivos são escolhidos pelo seletor do sistema (Storage Access Framework).

---

## Como usar (resumo)

1. **Tela inicial** → `+ Novo projeto` (nome e capa opcional). Menu ⋮ de cada projeto: abrir, renomear, alterar/remover capa,
   duplicar, restaurar backup, exportar projeto (.zip) e excluir (com confirmação). O botão de importar no topo traz um projeto .zip.
2. **Projeto** → `+ Novo chart`: nome da música, artista, BPM, velocidade das notas, nome e nível da dificuldade, personagens
   (oponente, jogador, GF), cenário, música (Inst) e vocais (Voices) em OGG/MP3/WAV, e offset da música.
3. **Editor**
   - Grade vertical com LEFT/DOWN/UP/RIGHT; mostra **Ambos** os lados (oponente à esquerda, jogador à direita), só o **Jogador** ou só o **Oponente**.
   - Ferramentas: **✎ Notas** (toque = coloca; toque na nota = apaga; arrastar = hold), **▢ Selecionar** (toque, seleção em caixa,
     arrastar para mover no tempo e entre colunas, bolinha no fim do hold = comprimento) e **✋ Rolar**.
   - Em qualquer ferramenta: régua da esquerda ou dois dedos rolam; pinça = zoom (passos visíveis); a grade rola sozinha ao arrastar perto das bordas.
   - Barra de seleção: excluir, duplicar, copiar, recortar, colar (na linha de reprodução), hold −/+, espelhar, trocar lado, tipo da nota, selecionar seção.
   - Tempo: seção anterior/próxima, ±1 batida, zoom, barra de progresso, "ir para" (toque no tempo), BPM, velocidade de reprodução (0,25×–1,5×), offset.
   - Seções: comprimento em batidas, lado em foco (jogador/oponente), flags GF/Alt (Psych), nova seção, duplicar, excluir, selecionar notas.
   - Snap de 1/4 a 1/128; tipos de nota (Normal, Alt Animation, Hey!, Hurt Note, GF Sing, No Animation ou personalizado).
   - Desfazer/refazer (100 níveis), forma de onda, som de clique nas notas, verificação de problemas (duplicadas, nota dentro de hold, fora das seções, etc., com "ir até" e remoção automática de duplicadas).
4. **Testar** (botão ◎): toca a música a partir da posição atual; 4 faixas de toque; Sick/Good/Bad/Shit/Erros, combo, precisão,
   holds soltos e atraso médio dos toques; jogar como jogador ou oponente, ou autoplay; voltar ao editor pelo botão voltar.
5. **Exportar**: escolha a engine → (Psych: escolha a versão) → selecione as dificuldades, nome da música/pasta, pasta raiz (mod),
   incluir áudio → "Validar" mostra erros, avisos e a lista exata de arquivos → salve **numa pasta** ou **como ZIP**.

Salvamento automático <1 s após cada alteração (gravação atômica); backups automáticos ao abrir e a cada 5 min de edição
(10 mais recentes); recuperação após fechamento inesperado; tutorial na primeira abertura; temas Escuro, Preto (AMOLED) e Claro.

---

## Engines com exportação funcional

Os formatos foram tirados do código-fonte oficial de cada engine (não há campos inventados):

| Engine | Arquivos gerados | Fonte consultada |
|---|---|---|
| **Psych Engine 1.0.0+** | `data/<música>/<música>[-dif].json` com `"format": "psych_v1"`; notas `[tempo, coluna, sustain, tipo]` com colunas **absolutas** (0-3 jogador, 4-7 oponente); campo `offset`. Áudio em `songs/<música>/Inst.ogg`, `Voices.ogg` | ShadowMario/FNF-PsychEngine (branch main): `backend/Song.hx`, `PlayState.generateSong`, `ChartingState` |
| **Psych Engine 0.7.3 ou inferior** | Mesmo caminho; JSON `{"song": {...}}`; colunas **relativas** a `mustHitSection` de cada seção; sem `offset` | Tag 0.7.3: `backend/Song.hx`, `backend/Section.hx`, `ChartingState.addSection/saveLevel` |
| **Codename Engine** | `songs/<música>/charts/<dif>.json` (`codenameChart`, `strumLines` oponente/jogador/GF, `noteTypes`, `scrollSpeed`, `chartVersion` 1.6.0), `songs/<música>/meta.json`, `songs/<música>/song/Inst.ogg`, `Voices.ogg` | CodenameCrew/CodenameEngine: `ChartData.hx`, `Chart.hx`, `Paths.hx` + chart oficial do Bopeebo |
| **FNF V-Slice** | `data/songs/<id>/<id>-chart.json` (versão 2.0.0, todas as dificuldades) e `<id>-metadata.json` (versão 2.2.4, `timeChanges`, `playData`, `ratings`, `offsets`), `songs/<id>/Inst.ogg`, `Voices.ogg` | FunkinCrew/Funkin: `SongData.hx`, `SongRegistry.hx`, `Song.hx`, `Paths.hx` + arquivos oficiais do Bopeebo |

Detalhes:
- Psych: a dificuldade "normal" vira `musica.json` (sem sufixo), como o Psych procura; há opção para gerar `musica-normal.json`.
  Para a música aparecer no menu, ela ainda precisa estar numa week (`weeks/*.json`) do seu mod — o app não gera weeks.
- V-Slice: os arquivos seguem a estrutura de `assets/`. Para um mod Polymod, o `_polymod_meta.json` do mod é por sua conta.
  Vocais vão como `Voices.ogg` único (o jogo usa esse arquivo quando não há `Voices-<personagem>.ogg`).
- Eventos nunca são exportados (pedido do projeto). Por isso o "lado em foco" das seções só vai para o Psych (que o guarda na seção);
  Codename e V-Slice usam eventos de câmera para isso — o app avisa na exportação.
- O app não converte áudio: MP3/WAV são copiados como estão, com aviso (as engines normalmente esperam .ogg).

## Importação

Psych (0.7.x e 1.0, detectado automaticamente), Codename (chart + `meta.json` na mesma seleção) e V-Slice (`-chart.json` +
`-metadata.json`, uma entrada por dificuldade). Tudo o que não cabe no editor é listado antes de confirmar: eventos, mudanças de
BPM, strumlines extras, colunas acima de 4 teclas, variações do V-Slice, parâmetros de notas, campos de skin do Psych, etc.
O Psych não guarda o nome da dificuldade no arquivo: ela é deduzida do nome (`musica-hard.json` → `hard`).

## Limitações conhecidas

- **BPM único por chart.** Mudanças de BPM vindas de importação são avisadas; os tempos em ms das notas são preservados.
- Apenas 4 teclas por lado (oponente + jogador).
- Sem editor/exportação de eventos (por decisão do projeto).
- Áudio não é convertido para OGG.
- Interface não testada em aparelho real (ver tabela no topo).

---

## Compilar

### Opção A — `build.sh` (usado para gerar o APK entregue)
Precisa de JDK 11+ e das ferramentas do Android SDK (`aapt2`, `zipalign`, `apksigner`, `d8` ou `dx`) e de um `android.jar` (API 23+).

```bash
ANDROID_JAR=$ANDROID_HOME/platforms/android-34/android.jar \
BUILD_TOOLS=$ANDROID_HOME/build-tools/34.0.0 \
./build.sh
# resultado: build/ChartMaker-Mobile-1.0.0.apk
```
Sem keystore informado (`KEYSTORE`, `KS_PASS`, `KEY_PASS`, `KS_ALIAS`), o script cria uma chave de desenvolvimento em `~/.android/`.

### Opção B — Android Studio / Gradle (não testada)
Abra a pasta no Android Studio (AGP 8.5, compileSdk 34). Não há dependências externas. Se o AGP reclamar do atributo
`package` no `AndroidManifest.xml`, remova-o (o `namespace` já está no `app/build.gradle`).

### Testes do núcleo (JVM, sem Android)
```bash
./scripts/run-core-tests.sh     # PASSED 240  FAILED 0
```
Cobrem: JSON, edição/desfazer/seções/BPM, validação, salvamento/backup/recuperação de arquivo corrompido/ZIP (inclui proteção contra
"zip slip"), exportação nos 4 formatos com JSON válido e reimportação idêntica (tempo, coluna, sustain, tipo), comparação da
estrutura exportada com os charts oficiais do Bopeebo (Codename e V-Slice) e verificação das colunas do Psych contra a lógica do
`PlayState` de cada versão.

---

## Arquitetura

`Projeto → Chart interno → Exportador específico → Arquivos da engine`

```
app/src/main/java/com/chartmaker/
  core/                    Java puro (sem Android), testável na JVM
    model/                 Project, Chart, Section, Note (formato interno, independente de engine)
    edit/ChartEditor       todas as edições + desfazer/refazer (snapshots baratos de objetos imutáveis)
    validate/              ChartValidator (problemas comuns)
    export/                Exporter (interface), PsychV1, PsychV073, Codename, VSlice, Exporters (registro)
    imp/                   ImportService (detecção) + PsychImporter, CodenameImporter, VSliceImporter
    storage/               ProjectStore (arquivos, backups, ZIP, marcador de sessão), ProjectJson
    json/                  leitor/escritor JSON próprio
  mobile/                  Android
    MainActivity, Screen   pilha de telas
    screens/               Projetos, Projeto, Config. do chart, Editor (+EditorView), Teste (+PlayfieldView), Exportação, Configurações, Tutorial
    audio/                 AudioPlayer (MediaPlayer + relógio interpolado), WaveformLoader (MediaCodec → picos em cache), HitSound
    ui/                    tema, ícones vetoriais, componentes
```
Para adicionar uma engine: implemente `core.export.Exporter`, registre em `Exporters.all()` e acrescente um cartão em `ExportScreen`.
Novos tipos de nota já funcionam (o tipo é uma string livre em `Note.type`).

Desempenho: APK de ~140 KB, sem bibliotecas; a música é tocada em streaming (não é decodificada inteira na memória); a forma de onda
ocupa ~100 bytes por segundo de música; desfazer guarda só referências.
