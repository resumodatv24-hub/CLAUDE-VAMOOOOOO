# ChartMaker Mobile — contexto para o Claude Code

Editor de charts de Friday Night Funkin' para Android (Java puro, **sem AndroidX/bibliotecas**, UI construída em código).
Especificação original completa: `docs/ESPECIFICACAO.txt`. Guia do usuário e decisões de formato: `README.md`.
O usuário (Heitor) escreve em português; responda em português.

## Estado atual (04/12/2026)
- `./build.sh` gera `build/ChartMaker-Mobile-1.0.0.apk` (aapt2 + javac --release 8 + dx/d8 + zipalign + apksigner). Compila limpo.
- `./scripts/run-core-tests.sh` → 240 verificações passando (núcleo em Java puro, roda na JVM).
- **A camada Android (`app/src/main/java/com/chartmaker/mobile/**`) nunca foi executada** — o ambiente anterior não tinha emulador.
- Os arquivos Gradle (`settings.gradle`, `build.gradle`, `app/build.gradle`, AGP 8.5) **não foram testados**.
  Se o AGP reclamar do atributo `package` no `AndroidManifest.xml`, remova-o (o namespace está no `app/build.gradle`).
  Se usar Gradle, o `app/src/test/java/.../CoreTests.java` é um runner com `main()` (sem JUnit).

## Próximos passos sugeridos (em ordem)
1. **Rodar o app de verdade** (emulador API 26 e API 34, ou o aparelho do usuário: Moto G23, Android 14) e corrigir crashes.
   Uma revisão independente da camada Android foi iniciada e interrompida antes de terminar — refaça-a.
   Pontos de maior risco: `screens/EditorView.java` (gestos/modos de toque), `audio/AudioPlayer.java` (estados do MediaPlayer
   e sincronização), `audio/WaveformLoader.java` (MediaCodec), `Io.java` (escrita em pasta via SAF), ciclo de vida das telas em
   `MainActivity` (push/pop/replace chamam `build()` de novo a cada exibição; `onHidden` → `onDestroy` no pop).
2. Testar exportações num jogo real: Psych 1.0, Psych 0.7.3, Codename e V-Slice (abrir o chart exportado na engine).
3. Conferir o layout em retrato e paisagem no celular.

## Regras do projeto (vindas do usuário)
- Não inventar campos/estruturas de JSON: os exportadores seguem o código-fonte oficial (fontes citadas no README e nos Javadocs
  de cada exportador). Fixtures reais em `app/src/test/resources/real/` (Bopeebo oficial de Codename e V-Slice).
- Sem editor/exportação de eventos.
- Toda função exposta na UI precisa funcionar; não afirmar que algo foi testado/compilado se não foi.
- Prioridades: facilidade de charting > toque > exportação correta > desempenho/RAM > visual.
- Entrega principal: APK instalável + código-fonte + README.

## Arquitetura
`Projeto → Chart interno → Exportador → arquivos da engine`
- `core/` (sem Android): `model` (Note/Section imutáveis; Note.data 0-3 jogador, 4-7 oponente; tempos em ms),
  `edit/ChartEditor` (todas as edições + undo/redo por snapshot), `validate`, `export` (um Exporter por engine, registro em
  `Exporters`), `imp` (ImportService detecta formato), `storage` (ProjectStore: salvamento atômico, backups, ZIP, marcador de sessão),
  `json` (parser próprio).
- `mobile/`: `MainActivity` + `Screen` (pilha de telas), `screens/*`, `audio/*`, `ui/*` (Theme, Icons vetoriais, IconButton, FlowLayout, U).
- Compila contra `android.jar` API 23: não use APIs acima de 23 sem checar `Build.VERSION.SDK_INT` e sem um android.jar mais novo.

## Convenções de tempo
- Offset de áudio: `tempo do chart = tempo do áudio + offset` (positivo = música começa depois), igual a Psych 1.0 e V-Slice.
- BPM único por chart (mudanças de BPM importadas são avisadas; tempos em ms preservados).
