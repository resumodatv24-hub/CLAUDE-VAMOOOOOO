# Custom player, GF replacement and custom game over (Psych 1.0.4)

Read this when the mod changes who stands on the player's side or in GF's place, or wants
its own death screen. Everything here was checked against the 1.0.4 source.

Contents: 1 placement math · 2 custom player (new BF) · 3 GF replacement ·
4 custom game over · 5 drawing a duo death animation · 6 Lua during the game over

## 1. Placement math (all characters, menu characters, portraits)

- Stage json gives a group position; the character's json `position` is added to it.
  Draw every frame of a character on one canvas with the same feet anchor and use
  `sparrow.char_position(feet, canvas_size, scale)`: the feet then land exactly on the stage
  point, so the stage json reads as "where the feet are".
- **Scale ≠ 1 trap.** Psych scales about the frame's centre (`updateHitbox`), but
  `playAnim` then overwrites `offset` with the animation offset. Net effect: the frame's corner
  is drawn at `x + frameWidth/2 * (1 - scale)`. A 1000 px canvas at scale 0.85 ends up 75 px
  right and 75 px low if you ignore it. `char_position` compensates; `-(anchor * scale)` alone
  does not. Same quirk for menu characters and dialogue portraits.
- Camera targets use `getMidpoint()` = hitbox centre (`x + frameWidth*scale/2`):
  opponent = midpoint + (150, -100) + camera_position + stage camera_opponent;
  player = midpoint + (-100, -100) with camera_position **x subtracted**, y added, + camera_boyfriend;
  GF = midpoint + camera_position + camera_girlfriend. GF's group has scroll factor 0.95.
- Render a preview of the stage from these formulas (camera on dad, on BF, on GF) before
  shipping: it is the only way to see overlaps, characters floating, or the floor ending.

## 2. Custom player character (a new BF)

```
characters/bf-survivor.json   "flip_x": true if drawn facing LEFT, "_editor_isPlayer": true
anims: idle, singLEFT/DOWN/UP/RIGHT, singLEFTmiss/... (all four), hey, optional scared
chart: --player1 bf-survivor          icon: images/icons/icon-<healthicon>.png
```
- `flipX = json.flip_x != isPlayer`. The base BF is drawn facing left with `flip_x: true`, so as
  the player it is not mirrored. Draw yours facing left too and keep `flip_x: true`; then
  singLEFT really points to the screen's left. There is no automatic LEFT/RIGHT swap.
- Miss animations are named `singLEFTmiss` etc. Their presence (`hasMissAnimations`) is what
  makes misses play; a quick way is the sing pose tinted purple-grey with a sad face.
- **Prefix collision**: `addByPrefix('bf LEFT')` also grabs every frame of `bf LEFT miss`.
  Name the sing frames so no prefix is the start of another (`bf LEFT0000` and use the
  prefix `bf LEFT0`, or `bf sing LEFT` vs `bf miss LEFT`). validate_mod.py reports overlaps.
- The player's voice is `Voices-Player.ogg` unless the json sets `vocals_file`.
- Health icon: draw it facing RIGHT (mirror the left-facing head crop). The engine mirrors the
  player's icon, so in game it looks left at the opponent, like base BF's.

## 3. GF replacement (someone else in GF's spot)

```
characters/lumi.json   anims: danceLeft, danceRight (danceIdle: dances every beat),
                       sad (played on a miss when combo > 5), cheer (Hey! event / Hey! note)
                       optional singLEFT/DOWN/UP/RIGHT if she sings
chart: --gf lumi       stage json "girlfriend": [x, y], "hide_girlfriend": false
```
- With both `danceLeft` and `danceRight` the engine alternates them every beat
  (`danceEveryNumBeats` 1 × the `Set GF Speed` value). Without them it plays `idle` every 2 beats.
- `sad` only plays if the animation exists; `cheer` comes from the built-in `Hey!` event with
  value1 `gf` or empty. Name animations exactly; they are case sensitive.
- **Making her sing**: in synth.py's form use `["break", "gf", "AB", 0]`. That section becomes
  `gfSection: true` + `mustHitSection: true`: the camera goes to her, the player presses the
  arrows (lanes 0-3) and she plays the sing animations (`gfNote`). Her voice goes into
  `Voices-Player.ogg` (a miss mutes it like the player's). A plain `["break", null, n, 0]`
  is instrumental.
- A miss during a gfSection plays her `singXmiss` if she has miss animations; otherwise nothing.
- Menu character (story menu right slot) and title dancer (`gfDanceTitle`) can be her too.

## 4. Custom game over

Chart fields (make_charts.py writes them):
```
--game-over-char dead-duo --game-over-sound darkness-hit --game-over-loop darkness-loop --game-over-end light-back
```
| field | file | when |
|---|---|---|
| gameOverChar | characters/<name>.json | created on death |
| gameOverSound | sounds/<name>.ogg | plays at once on death |
| gameOverLoop | music/<name>.ogg | starts when `firstDeath` finishes, loops |
| gameOverEnd | music/<name>.ogg | plays when the player presses ACCEPT |

Death character json: animations `firstDeath` (not looped), `deathLoop` (`"loop": true`),
`deathConfirm` (not looped); `_editor_isPlayer: true`; same `flip_x` rule as the player.

Sequence in GameOverSubstate:
1. PlayState sets `persistentDraw = false` and clears the camera filters: **the stage
   disappears, the background is black**, camera shaders are gone. Dark purple/black art
   vanishes on it: give dark effects a light rim or a coloured glow.
2. The death character is created at BF's on-screen position plus
   `(dead.position - bf.position)`. If both jsons use `char_position` with the same feet
   anchor convention, the feet stay where BF's were.
3. `firstDeath` plays with `gameOverSound`; when it finishes, `deathLoop` + the loop music.
4. The camera follows `getGraphicMidpoint() + camera_position` with lerp 0.01 (slow drift).
   Snap it from Lua if the framing matters (section 6).
5. ACCEPT: `deathConfirm` (or `deathLoop` if missing) + `gameOverEnd`, then after **0.7 s** a
   **2 s** fade to black, then the song restarts. Make `deathConfirm` last ~1-2.7 s at 24 fps
   (25-65 frames); its last frame holds until the fade ends.
6. BACK leaves to the menu (`onGameOverConfirm(false)`).
`GameOverSubstate.deathDelay` (static) delays the substate; set it with
`setPropertyFromClass('substates.GameOverSubstate', 'deathDelay', 0.5)`.

## 5. Drawing a duo death animation (two characters corrupted together)

One atlas holds both characters (the dead "character" is the pair). Canvas wide enough for
both, feet anchor = the player's feet, partner drawn to the left. Build it from the same
drawing functions as the characters, so they look identical to the in-game sprites:
- `firstDeath` (~40 frames): both in scared poses → a wall/wave sweeps across (draw it with
  its own colour, edge glow and noise) → behind the wave front, swap pixels to the corrupted
  version with a mask (`Image.composite(corrupt, normal, mask)`, mask = everything left of
  the front) → a few frames of shake and glitch slices.
- `deathLoop` (~12 frames, looped): corrupted idle with small glitch jitter and eye glow.
- `deathConfirm` (~25 frames): a light source (flashlight, ring of light) expands from the
  partner; inside the ring the mask swaps back to the normal version; end on happy poses.
- Fade the canvas edges (`edge_fade`) so nothing ends in a hard rectangle on the black screen.
Check it as a contact sheet and in a 1280x720 black frame at the zoom you will use.

## 6. Lua during the game over

- Callbacks: `onGameOver` (return `Function_Stop` to cancel the death), `onGameOverStart`
  (substate created, camera set), `onUpdate`/`onUpdatePost` (still called: guard stage
  effects with `if inGameOver then return end`), `onGameOverConfirm(isRetry)`.
- **Dotted getProperty trap**: plain `getProperty('boyfriend')` targets the GameOverSubstate,
  but `getProperty('boyfriend.x')` resolves through PlayState and returns the *old* BF.
  Read the dead character with
  `getPropertyFromClass('substates.GameOverSubstate', 'instance.boyfriend.x')`.
- Snap the camera to frame the dead character:
```lua
local GO = 'substates.GameOverSubstate'
function onGameOverStart()
	local x = getPropertyFromClass(GO, 'instance.boyfriend.x')
	local y = getPropertyFromClass(GO, 'instance.boyfriend.y')
	local w = getPropertyFromClass(GO, 'instance.boyfriend.width')
	local h = getPropertyFromClass(GO, 'instance.boyfriend.height')
	if x ~= nil and w ~= nil then
		local cx, cy = 10, 40          -- camera_position of the death character json
		setPropertyFromClass('flixel.FlxG', 'camera.zoom', 0.95)
		setPropertyFromClass('flixel.FlxG', 'camera.scroll.x', x + w / 2 + cx - screenWidth / 2)
		setPropertyFromClass('flixel.FlxG', 'camera.scroll.y', y + h / 2 + cy - screenHeight / 2)
	end
end
function onGameOverConfirm(retry)
	if retry and flashingLights then cameraFlash('game', 'FFF6C8', 0.9, true) end
end
```
- `addLuaSprite` while dead adds to the substate (`false` = behind the dead character,
  `true` = in front). Camera effects (`cameraShake`, `cameraFlash`) work on `'game'`.
- Timers and tweens started before death were cleared; start new ones in `onGameOverStart`.
