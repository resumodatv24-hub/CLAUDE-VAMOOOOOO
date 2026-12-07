-- Nota Corrompida: NÃO aperte! Apertar conta como erro, tira vida e a Escuridão avança na tela.
-- Quando o Pompom "acerta" uma, a tela dá um tranco de glitch.

local NAME = 'Nota Corrompida'

-- cor ARGB (AARRGGBB) convertida para inteiro com sinal, como o FlxColor espera
local function argb(hex)
	local v = tonumber(hex, 16)
	if v >= 0x80000000 then v = v - 0x100000000 end
	return v
end

local function tremorOn()
	local v = getModSetting('tremor')
	return v == nil or v == true
end

function onCreate()
	precacheSound('corrompido')
	for i = 0, getProperty('unspawnNotes.length') - 1 do
		if getPropertyFromGroup('unspawnNotes', i, 'noteType') == NAME then
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.r', argb('FF1A0C30'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.g', argb('FFE0F8FF'))
			setPropertyFromGroup('unspawnNotes', i, 'rgbShader.b', argb('FF8C50FF'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.r', argb('FF00F0FF'))
			setPropertyFromGroup('unspawnNotes', i, 'noteSplashData.g', argb('FF1A0C30'))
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

local function tranco(forca)
	if not tremorOn() then return end
	cameraShake('game', 0.012 * forca, 0.2)
	cameraShake('hud', 0.008 * forca, 0.2)
end

-- o jogador apertou uma Nota Corrompida (hitCausesMiss faz o jogo chamar noteMiss)
function noteMiss(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		setVar('luzCorrompidasApertadas', (getVar('luzCorrompidasApertadas') or 0) + 1)
		playSound('corrompido', 0.8)
		tranco(1)
		-- a Escuridão avança na borda por um instante (sprite da fase)
		if luaSpriteExists('luzEscuridao') then
			setProperty('luzEscuridao.alpha', 1)
			doTweenAlpha('luzEscuridaoNota', 'luzEscuridao', getProperty('luzSombra.alpha') > 0.1 and 0.82 or 0, 0.6, 'quadOut')
		end
	end
end

function opponentNoteHit(id, direction, noteType, isSustainNote)
	if noteType == NAME then
		tranco(0.35)
	end
end
