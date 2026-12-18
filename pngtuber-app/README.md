# PNG Tuber Studio (Android)

App Android só de PNGTuber: seu avatar em PNG abre a boca e dá um pulinho quando você fala.

**Instalar:** baixe `apk/PNGTuberStudio.apk` no celular e abra (permita "instalar apps desconhecidos").
Android 8 ou mais novo.

## Como funciona
1. Em **Avatar e expressões**, adicione suas imagens (parado e falando; piscando é opcional).
2. Em **Testar avatar e microfone**, ajuste a **sensibilidade do microfone** vendo a barrinha.
3. Toque em **Gravar a tela com o avatar** e aceite a captura (tela inteira). O app sai da frente.
4. Abra o jogo com o celular **na horizontal**. O avatar flutua por cima e abre a boca/dá um pulinho quando você fala.
5. Só o avatar fica na tela (não há menu, então o vídeo pega a tela inteira, limpa). **Toque no avatar** para trocar
   a expressão e arraste para mudar de lugar. Para parar, toque em **Parar gravação** na notificação (ou volte ao app).
   O vídeo vai para *Filmes/PNGTuber*.

## Detalhes
- **Avatar em lugar fixo:** em Configurações → *Posição do avatar*: livre (arrastar), fixo onde você deixou,
  ou fixo num dos 4 cantos da tela. Fixo, tocar no avatar ainda troca a expressão, mas ele não sai do lugar.
- **Som:** sua voz + o som do jogo (Android 10+; alguns jogos bloqueiam a captura).
- 720p/1080p, 30/60 fps, tamanho do avatar flutuante.
- Animação: pulinho (altura/duração, ou pulando enquanto fala), piscar, respirar, efeito ao trocar de expressão,
  tremer ao gritar, escurecer quando calado, espelhar.
- **Só o avatar flutuante:** mesmo avatar, sem gravar, para usar com o app de live que você já usa.
- O app começa sem personagem: o avatar é todo seu.

## Compilar
```
./gradlew assembleRelease     # gera app/build/outputs/apk/release/app-release.apk
./gradlew testReleaseUnitTest # tira prints das telas em app/build/shots (Robolectric)
```
O GitHub Actions (`.github/workflows/build-apk.yml`) também gera o APK a cada push.
