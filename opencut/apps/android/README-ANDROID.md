# OpenCut para Android

Editor de vídeo nativo para celular e tablet. Funciona sem conta e sem internet: o app nem pede a permissão de rede,
e nenhum arquivo sai do aparelho sem que você toque em compartilhar.

- [Auditoria do OpenCut e decisão de arquitetura](docs/auditoria.md)
- [Matriz de recursos](docs/recursos.md)
- [Testes, resultados e roteiro manual](docs/testes.md)

## Requisitos para compilar

- JDK 17 ou mais novo (testado com o 21).
- Android SDK com `platforms;android-37.1` e `build-tools;36.0.0`.
- O caminho do SDK em `ANDROID_HOME` ou em `local.properties` (`sdk.dir=/caminho/do/sdk`).

Não é preciso NDK, Rust nem FFmpeg. O Gradle 9.9.4 vem pelo wrapper, com o hash conferido no download.

## Compilar e instalar

```sh
cd opencut/apps/android
./gradlew assembleDebug        # build/outputs/apk/debug/opencut-android-debug.apk
./gradlew installDebug         # instala no aparelho conectado por USB
./gradlew testDebugUnitTest lintDebug
./gradlew connectedDebugAndroidTest   # precisa de aparelho ou emulador
```

Para usar dentro do repositório do OpenCut, copie esta pasta para `apps/android`. O `moon.yml` já segue o padrão dos
outros apps: `moon run android:build`.

O APK de debug é grande e mais lento. Para avaliar desempenho, use o de release.

## Gerar a versão de release

1. Crie uma chave fora do repositório:
   ```sh
   keytool -genkeypair -keystore ~/opencut.jks -alias opencut -keyalg RSA -keysize 4096 -validity 10000
   ```
2. Crie `keystore.properties` nesta pasta. O arquivo é ignorado pelo Git; nunca o publique.
   ```properties
   storeFile=/caminho/absoluto/opencut.jks
   storePassword=...
   keyAlias=opencut
   keyPassword=...
   ```
3. Rode `./gradlew assembleRelease` para o APK ou `./gradlew bundleRelease` para o AAB da Play Store.

Sem `keystore.properties`, o release compila, mas sai sem assinatura e não instala.

## Versões do Android

- **Mínima: Android 8.0 (API 26).** É a primeira com ícone adaptável e canais de notificação, o que evita código
  alternativo só para versões antigas.
- **Alvo: Android 16 (API 36).**
- O salvamento direto na galeria exige Android 10. No 8 e no 9, use "Salvar em…".

## Permissões

| Permissão | Motivo |
| --- | --- |
| Serviço em primeiro plano (`dataSync`, `mediaProcessing`) | A exportação continua com o app em segundo plano |
| Notificações | Mostrar o progresso da exportação. Se negada, a exportação funciona igual |
| Manter ativo (`WAKE_LOCK`) | O aparelho não dorme no meio da exportação |

Não há permissão de armazenamento. Os arquivos vêm do seletor do sistema, e o app guarda o acesso só aos escolhidos.
Quando o seletor não permite acesso duradouro, o app faz uma cópia privada. Ele nunca altera nem apaga os originais.

## Formatos

- **Entrada:** o que o aparelho decodifica. Em geral MP4, MOV, MKV e WebM com H.264, H.265, VP9 ou AV1; MP3, AAC, WAV,
  OGG e FLAC; JPEG, PNG, WebP e HEIC. GIF entra como imagem parada.
- **Saída:** MP4 com H.264 e AAC, com o lado menor em 480, 720 ou 1080 pixels. Os vídeos mantêm a
  taxa de quadros original; fotos e vãos saem a 30 quadros por segundo.
- Vídeo HDR é convertido para SDR no Android 10 ou mais novo.

## Onde ficam os projetos

Em `files/projects/<id>/`, na área privada do app: `project.json` no esquema v31 do `opencut-classic`, `media.json` com
a lista de mídias e `media/` com as cópias. Cada edição é salva na hora. Desinstalar o app apaga os projetos; os vídeos
exportados para a galeria ficam.

## Limitações

- Ainda não há: transições, máscaras, desfoque, quadros-chave, figurinhas, legendas automáticas, modos de mesclagem,
  forma de onda, fundo colorido ou desfocado e exportação WebM. Veja a [matriz](docs/recursos.md).
- O texto fica sempre acima dos vídeos sobrepostos.
- Não há importação nem exportação de arquivo de projeto; o classic também não tem esse formato.
- Mover ou apagar o arquivo original deixa o clipe marcado como ausente. Use "Localizar" para apontar o novo arquivo.
- Várias camadas de vídeo exigem vários decodificadores. Em aparelhos simples, o preview pode falhar com muitas.
