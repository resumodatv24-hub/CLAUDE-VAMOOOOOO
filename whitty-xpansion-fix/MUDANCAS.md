# V.S. Whitty: X-PANSION: scripts corrigidos para a versão de testes

Versão de destino: branch `preview/public-playtest` do FNF (v0.8.7 com a API de scripts nova, regra `>=0.8.0 <0.10.0`).
Os arquivos originais estão no primeiro commit desta pasta, então o `git diff` mostra cada mudança.

## Problemas que quebravam o mod

| Arquivo | Problema na versão de testes | Correção |
|---|---|---|
| `options/WhittyOptionsHandler.hxc`, `options/WhittyMenuOption.hxc`, `songs/overhead-pico.hxc`, `stages/whittyAlleyErect.hxc`, `stages/whittyAlleyBallisticErect.hxc`, `characters/whitty-ballistic.hxc` | `flixel.util.FlxSave` agora está **bloqueado** para mods, e o script nem carrega | As opções agora usam `Save.instance.getModOptions('whittyxpansion')` / `setModOptions(...)`, o save oficial para opções de mod |
| `dialogue/WhittyDialogueSystem.hxc`, `songs/lo-fight-pico.hxc` | O controle `CUTSCENE_ADVANCE` foi renomeado | Trocado para `CUTSCENE_NEXT`, inclusive no texto "Skip [ ... ]" |
| `menu/BonusWeekStoryMode.hxc` | `LoadingState.loadPlayState()` não existe mais | Trocado por `Transition.openPlayState(..., {transition: LoadingScreen(None, Fade('South')), shouldStopMusic: true})`, igual ao menu do modo história do jogo |
| `menu/BonusWeekStoryMode.hxc` | `funkin.util.assets.DataAssets` foi removido | Trocado por `funkin.assets.Assets.listDataFilesInPath('data/ui/storymenu/whittyplayers/')` |
| `menu/BonusWeekStoryMode.hxc` | `stickerSubState.switchingState` e `Paths.setCurrentLevel()` foram removidos, e havia um tipo `Hundrec` que não existe | Removidos; tipo trocado para `String`; `backButton` agora fica em `#if FEATURE_TOUCH_CONTROLS`, como no jogo |
| `characters/pico-whitty.hxc` | `get_CACHE_IMAGE_PATHS` e `get_CACHE_SOUND_PATHS` sumiram do Pico base, e o `override` dava erro | Trocados por `static function queryAssets(type, charId)`, o sistema novo de pré-carregamento. Também foi removido o `override` de `createHaymakerAssets`, que não existe na classe base |
| `characters/nene-standing.hxc` | `FlxSound._channel` não existe no flixel novo, `Timeline.frameCount` agora é só leitura e `Timeline.draw()` mudou de argumentos | O analisador agora usa `FlxG.sound.music._source` e é descartado com `dispose()`. A contagem de frames é recalculada, e o desenho usa um `AnimateDrawCommand` |
| `characters/bf-whitty.hxc` | `GameOverSubState.playBlueBalledSFX()` deixou de ser estático | `GameOverSubState.instance?.playBlueBalledSFX()` |
| `songs/lo-fight-pico.hxc`, `songs/overhead-pico.hxc`, `songs/ballistic.hxc`, `songs/overhead.hxc` | `createTextureAtlas`, `createSparrow` e `loadTexture` não aceitam mais a biblioteca (`'shared'`). No `createSparrow` o `'shared'` seria lido como **ID de mod** | Argumento `'shared'` removido. O jogo acha os arquivos na pasta antiga sozinho, pela camada de compatibilidade |
| `menu/LockBallisticPicoMix.hxc` | O construtor de `Lock` não aceita mais configurações, e a classe mudou de pacote | `new Lock(0, 0, índice)` e `import funkin.ui.charSelect.icons.Lock` |
| `options/WhittyMenuOption.hxc` | `AttractState.VIDEO_PATHS` agora é uma lista de `AssetPath`, não de `{path: ...}` | Usa `funkin.assets.Paths.video('videos/...')` |
| `options/WhittyMenuOption.hxc` | Os fundos dos menus mudaram de lugar (`assets/ui/main-menu/menu-bg.png` etc.), e `graphic.assetPath` não existe | As comparações aceitam o caminho antigo e o novo e usam `graphic.key`. O fundo do menu principal usa `FlxG.state.bg` em vez de `members[0]` |
| `modules/WhittyMedals.hxc` | Os eventos de script agora são reutilizados (pool). Ler `event.eventCanceled` dentro do timer de 0.6s lia um evento que já era outro | O cancelamento é checado só na hora do evento |
| `dialogue/WhittyDialogueSystem.hxc` | `parseMusicData(path, library, 1, true)` passava argumentos errados (a variação virava `'shared'`) | `parseMusicData(path)` |

## Ajustes menores (por segurança e clareza)

- `levels/bonusweek.hxc`: `extends ScriptedLevel` agora é `extends Level`, o mesmo que os scripts do jogo base usam.
- `import funkin.mobile.input.ControlsHandler` agora é `funkin.touch.input.ControlsHandler`, o novo local. O antigo ainda funciona por alias.
- `import funkin.Tallies` agora é `funkin.Highscore.Tallies`, onde a classe realmente fica.
- `menu/WhittyMainMenu.hxc`: checagem de `null` antes de ler a versão do mod.

## O que não foi alterado, porque continua funcionando

- Caminhos de imagens, sons, músicas, vídeos, fontes e shaders no formato antigo (`Paths.image(...)`, `Paths.music(..., 'shared')`, `Paths.font("vcr.ttf")`...). A versão de testes tem uma camada de compatibilidade (`funkin.modding.compat.Paths`) que redireciona esses caminhos sozinha.
- `VideoCutscene`, `CutsceneType`, `ScriptedModule`, `FunkinMemory` e `StickerSubState` continuam funcionando por aliases de compatibilidade.
- Sistema de diálogo próprio do mod, `isInCutscene`/`startCountdown()`, eventos de câmera (`CameraPanelEvent`), estágios, note kinds e menus do Freeplay: a API usada ainda existe.

## Avisos importantes

1. **Não deu para testar dentro do jogo.** As correções foram feitas comparando o código-fonte da versão 0.8.7 com o do `preview/public-playtest`. Se aparecer algum erro no log do Polymod, mande o texto que eu corrijo.
2. **As opções do mod voltam ao padrão uma vez.** O save antigo (`WhittyOptions` via `FlxSave`) não pode mais ser lido, então as opções começam em: menu Whitty "Always On", shaders ligados, tremida da Ballistic ligada.
3. O `_polymod_meta.json` do mod (não estava no zip) precisa de um `api_version` aceito pela versão de testes, por exemplo `"0.8.0"`. A regra é `>=0.8.0 <0.10.0`.
4. O ID `whittyxpansion` usado nas opções é o mesmo que o mod já usava em `WhittyMainMenu.hxc`. Se a pasta ou o ID do mod forem diferentes, troque nos arquivos.
