# Auditoria do OpenCut e decisão de arquitetura do app Android

Registro de decisão (ADR). Data da auditoria: 31/12/2026.

## Estado do repositório

| Repositório | Commit | Situação |
| --- | --- | --- |
| `OpenCut-app/editor` (alvo) | `e668010778568641babef2cc40be4703ae6916d6`, branch `main` | Reescrita em andamento, licença MIT, 130 arquivos |
| `OpenCut-app/opencut-classic` (referência) | `cf5e79e919144200294fb9fed22a222592a0aeea` | Arquivado, licença MIT, editor web completo |

A issue de acompanhamento da reescrita não foi lida: a API do GitHub desse repositório não era acessível no ambiente usado.

**Conclusão: nenhum recurso de edição funciona hoje no repositório alvo.** Não há modelo de projeto, timeline,
compositor, exportação nem persistência. A paridade só pode ser medida contra o `opencut-classic`.

Escala: 1 pronto e utilizável, 2 parcial, 3 só esqueleto, 4 planejado e ausente, 5 sem suporte ou desconhecido.

| Subsistema (repositório alvo) | Onde | Nota | Observação |
| --- | --- | --- | --- |
| Editor web | `apps/web` (`/editor`) | 3 | Mostra "Coming soon."; só há componentes de interface |
| Editor desktop | `apps/desktop` | 3 | Janela GPUI com quatro painéis de texto fixo. O README avisa: "Right now this is just a window that opens" |
| API | `apps/api` | 3 | Só `health` e `echo` |
| Núcleo Rust compartilhado | `crates/` | 4 | `# 'crates/*'` está comentado no workspace; não existe código Rust de edição |
| Mídia e FFmpeg | `crates/media/setup` | 2 | Baixa o FFmpeg 8.1.3 LGPL para Windows e Linux. Não há pacote para Android nem código que o use |
| Timeline, clipes, faixas, preview, compositor, efeitos, máscaras, áudio, exportação | ausente | 4 | |
| Persistência, migrações, salvamento automático | ausente | 4 | |
| Ligações Rust/WASM/FFI | ausente | 4 | |
| Testes automatizados | ausente | 4 | `bun run test` não tem nenhum teste e falha ao iniciar |
| Tarefas de build (moon, `.prototools`) | raiz | 1 | |
| Android e iOS | ausente | 4 | Citados no README |

## O que dá para reaproveitar

- **Do repositório alvo:** a marca (`brand/`), a paleta e a organização de `apps/*` com moon.
- **Do classic, como referência de comportamento:** o esquema de projeto (versão 31), o tempo em 120.000 tiques por
  segundo, as regras de dividir, aparar e ajustar velocidade, o encaixe na tela, a geometria do texto e a conversão de
  volume em dB. O app usa os mesmos nomes de campos; um teste lê um projeto no formato v31.
- **Do classic, para o futuro:** os crates Rust `time`, `gpu`, `effects`, `masks` e `compositor`. Eles passam no
  `cargo check --target aarch64-linux-android`. Isso prova só a checagem de tipos: não foram ligados nem executados
  em Android.

## Partes dependentes de plataforma

- GPUI só cita macOS, Windows e Linux, então a interface desktop não roda em Android.
- O classic usa WebCodecs, WebGPU/WASM, OPFS e IndexedDB, que são APIs do navegador.
- Os binários de FFmpeg do repositório não cobrem Android.

## Opções avaliadas

| Opção | Resultado |
| --- | --- |
| Interface web em WebView | Recusada. A web atual é uma página "Coming soon."; a do classic é de desktop, está arquivada e depende de APIs que o WebView não garante |
| GPUI no Android | Recusada. Não há suporte |
| Núcleo Rust por JNI | Adiada. Não existe núcleo no repositório alvo, e trazer o do classic criaria uma cópia de código arquivado que o projeto está reescrevendo |
| **Kotlin, Jetpack Compose e Media3** | **Escolhida** |

## Decisão

App nativo em `apps/android`: Compose na interface e Media3 1.11.2 na mídia.

- `Render.kt` transforma o projeto em uma única `Composition`. O preview (`CompositionPlayer`) e a exportação
  (`Transformer`) usam essa mesma composição, por isso o que se vê é o que se exporta.
- Decodificação e codificação passam pelo `MediaCodec`, que usa o hardware do aparelho quando ele existe.
- `Timeline.kt` e `Project.kt` são Kotlin puro, testáveis sem aparelho.
- Não há código nativo próprio, então um único APK serve para todas as arquiteturas.

**Por que duplicar regras da timeline em Kotlin.** Hoje não existe núcleo compartilhado para chamar. A duplicação fica
em dois arquivos com testes. Quando o núcleo Rust da reescrita existir, `Timeline.kt` vira uma chamada a ele e um
compositor compartilhado entra no lugar de `Render.kt`; interface, importação e exportação não mudam.

## Bloqueios e riscos

- **O esquema da reescrita não está definido.** O app segue o v31 do classic; se o OpenCut adotar outro, será preciso
  uma migração. O classic também não exporta arquivo de projeto, então ainda não há troca de projetos na prática.
- **`CompositionPlayer` é experimental no Media3.** Atualizações podem mudar a API. Ele também não se recupera de
  erros; o app o substitui quando isso acontece.
- **Com várias camadas de vídeo, o Media3 trava depois de um salto ou de uma edição.** Acontece na 1.11.2 e na
  1.12.0-rc02. `SeekableVideoGraph.kt` contorna isso mexendo em campos privados da biblioteca, por reflexão. Ao trocar
  a versão do Media3, rode o `PreviewTest`: ele falha se o contorno parar de funcionar.
- **Codecs variam por fabricante.** Várias camadas exigem vários decodificadores ao mesmo tempo, e aparelhos simples
  têm poucos.
- **O OpenCut não aceita contribuições externas neste momento**, segundo o README. Este app vive em um repositório
  separado.
