# Lua in Psych Engine 1.0.4 — what works, and the traps

The full list of callbacks that exist is `lua-callbacks-1.0.4.txt`; globals are in
`lua-globals-1.0.4.txt`. If a function is not in that list, it does not exist in 1.0.4,
whatever older tutorials say (`noteTweenColor` for example does not). Psych runs LuaJIT
(Lua 5.1 syntax: no `goto`, no integer division `//`, no bitwise operators).

## Return values

`return Function_Stop` cancels (onStartCountdown, onEndSong, onPause, onGameOver...).
Several scripts can answer: the engine ignores `Function_Continue` answers, so one script's
`Function_Stop` wins even if the global script returns Continue.

## Templates

Dialogue before the song (Story Mode only, once per attempt):
```lua
local allowCountdown = false
function onStartCountdown()
	if not allowCountdown and isStoryMode and not seenCutscene then
		setProperty('inCutscene', true)
		runTimer('startDialogue', 0.8)
		allowCountdown = true
		return Function_Stop
	end
	return Function_Continue
end
function onTimerCompleted(tag)
	if tag == 'startDialogue' then startDialogue('dialogue', 'my-loop') end  -- music/my-loop.ogg
end
```
Dialogue after the song (engine calls endSong again when it closes):
```lua
local allowEnd = false
function onEndSong()
	if not allowEnd and isStoryMode then
		allowEnd = true
		setProperty('inCutscene', true)
		startDialogue('dialogue-end', 'my-loop')
		return Function_Stop
	end
	return Function_Continue
end
```
Stage:
```lua
function onCreate()
	makeLuaSprite('back', 'mystage/back', -750, -560)   -- images/mystage/back.png
	setScrollFactor('back', 0.6, 0.6)
	addLuaSprite('back', false)                          -- false = behind characters
	makeAnimatedLuaSprite('sign', 'mystage/sign', 240, 20)
	addAnimationByPrefix('sign', 'on', 'sign on', 24, true)
	playAnim('sign', 'on')
	addLuaSprite('sign', false)
	if not lowQuality then
		makeLuaSprite('fg', 'mystage/lights', -750, -420)
		setScrollFactor('fg', 1.3, 1.3)
		setBlendMode('fg', 'add')
		addLuaSprite('fg', true)                         -- true = in front
	end
end
function onBeatHit()
	local beat = getPropertyFromClass('backend.Conductor', 'crochet') / 1000  -- seconds per beat
	setProperty('fg.alpha', 0.7)
	doTweenAlpha('fgFade', 'fg', 0.4, beat, 'quadOut')
end
```
`scaleObject(tag, x, y)` keeps the top-left at the sprite's x, y.

Custom note type (hazard the player must not hit), `custom_notetypes/Glitch Note.lua`:
```lua
local NAME = 'Glitch Note'
-- FlxColor is a signed 32-bit int: convert AARRGGBB hex, or values above 0x7FFFFFFF break
local function argb(hex)
	local v = tonumber(hex, 16)
	if v >= 0x80000000 then v = v - 0x100000000 end
	return v
end
function onCreate()
	for i = 0, getProperty('unspawnNotes.length') - 1 do
		if getPropertyFromGroup('unspawnNotes', i, 'noteType') == NAME then
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.r', argb('FF0A0A12'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.g', argb('FF00F0FF'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.b', argb('FFFF2BD6'))
			if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then
				setPropertyFromGroup('unspawnNotes', i, 'ignoreNote', true)     -- letting it pass is fine
				setPropertyFromGroup('unspawnNotes', i, 'hitCausesMiss', true)  -- pressing it = miss
				setPropertyFromGroup('unspawnNotes', i, 'lowPriority', true)
				setPropertyFromGroup('unspawnNotes', i, 'missHealth', 0.25)
			else
				setPropertyFromGroup('unspawnNotes', i, 'noAnimation', true)
			end
		end
	end
end
function noteMiss(id, direction, noteType, isSustainNote)   -- also called when a hitCausesMiss note is hit
	if noteType == NAME then cameraShake('game', 0.01, 0.2) end
end
```
Note colors in 1.0 come from the RGB shader (`rgbShader.r/g/b`), not from a new texture.
Other Note fields: `missHealth`, `hitHealth`, `noMissAnimation`, `hitsound`, `noteSplashData.r/g`,
`multAlpha`, `copyAlpha`.

Custom event, `custom_events/Neon Flash.lua` (+ `Neon Flash.txt`):
```lua
function onEvent(name, value1, value2)
	if name ~= 'Neon Flash' then return end
	local color = value1 ~= '' and value1 or 'FFFFFF'
	if #color == 6 then color = '90' .. color end        -- AARRGGBB: semi-transparent flash
	if flashingLights then cameraFlash('game', color, tonumber(value2) or 0.6, true) end
end
```

## Traps found the hard way

- `getModSetting` exists (registered as a local callback); it returns nil until the player has
  opened the mod's settings, so default it.
- Lua globals like `crochet` are captured when the script starts; read
  `getPropertyFromClass('backend.Conductor', 'crochet')` when you need the current value.
- `getProperty` of a static field returns nil; use `getPropertyFromClass('states.PlayState', 'chartingMode')`.
- Share data between scripts with `setVar(name, value)` / `getVar(name)`; plain Lua globals are per file.
- `timeBar`/`healthBar` are groups in 1.0; color-tweening them does not work the old way.
- Respect `flashingLights` and `lowQuality` for flashes and heavy decoration.
- During the game over `getProperty('boyfriend.x')` (dotted) still reads PlayState's BF; read the
  dead character with `getPropertyFromClass('substates.GameOverSubstate', 'instance.boyfriend.x')`.
  More in characters.md §6.
- Opponent notes are always hit: use `opponentNoteHit` for "the opponent attacks" mechanics,
  and never let a drain kill the player (`if getHealth() > 0.4 then addHealth(-0.01) end`).

## Sprite shaders

**Plain ASCII only** in `.frag`/`.vert`, comments included: Psych (hxcpp) stores a string with
any accented character as UTF-16, the GPU driver receives `#\0p\0r...` and the compile fails
at line 1 with `Unknown preprocessing directive ''`. validate_mod.py flags it.

`shaders/<name>.frag`, applied with `initLuaShader('<name>')` (returns false when the player
turned shaders off: then skip) → `setSpriteShader('dad', '<name>')` → `setShaderFloat('dad',
'uTime', t)` every frame. Re-apply after a `Change Character` event (new object).
```glsl
#pragma header
uniform float uTime;
uniform float uAmount;
void main() {
	vec2 uv = openfl_TextureCoordv;              // coordinates in the WHOLE atlas, not the frame
	vec2 px = 1.0 / openfl_TextureSize;          // one atlas pixel
	float split = 3.0 * px.x * uAmount;
	vec4 c  = flixel_texture2D(bitmap, uv);
	vec4 cr = flixel_texture2D(bitmap, uv + vec2(split, 0.0));
	vec4 cb = flixel_texture2D(bitmap, uv - vec2(split, 0.0));
	gl_FragColor = vec4(cr.r, c.g, cb.b, max(c.a, max(cr.a, cb.a)));   // colours are premultiplied
}
```
Any offset reads beyond the frame's trimmed rectangle: keep the largest offset below the atlas
padding (`save_atlas(..., pad=20)` for shaded characters), or the neighbouring frame bleeds in.
Offer a mod setting to turn heavy effects off.
