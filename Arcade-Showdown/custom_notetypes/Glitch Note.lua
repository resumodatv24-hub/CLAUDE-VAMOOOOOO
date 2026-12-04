-- Glitch Note: NÃO aperte! Acertar causa erro, tira vida e dá uma falhada na tela.
-- Quando o B1-T "acerta" uma, é ele atacando: a tela treme um pouco.

local NAME = 'Glitch Note'
local hits = 0

-- cores ARGB já convertidas para inteiro com sinal (0xFF000000 vira negativo)
local function argb(hex)
	local v = tonumber(hex, 16)
	if v >= 0x80000000 then v = v - 0x100000000 end
	return v
end

local function effectsOn()
	local v = getModSetting('glitchEffects')
	return v == nil or v == true
end

function onCreate()
	precacheSound('arcade-glitch')
	makeLuaSprite('arcadeStatic', 'arcade/static', 0, 0)
	setObjectCamera('arcadeStatic', 'hud')
	setProperty('arcadeStatic.alpha', 0)
	addLuaSprite('arcadeStatic', true)

	for i = 0, getProperty('unspawnNotes.length') - 1 do
		if getPropertyFromGroup('unspawnNotes', i, 'noteType') == NAME then
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.r', argb('FF0A0A12'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.g', argb('FF00F0FF'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.b', argb('FFFF2BD6'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.r', argb('FF00F0FF'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.g', argb('FF0A0A12'))
			if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then
				setPropertyFromGroup('unspawnNotes', i, 'ignoreNote', true)
				setPropertyFromGroup('unspawnNotes', i, 'hitCausesMiss', true)
				setPropertyFromGroup('unspawnNotes', i, 'lowPriority', true)
				setPropertyFromGroup('unspawnNotes', i, 'missHealth', 0.25)
			else
				setPropertyFromGroup('unspawnNotes', i, 'noAnimation', true)
			end
		end
	end
end

local function glitch(strength)
	if not effectsOn() then return end
	setProperty('arcadeStatic.alpha', 0.55 * strength)
	setProperty('arcadeStatic.flipY', getRandomBool(50))
	doTweenAlpha('arcadeStaticFade', 'arcadeStatic', 0, 0.35, 'quadOut')
	cameraShake('game', 0.012 * strength, 0.2)
	cameraShake('hud', 0.008 * strength, 0.2)
end

-- jogador apertou uma Glitch Note (hitCausesMiss faz o jogo chamar noteMiss)
function noteMiss(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		hits = hits + 1
		setVar('arcadeGlitchHits', hits)
		playSound('arcade-glitch', 0.8)
		glitch(1)
	end
end

function opponentNoteHit(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		glitch(0.4)
	end
end
