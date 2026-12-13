# Desktop Leve — launcher Android com cara de computador

Tela inicial para Android 8+ (API 26) com área de trabalho, barra de tarefas e menu Iniciar.
Kotlin + Views do próprio Android: sem Compose, sem AndroidX, sem bibliotecas.

**APK pronto:** [`apk/DesktopLeve-debug.apk`](apk/DesktopLeve-debug.apk) (debug, assinado, ~42 KB)

<img src="docs/desktop_dark.png" width="220"> <img src="docs/menu_dark.png" width="220"> <img src="docs/menu_light.png" width="220">

*(capturas geradas no Robolectric com apps de teste e um degradê no lugar do papel de parede)*

## O que tem

- **Launcher de verdade:** a Activity declara `MAIN` + `HOME` + `DEFAULT`, então o Android oferece o app como tela inicial.
- **Área de trabalho** com ícones fixados (grade que se ajusta à largura e à rotação).
- **Barra de tarefas** embaixo: botão Iniciar, caixa "Pesquisar" (abre o menu já com o teclado), bateria e relógio com data.
- **Menu Iniciar:** todos os apps em ordem alfabética, busca que ignora acentos ("camera" acha "Câmera"),
  e atalhos para papel de parede, tema e configurações.
- **Segurar um ícone:**
  - no menu Iniciar: Abrir, Fixar/Remover da área de trabalho, Informações do app, Desinstalar;
  - na área de trabalho: Abrir, Remover da área de trabalho, Informações do app, Desinstalar.
- **Segurar num espaço vazio** da área de trabalho: trocar papel de parede, alternar tema claro/escuro.
- **Papel de parede:** usa o do sistema (aparece por trás do launcher, sem custo de memória) e abre o seletor do Android para trocar.
- **Tema claro e escuro**, salvo entre usos.
- Na primeira vez, fixa sozinho telefone, mensagens, navegador, câmera, galeria e configurações (os que existirem).

## Por que é leve

- Sem dependências: só o framework e a stdlib do Kotlin, encolhida pelo ProGuard/R8 (o dex inteiro tem ~54 KB).
- Ícones carregados **sob demanda**, só dos itens visíveis, numa única thread, e guardados num cache LRU limitado
  (no máximo 1/16 da memória do app ou 8 MB). O cache é esvaziado quando o sistema pede memória.
- Listas com reciclagem de views (`GridView`/`ListView` + `BaseAdapter`).
- Nenhum serviço em segundo plano. Relógio e bateria só escutam broadcasts enquanto a tela inicial está visível.
- Sem animações próprias: o menu só aparece e some.

## Estrutura

```
app/src/main/AndroidManifest.xml
app/src/main/java/com/desktopleve/launcher/MainActivity.kt   tela, barra, menu, tema, relógio, bateria
app/src/main/java/com/desktopleve/launcher/Apps.kt           lista de apps, cache de ícones, adapter
app/src/main/res/                                            layouts, tema, ícones vetoriais
build-cli.sh                                                 build sem Gradle (foi o usado para gerar o APK)
```

## Compilar

**Android Studio / Gradle** (normal): abra a pasta `launcher/` e rode `./gradlew assembleDebug`.
O APK sai em `app/build/outputs/apk/debug/`.

**Linha de comando sem Gradle** (`build-cli.sh`): usa `aapt`, `dalvik-exchange`, `zipalign`, `apksigner`
(no Ubuntu: `apt install aapt dalvik-exchange zipalign apksigner`), `kotlinc` 2.x, ProGuard 7 e um `android.jar` da API 34:

```sh
ANDROID_JAR=/caminho/android.jar KOTLINC=/caminho/kotlinc/bin/kotlinc \
PROGUARD_CP=proguard-base.jar:proguard-core.jar:... ./build-cli.sh
```

## Instalar e deixar como tela inicial

1. Copie o APK para o celular e abra (permita "instalar apps desconhecidos" para o app que abriu o arquivo),
   ou pelo PC: `adb install DesktopLeve-debug.apk`.
2. Aperte o botão Home e escolha **Desktop Leve** → **Sempre**.
   Se não perguntar: Configurações → Apps → Apps padrão → App de tela inicial → Desktop Leve.
