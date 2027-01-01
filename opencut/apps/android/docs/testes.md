# Testes

Resultados de 31/12/2026 e 01/01/2027. **Nenhum teste foi feito em aparelho físico.** Tudo rodou em um emulador Android 11 (API 30,
x86_64) sem aceleração de hardware, muito mais lento que um celular. Por isso não há aqui nenhum número de desempenho.

## Compilação e testes automatizados

Na pasta `opencut/apps/android`, com JDK 21:

| Comando | Resultado |
| --- | --- |
| `./gradlew testDebugUnitTest` | 15 testes, todos passam |
| `./gradlew lintDebug` | Nenhum erro; 11 avisos e 2 sugestões |
| `./gradlew assembleDebug` | Compila: `build/outputs/apk/debug/opencut-android-debug.apk` |
| `./gradlew assembleRelease` | Compila. Testado com uma chave descartável, fora do repositório |
| `./gradlew installDebug installDebugAndroidTest` e `adb shell am instrument -w app.opencut.android.debug.test/androidx.test.runner.AndroidJUnitRunner` | 6 testes: 5 passam e 1 é pulado no emulador |

O que cada um confere:

- **`TimelineTest`, `ProjectTest`:** regras da timeline e leitura e gravação do esquema v31, inclusive de um projeto
  de exemplo no formato do classic.
- **`ExportTest`:** exporta de verdade e confere cores, duração e se há som. Cobre corte, foto sozinha e sobreposta,
  texto, música, velocidade, rotação e mídia ausente. Vídeo sobre vídeo só é conferido em aparelho físico.
- **`PreviewTest`:** usa o player do app com duas camadas e confere os quadros desenhados depois de saltos e de edições.

## Resto do OpenCut

O app é uma pasta nova e não altera nenhum arquivo do OpenCut. Em uma cópia do commit `e668010`:

| Verificação | Resultado |
| --- | --- |
| Web, `bun run build` | Passa |
| Web, `bun run test` | Falha antes de rodar (`defineCacheKeyGenerator is not a function`). **Já falha sem o app Android** |
| Desktop, `cargo check --locked` | Passa, com rustc 1.100.1 em vez do 1.97.0 fixado no projeto |
| `moon` 2.3.3 | Reconhece `apps/android` e as tarefas. A execução pelo moon não foi testada |

Não há teste de Rust a rodar para o Android, porque o app não usa nem altera código Rust.

## Conferido à mão no emulador

Com a versão de release:

- Criar projeto, importar vídeo, foto e áudio pelo seletor do sistema, fechar o app à força e reabrir com tudo no lugar.
- Tocar até o fim, pausar, saltar pela régua e arrastar a timeline.
- Dividir, aparar, mover com encaixe, duplicar, excluir e desfazer.
- Texto com negrito, vídeo sobreposto, escala, rotação e opacidade pelo painel, arrasto na prévia, velocidade,
  volume, mudo da faixa e formato da tela.
- Exportar com o app em segundo plano, com progresso na tela e na notificação. Cancelar apaga o arquivo parcial.
- Salvar na galeria, salvar em uma pasta escolhida e abrir o compartilhamento. O vídeo salvo foi conferido com
  `ffprobe` e `ffmpeg`: imagem, texto, duração e
  som conferem, com as ressalvas de "Comportamentos que são do emulador".
- Renomear um arquivo usado: o clipe é marcado como ausente, a prévia segue com o resto, e "Localizar" o recupera.
- Celular em pé e deitado.

## Não testado

- Aparelho físico, tablet e outras versões do Android além da 11.
- Zoom com dois dedos na timeline, e escala e rotação com dois dedos na prévia.
- Vídeo HDR, 4K, HEVC e vídeos longos. Desempenho, memória, bateria e aquecimento.
- Compartilhar até o fim com outro app, chamada telefônica durante a exportação e disco cheio.
- TalkBack.

## Comportamentos que são do emulador

- O decodificador do emulador perde quadros depois de um salto. O Media3 espera por eles até 20 s em emuladores e
  0,5 s em aparelhos, então um salto pode demorar bastante aqui. O `PreviewTest` leva alguns minutos por isso.
- Com dois vídeos ao mesmo tempo, a exportação feita no emulador sai com defeito: a imagem fica até 4 quadros (0,13 s)
  atrás do som depois de uma troca de clipe, e quadros de um vídeo às vezes aparecem no outro. Marcar os quadros dentro
  do app mostrou que a composição está certa: a troca já vem do decodificador, e o atraso surge no codificador. Falta
  confirmar em um aparelho, com o teste `twoVideosAtOnce`, que é pulado no emulador, e com o passo 12 do roteiro.
- Com o decodificador por software (`c2.android.avc.decoder`), o sistema derruba o codec após cerca de 3 s sem
  progresso, o que já interrompeu uma exportação. O decodificador padrão do emulador não tem esse problema.
- Trocar de player pode passar do limite de 0,5 s do Media3. O app percebe e recria a prévia sozinho.

## Plano de teste de desempenho

Faça com a versão de release, em um aparelho de entrada e um intermediário, com a tela em brilho fixo e a bateria acima
de 50%. Para cada caso, anote o aparelho e a versão do Android.

| Caso | O que medir | Esperado |
| --- | --- | --- |
| Um vídeo 1080p de 30 s | Tempo até o primeiro quadro, quadros perdidos ao tocar | Sem travadas visíveis |
| Um vídeo 1080p de 10 min | Memória ao percorrer a timeline inteira | Estabiliza; não cresce sem parar |
| Vinte clipes curtos em sequência | Pausa na troca entre clipes | Sem tela preta entre eles |
| Dois vídeos sobrepostos, texto e música | Sincronia entre imagem e som, quadros perdidos | Som contínuo |
| Arrastar a timeline de um lado ao outro por 30 s | Atraso entre o dedo e a imagem | A interface não congela |
| Exportar 5 min em 1080p | Tempo total, pico de memória, temperatura | Termina, mesmo com a tela apagada |

```sh
adb shell dumpsys gfxinfo app.opencut.android          # quadros da interface
adb shell dumpsys meminfo app.opencut.android          # memória; repita a cada minuto
adb shell dumpsys thermalservice                       # aquecimento
adb logcat -s CompositionPlayer Editor Export          # erros da prévia e da exportação
```

## Roteiro manual em aparelho

1. Instale o APK, abra o app e toque em "New project".
2. Toque em "Add" e escolha um vídeo e uma foto. O app não deve pedir permissão de armazenamento.
3. Toque, pause e arraste a timeline. A imagem e o som devem acompanhar.
4. Selecione um clipe, arraste uma ponta para aparar e use "Split" no meio.
5. Segure um clipe e arraste para mudar a ordem.
6. Adicione um texto, um vídeo sobreposto e uma música. Na prévia, mova, amplie e gire com dois dedos.
7. Aproxime a timeline com dois dedos.
8. Desfaça tudo e refaça.
9. Gire o aparelho. Nada pode se perder.
10. Remova o app dos recentes e abra de novo. O projeto deve voltar igual.
11. Exporte em 1080p, saia do app e apague a tela. A notificação deve avançar até o fim.
12. Salve na galeria e abra o vídeo em outro app. Confira a sincronia entre imagem e som, em especial depois da primeira
    troca de clipe e onde há dois vídeos ao mesmo tempo. Repita com "Save to…" e "Share".
13. Exporte de novo e cancele no meio. O projeto deve continuar intacto.
14. Renomeie ou mova uma cópia de um vídeo usado no projeto. O clipe deve aparecer como "Arquivo não encontrado".

## Critérios de aceitação

| Critério | Situação |
| --- | --- |
| Instala e abre | Sim, no emulador |
| Usável por toque, em pé e deitado | Sim. Gestos com dois dedos não testados |
| Cria e reabre projetos | Sim |
| Importa sem permissão ampla de armazenamento | Sim |
| Mídia acessível depois de reiniciar o app | Sim |
| Prévia de verdade | Sim |
| Edição de verdade | Sim |
| Tocar, pausar e posicionar | Sim |
| Salva e restaura | Sim |
| Exporta um arquivo que toca, no local escolhido | Sim. Dois vídeos ao mesmo tempo: confirmar em aparelho, veja acima |
| Progresso, cancelamento e recuperação de falha na exportação | Progresso e cancelamento, sim. Falha durante a exportação não foi provocada pela interface |
| Sem congelar nem esgotar a memória | Sem casos com vídeos curtos. **Falta medir em aparelho, com vídeos longos** |
| Web e desktop intactos | Sim; nada deles foi alterado |
| Nada falso apresentado como pronto | Sim; o que falta está na [matriz](recursos.md) |
