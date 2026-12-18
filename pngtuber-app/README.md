# PNG Tuber Studio (Android)

App Android só de PNGTuber: seu avatar em PNG abre a boca e dá um pulinho quando você fala.

**Instalar:** baixe `apk/PNGTuberStudio.apk` no celular e abra (permita "instalar apps desconhecidos").
Android 8 ou mais novo.

## O que tem
- **Palco**: avatar ao vivo reagindo ao microfone, botões de expressão, botão de gravar (MP4 com áudio, salvo em *Filmes/PNGTuber*).
- **Pulinho** rápido ao começar a falar (ou pulando enquanto fala, ou desligado), com altura e duração ajustáveis.
- **Botões de expressão escondidos no vídeo final** (opção liga/desliga). O vídeo é desenhado direto no codificador, então a tela pode ter botões e o vídeo sai limpo.
- **Expressões ilimitadas**, cada uma com 4 imagens: parado, falando, piscando e piscando falando (as duas últimas opcionais). Reordene arrastando.
- Piscar automático, respiração quando calado, efeito ao trocar de expressão, tremidinha ao gritar, escurecer quando calado, espelhar.
- Fundo: chroma verde/azul/magenta, cores ou imagem da galeria.
- Vídeo 9:16, 16:9 ou 1:1, em 720p ou 1080p.
- Trocar expressão pelos botões de volume, ou teclas 1–9 de um teclado Bluetooth (espaço grava/para).
- **Tela limpa**: esconde todos os controles (para usar com gravador de tela ou app de live).
- **Avatar flutuante**: fica por cima de qualquer app (jogo, live), com fundo transparente. Arraste para mover, toque para trocar a expressão.
- Vem com um avatar de exemplo com 5 expressões.

## Compilar
```
./gradlew assembleRelease     # gera app/build/outputs/apk/release/app-release.apk
./gradlew testReleaseUnitTest # tira prints das telas em app/build/shots (Robolectric)
```
O GitHub Actions (`.github/workflows/build-apk.yml`) também gera o APK a cada push.
