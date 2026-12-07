# Psych Engine 1.0.4 — file formats (verified against the 1.0.4 source)

Contents: 1 folder layout · 2 pack.json · 3 chart · 4 audio · 5 character · 6 icons · 7 stage ·
8 week + story menu · 9 dialogue · 10 note types / events / scripts · 11 achievements ·
12 credits · 13 mod settings · 14 title screen + main menu · 15 misc

Song folder names are `formatToSongPath(name)`: lowercase, spaces and `~&;:<>#` become `-`,
`.,'"%?!` are removed. "Final Boss" → `final-boss`.

## 1. Folder layout (`mods/<ModFolder>/`)

```
pack.json  pack.png (150x150)
characters/<char>.json
images/characters/<Atlas>.png + .xml
images/icons/icon-<healthicon>.png          300x150 (normal | losing)
images/menucharacters/<char>.json + <Atlas>.png/.xml
images/menubackgrounds/menu_<weekBackground>.png   1280x386
images/storymenu/<weekfile>.png              week title, ~360x90
images/dialogue/<portrait>.json + atlas
images/achievements/<save>.png               150x150
images/credits/<icon>.png                    ~150x150
images/<stage folder>/...                    stage art
images/logoBumpin, gfDanceTitle(.json), titleEnter, titleBG, menuBG, menuDesat  (title/main menu)
stages/<stage>.json + <stage>.lua
weeks/<weekfile>.json
data/<song>/<song>-easy.json, <song>.json (normal), <song>-hard.json
data/<song>/script.lua, dialogue.json
data/achievements.json  data/credits.txt  data/settings.json  data/introText.txt
songs/<song>/Inst.ogg  Voices-Player.ogg  Voices-Opponent.ogg
music/*.ogg  sounds/*.ogg
custom_notetypes/<Name>.lua (+ .txt)   custom_events/<Name>.lua + <Name>.txt
scripts/*.lua   (run in every song while this mod is active)
```

## 2. pack.json

```json
{"name": "Vs. Someone", "description": "...", "restart": false, "runsGlobally": false,
 "color": [98, 62, 200], "discordRPC": "", "iconFramerate": 10}
```
`runsGlobally: true` makes the mod's files and `scripts/` active in every song, including base-game
songs and other mods. Choose it deliberately and tell the user which one you chose and why:
- false (default) for a normal mod with its own week/songs: its global scripts and replaced
  assets then can't break or change anything outside it.
- true only when the mod's point is to be used elsewhere (e.g. a character pack the user wants
  to pick in the Chart Editor for base songs) **and** it has no `scripts/` or replaced base
  assets (a global script would run in every song of every mod).

## 3. Chart (`data/<song>/<song>[-diff].json`)

```json
{
  "song": "Final Boss",
  "notes": [
    {"sectionNotes": [[strumTimeMs, lane, sustainMs], [t, lane, 0, "Note Type"]],
     "sectionBeats": 4, "mustHitSection": true, "gfSection": false,
     "altAnim": false, "changeBPM": false, "bpm": 175}
  ],
  "events": [[timeMs, [["Event Name", "value1", "value2"], ...]]],
  "bpm": 175, "needsVoices": true, "speed": 2.8, "offset": 0,
  "player1": "bf", "player2": "<opponent>", "gfVersion": "gf", "stage": "<stage>",
  "format": "psych_v1"
}
```
- With `"format": "psych_v1"`, lanes **0-3 are always the player, 4-7 the opponent**.
  `mustHitSection` only moves the camera. Without the format field the engine converts the
  chart as legacy, where 0-3 means "whoever mustHitSection points to" — a classic source of
  swapped charts.
- One section per bar (`sectionBeats: 4`); put each note in the section whose time it falls in.
- Difficulty files: normal has no suffix. Custom difficulties come from the week's `difficulties`.
- Built-in note types: `Alt Animation`, `Hey!`, `Hurt Note`, `GF Sing`, `No Animation`.
- Built-in events: `Add Camera Zoom`, `Alt Idle Animation`, `Camera Follow Pos`, `Change Character`
  (v1 `dad`/`bf`/`gf`, v2 character), `Change Scroll Speed`, `Hey!` (v1 `bf`/`gf`/empty = both,
  v2 seconds), `Play Animation` (v1 anim, v2 `dad`/`bf`/`gf`), `Play Sound`, `Screen Shake`,
  `Set GF Speed`, `Set Property`.

## 4. Audio

- `songs/<song>/Inst.ogg` + `Voices-Player.ogg` + `Voices-Opponent.ogg` (OGG Vorbis).
  The engine loads `Voices-<boyfriend.vocals_file or "Player">`, falls back to `Voices.ogg`,
  and separately `Voices-<dad.vocals_file or "Opponent">`. Split files mean a miss silences
  only the player. Do not ship `Voices.ogg` next to split files.
- Keep each file's peak below ~0.75: the three play summed.
- Encode: `ffmpeg -f s16le -ar 44100 -ac 2 -i raw -c:a libvorbis -q:a 5 out.ogg`.

## 5. Character (`characters/<char>.json`)

```json
{
  "animations": [
    {"anim": "idle", "name": "ghost idle", "fps": 24, "loop": false, "indices": [], "offsets": [0, 0]},
    {"anim": "singLEFT", "name": "ghost sing LEFT", "fps": 24, "loop": false, "indices": [], "offsets": [0, 0]},
    {"anim": "singDOWN", ...}, {"anim": "singUP", ...}, {"anim": "singRIGHT", ...},
    {"anim": "hey", ...}
  ],
  "vocals_file": "", "no_antialiasing": false, "image": "characters/Ghost",
  "position": [-170, -80], "healthicon": "ghost", "flip_x": false,
  "healthbar_colors": [98, 62, 200], "camera_position": [0, 0],
  "sing_duration": 6.1, "scale": 1, "_editor_isPlayer": false
}
```
- `name` is a frame-name **prefix** in the atlas. Miss animations (`singLEFTmiss`...) are for
  playable characters. Characters that bop left/right use `danceLeft`/`danceRight` with `indices`.
- Sizes for reference: Daddy Dearest frames ~470x735 at position [0,0]; BF ~415x418 at [0,350].
  Feet of everyone land around world y ≈ 860 on the default stage positions.
- position: world x = stage.opponent[0] + position[0]. Pick it so the feet anchor lands where you
  want: `sparrow.char_position((ax, ay), (w, h), scale)`. With `scale` ≠ 1 the frame's corner is
  drawn at `x + w/2 * (1 - scale)` (playAnim replaces the centring offset), which that helper
  compensates. If all frames share one canvas with the feet at the same spot, offsets stay [0,0].
- New player character, GF replacement, death character: see characters.md.

## 6. Health icons

`images/icons/icon-<name>.png`, 300x150: left 150x150 = normal, right 150x150 = losing.
(150x150 alone = no losing frame. Three frames = winning icon too.)

## 7. Stage

`stages/<stage>.json`:
```json
{"directory": "", "defaultZoom": 0.85, "isPixelStage": false, "stageUI": "normal",
 "boyfriend": [800, 110], "girlfriend": [450, 120], "opponent": [100, 100], "hide_girlfriend": false,
 "camera_boyfriend": [0, 0], "camera_opponent": [70, 80], "camera_girlfriend": [0, 0], "camera_speed": 1,
 "preload": {"images/mystage/back": 1}}
```
`stages/<stage>.lua` builds the art (see lua-api.md). Camera on the opponent =
dad midpoint + (150, -100) + camera_position + camera_opponent; on BF = midpoint + (-100, -100)
− camera_position + camera_boyfriend. Midpoint uses the frame size, so a tall canvas moves it.
Layers: back wall scroll 0.5-0.6, props 0.8-0.9, floor 1.0, foreground 1.2-1.3. Make them wide
enough for both camera targets at zoom ~0.85 (view ≈ 1506x847 world px).

## 8. Week and story menu

`weeks/<weekfile>.json`:
```json
{"songs": [["Insert Coin", "b1t", [98, 62, 200]], ["Power Up", "b1t", [70, 140, 230]]],
 "weekCharacters": ["b1t", "bf", "gf"], "weekBackground": "arcade", "weekBefore": "tutorial",
 "storyName": "Story subtitle", "weekName": "Vs. Someone", "freeplayColor": [98, 62, 200],
 "startUnlocked": true, "hiddenUntilUnlocked": false, "hideStoryMode": false,
 "hideFreeplay": false, "difficulties": ""}
```
`difficulties: ""` = Easy, Normal, Hard. Menu character `images/menucharacters/<char>.json`:
```json
{"image": "Menu_Ghost", "scale": 1, "position": [0, 0], "idle_anim": "ghost menu idle",
 "confirm_anim": "ghost menu hey", "flipX": false, "antialiasing": true}
```
Base menu Dad is ~206x367; BF and GF menu characters exist in the base game.

## 9. Dialogue

`data/<song>/dialogue.json`:
```json
{"dialogue": [{"portrait": "ghost", "expression": "talk", "text": "Boo!",
               "boxState": "normal", "speed": 0.04, "sound": "dialogue-blip"}]}
```
`boxState`: `normal` | `angry`. `sound` = sounds/<name>.ogg (default `dialogue`).
Base portraits: `bf` (talk, excited, pissed, shocked, confused) and `gf` (talk, shocked,
confused, demon). Custom portrait `images/dialogue/<portrait>.json`:
```json
{"image": "Ghost_Dialogue", "dialogue_pos": "left", "no_antialiasing": false,
 "position": [-40, -20], "scale": 0.85,
 "animations": [{"anim": "talk", "loop_name": "ghost talk talk", "loop_offsets": [0, 0],
                 "idle_name": "ghost talk idle", "idle_offsets": [0, 0]}]}
```
Frames ~500-700 px. Drawn size = frame × 0.7 × `scale`, placed at x = -60 (left),
640 - w/2 (center) or 1280 - w - 100 (right), y = 60, plus `position`, plus the same scale
corner shift as characters. The speech bubble covers y > ~455, so a bust must reach above it:
compute `position` with `sparrow.portrait_position(xml, dialogue_pos, scale)` (scale ~1.1 for
a 700x600 bust) and look at a mock-up with the bubble.
`loop_name` = mouth moving while text types, `idle_name` = after it ends.
Start it from `data/<song>/script.lua` (template in lua-api.md).

## 10. Note types, events, scripts

- `custom_notetypes/<Name>.lua` is loaded only when a chart uses `<Name>`; `<Name>.txt` optional.
- `custom_events/<Name>.lua` + `<Name>.txt` (the .txt is the Chart Editor description).
- `scripts/*.lua` run in every song while the mod is the current one; `data/<song>/script.lua`
  only in that song; `stages/<stage>.lua` with that stage.

## 11. Achievements (`data/achievements.json`)

```json
[{"save": "my_mod_fc", "name": "Perfect", "description": "FC the first song.", "hidden": false}]
```
`save` is the key (required). Icon: `images/achievements/<save>.png` 150x150.
Optional: `maxScore`, `maxDecimals` for counter achievements. Unlock from Lua with
`unlockAchievement('my_mod_fc')` (guard: `if unlockAchievement ~= nil`).

## 12. Credits (`data/credits.txt`)

```
Mod Name
Person::iconfile::What they did::https://link::HEXCOLOR
```
One line per row; a line without `::` is a section title. No trailing newline (it adds an
empty row). Icons: `images/credits/<iconfile>.png`.

## 13. Mod settings (`data/settings.json`)

```json
[{"name": "Glitch effects", "description": "...", "save": "glitchEffects", "type": "bool", "value": true},
 {"name": "Zoom", "save": "zoomMult", "type": "percent", "value": 1, "min": 0, "max": 2, "step": 0.1, "decimals": 1}]
```
Types: bool, int, float, percent, string (with `options`), keybind. Read with
`getModSetting('glitchEffects')` (may return nil before the player opens the menu: default it).

## 14. Title screen and main menu

These use the files of the **first mod in the Mods menu list** (Mods.loadTopMod) — tell the
user to move the mod to the top and restart.

- `images/gfDanceTitle.json`:
  ```json
  {"titlex": -10, "titley": 10, "startx": 70, "starty": 598, "gfx": 604, "gfy": 70,
   "backgroundSprite": "titleBG", "bpm": 110, "animation": "ghost title dance",
   "dance_left": [0,1,2,3,4,5,6,7], "dance_right": [8,9,10,11,12,13,14,15], "idle": false}
  ```
  `gfDanceTitle.png/.xml` is the dancer (indices are the 4-digit frame numbers), `idle: true`
  plays the whole prefix every 2 beats instead.
- `logoBumpin.png/.xml`: prefix `logo bumpin`, played on every beat (8 frames shrinking from
  ~1.07 to 1.0 scale looks right).
- `titleEnter.png/.xml`: prefixes `ENTER IDLE`, `ENTER PRESSED`, `ENTER FREEZE`. Draw it
  **white**: the engine tints it cyan→blue while idle.
- `titleBG.png` 1280x720 (backgroundSprite).
- `music/freakyMenu.ogg`: title + menus. Its BPM = `bpm` in the json. The intro texts run
  beats 1-16, the logo appears at beat 16 — start the drums there.
- `data/introText.txt`: lines `first--second`.
- Main menu: `images/menuBG.png` and `images/menuDesat.png`, 1286x730. The engine scales them
  by 1.175 and centers them: keep important art inside the central ~1090x620; menu items sit
  in the middle column. `menuDesat` is a light grayscale copy the engine tints on confirm.

## 15. Misc

- Pause music: `setPropertyFromClass('substates.PauseSubState', 'songName', 'my-loop')` in
  onCreate (PlayState resets it every song).
- Game over: chart fields `gameOverChar`, `gameOverSound`, `gameOverLoop`, `gameOverEnd`
  (make_charts.py `--game-over-*`); death character with `firstDeath`/`deathLoop`/`deathConfirm`.
  Full sequence, timing and Lua in characters.md §4-6.
