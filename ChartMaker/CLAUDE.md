# ChartMaker Mobile — contexto para o Claude Code

Editor de charts de Friday Night Funkin' para Android (Java puro, **sem AndroidX/bibliotecas**, UI construída em código).
Especificação original completa: `docs/ESPECIFICACAO.txt`. Guia do usuário, o que foi testado e onde, e decisões de formato: `README.md`.
O usuário (Heitor) escreve em português; responda em português (e todo texto da interface em português do Brasil).

## Estado atual (04/12/2026, versão 1.1.1, versionCode 3)
- `./build.sh` gera `build/ChartMaker-Mobile-1.1.1.apk` (~195 KB) com android.jar **API 34** (neste ambiente:
  `/opt/androidtools/android-34.jar`, montado a partir do `org.robolectric:android-all`). minSdk 26.
- `./scripts/run-core-tests.sh` → **312 verificações** na JVM (inclui o motor de áudio com aparelho simulado).
- `./scripts/run-ui-tests.sh [Classe]` → **19 testes** Robolectric 4.14.1 (Skia real), API 26 e 34: Flow, Tour, Shortcuts, Audio,
  Gallery, Smoke. `SHOTS=depois` define o prefixo das capturas em `tools/uitest/target/shots`. Capturas em `docs/capturas/{antes,depois}`.
- A **1.1.0** rodou no aparelho do usuário (Moto G23, Android 14): telas e exemplo (WAV) OK; música importada (MP3/OGG)
  tocava ~0,2 s e travava. Causa: `DecoderSource.read` tratava `off` como quadros (é posição no array, `2 × quadros`), a 2ª
  leitura estourava o array e matava a thread de áudio. Corrigido na 1.1.1 junto com a decodificação fora da thread de áudio
  (`BufferedSource`). **A 1.1.1 ainda não foi confirmada no aparelho.**
- Em emulador nunca rodou. O Robolectric não tem `MediaCodec` nem saída de áudio: lá o `AudioPlayer` cai no
  relógio do sistema (o `ShadowAudioTrack` lança `NoSuchMethodError` em `getPlaybackHeadPosition`; é do ambiente de teste, e o
  código captura cada chamada separadamente).
- O acesso a `dl.google.com` foi negado pelo usuário neste ambiente; não peça de novo.
- Gradle (`settings.gradle`, `build.gradle`, AGP 8.5) **não testado**.

## Próximos passos sugeridos (em ordem)
1. **Confirmar a 1.1.1 no Moto G23** com a mesma música (10:34) do vídeo: play do início e do meio, modo de teste, trocar
   velocidade, pular com o scrubber. Depois, emulador API 26: tocar OGG/MP3 reais (`DecoderSource`), ver se o
   `AudioTrack` dá timestamps (`AudioPlayer.preciseClock()`), fazer a calibração com e sem fone Bluetooth, e conferir no modo de teste
   se o atraso médio dos toques fica perto de 0 depois de calibrar.
2. Testar exportações num jogo real: Psych 1.0, Psych 0.7.3, Codename e V-Slice.
3. Medir RAM e CPU do mixer em reprodução longa no aparelho (alvo: sem engasgos com buffer de 90 ms).

## Regras do projeto (vindas do usuário)
- Não inventar campos/estruturas de JSON: os exportadores seguem o código-fonte oficial (fontes no README e nos Javadocs).
  Fixtures reais em `app/src/test/resources/real/`. Não mudar formatos exportados sem motivo.
- Sem editor/exportação de eventos.
- Sem bibliotecas externas; APK leve. APIs acima de 26 só com checagem de `Build.VERSION.SDK_INT`.
- Toda função exposta na UI precisa funcionar; **não afirmar que algo foi testado se não foi** (dizer onde foi testado).
- Prioridades: facilidade de charting > toque > exportação correta > desempenho/RAM > visual.
- A calibração de áudio é global do aparelho: nunca vai para o chart nem para a exportação.

## Arquitetura
`Projeto → Chart interno → Exportador → arquivos da engine`
- `core/` (sem Android): `model` (Note/Section imutáveis; Note.data 0-3 jogador, 4-7 oponente; tempos em ms),
  `edit/ChartEditor` (edições, undo/redo por snapshot, correções automáticas, cópia de seção), `validate`, `export`, `imp`,
  `storage/ProjectStore` (gravação atômica, backups com nome ordenável `yyyyMMdd-HHmmss-SSS[_NNN].json`, ZIP),
  `audio` (Mixer, PlaybackClock, Calibration, WavSource, PcmSource), `sample/SampleProject`, `json`.
- `mobile/`: `MainActivity` + `Screen` (pilha de telas com transições; `build()` roda de novo a cada exibição),
  `screens/*`, `audio/` (AudioPlayer, DecoderSource, WaveformLoader), `ui/` (Theme com tokens, U, Sheet, Tour, Illustration,
  IconButton, Icons, FlowLayout, CoverDrawable, Settings).

## Áudio (como funciona)
- Inst e Voices são decodificados em blocos e misturados num único fluxo PCM 16-bit estéreo, na taxa nativa da saída, por um
  `AudioTrack` novo a cada `play()` (buffer ≥ 90 ms, escrita não bloqueante em pedaços de 5 ms). Cliques das notas e metrônomo
  são sintetizados no mesmo fluxo (busca binária nas notas).
- `position()` = `mixer.chartAt(clock.smoothFrameAt(agora − audioLatencyMs))`. `chartTimeAtTouch(evento, true)` também desconta
  `tapLatencyMs`. Se a saída não der posição em 700 ms, usa o relógio do sistema (fixo para aquele player).
- Os marcadores de velocidade do Mixer usam um lock próprio (`markLock`) para a thread da UI nunca esperar um decode.
- **Nada decodifica na thread de áudio**: o `AudioPlayer` embrulha cada faixa num `BufferedSource` (thread "ChartMaker-decode",
  anel de ~2 s). `seek`/`read` nunca bloqueiam; faltou dado → silêncio sem fim de arquivo (`ended()` falso). Saltos curtos
  (< 0,5 s) para a frente esperam o decodificador em vez de reiniciá-lo (evita tempestade de seeks). `Mixer.prepare(400)` roda na
  thread de áudio antes do primeiro bloco, sem o lock do mixer. Falha definitiva → silêncio + `Listener.onDecodeFailure` (aviso).
- `PcmSource.read(out, off, n)`: `off` é índice no array (quadro i → `out[off + 2i]`). Toda fonte nova precisa de teste com
  `off ≠ 0` (foi o defeito da 1.1.0).
- `DecoderSource`: alimenta todas as entradas antes de esperar, travado = 1,5 s sem progresso, recria o codec em erro (até 2×),
  e se o `flush()` falhar passa a recriar o codec em toda busca. Log com a tag `ChartMaker` (nome do codec ao abrir).

## Convenções de tempo
- Offset: `tempo do chart = tempo do áudio + offset` (positivo = música começa depois), igual a Psych 1.0 e V-Slice.
- BPM único por chart (mudanças de BPM importadas são avisadas; tempos em ms preservados).

## UI (convenções)
- Use os tokens de `Theme` (`SP_*`, `R_*`, `TS_*`, `TOUCH`=48, `ANIM*`) e os componentes de `U` (`card`, `pressCard`, `header`,
  `note`, `chip`, `emptyState`, `spacer`, `choose`, `confirm`, `prompt`) e `Sheet` para diálogos.
- Espaçador flexível: `U.spacer(ctx)` (um `View` com `U.weight(1)` mede a altura toda e quebra layouts).
- Pincéis de contorno precisam de `setStyle(STROKE)` explícito.
- O tour (`ui/Tour`) fica sobre `android.R.id.content`; toques no "buraco" passam para o app, o resto é bloqueado. O passo atual
  fica em `Settings.editorTourStep()` (-1 = concluído/pulado).
