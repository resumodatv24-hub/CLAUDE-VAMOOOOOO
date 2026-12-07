-- Nota Estática: NÃO aperte! Apertar conta como erro, tira vida e enche a tela de estática.
-- Quando o Rolo "acerta" uma, é a fita falhando: a tela chia um pouquinho.

local NAME = 'Nota Estatica'
local hits = 0

-- cor ARGB (AARRGGBB) convertida para inteiro com sinal, como o FlxColor espera
local function argb(hex)
	local v = tonumber(hex, 16)
	if v >= 0x80000000 then v = v - 0x100000000 end
	return v
end

local function effectsOn()
	local v = getModSetting('estatica')
	return v == nil or v == true
end

function onCreate()
	precacheSound('estatica')
	makeAnimatedLuaSprite('roloEstatica', 'rua/estatica', 0, 0)
	addAnimationByPrefix('roloEstatica', 'e', 'estatica', 24, true)
	scaleObject('roloEstatica', 2, 2)
	setObjectCamera('roloEstatica', 'hud')
	setProperty('roloEstatica.alpha', 0)
	playAnim('roloEstatica', 'e')
	addLuaSprite('roloEstatica', true)

	for i = 0, getProperty('unspawnNotes.length') - 1 do
		if getPropertyFromGroup('unspawnNotes', i, 'noteType') == NAME then
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.r', argb('FF1C1C1C'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.g', argb('FFF0F0F0'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.b', argb('FFC81E1E'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.r', argb('FFF0F0F0'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.g', argb('FF1C1C1C'))
			if getPropertyFromGroup('unspawnNotes', i, 'mustPress') then
				setPropertyFromGroup('unspawnNotes', i, 'ignoreNote', true)      -- deixar passar não é erro
				setPropertyFromGroup('unspawnNotes', i, 'hitCausesMiss', true)   -- apertar é erro
				setPropertyFromGroup('unspawnNotes', i, 'lowPriority', true)
				setPropertyFromGroup('unspawnNotes', i, 'missHealth', 0.25)
			else
				setPropertyFromGroup('unspawnNotes', i, 'noAnimation', true)
			end
		end
	end
end

local function chiado(strength)
	if not effectsOn() then return end
	setProperty('roloEstatica.alpha', 0.5 * strength)
	setProperty('roloEstatica.flipX', getRandomBool(50))
	doTweenAlpha('roloEstaticaSome', 'roloEstatica', 0, 0.4, 'quadOut')
	cameraShake('game', 0.012 * strength, 0.2)
	cameraShake('hud', 0.008 * strength, 0.2)
end

-- o jogador apertou uma Nota Estática (hitCausesMiss faz o jogo chamar noteMiss)
function noteMiss(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		hits = hits + 1
		setVar('roloEstaticaHits', hits)
		playSound('estatica', 0.8)
		chiado(1)
	end
end

function opponentNoteHit(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		chiado(0.35)
	end
end
