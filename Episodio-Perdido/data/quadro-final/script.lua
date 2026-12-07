-- Quadro Final: diálogos (Story Mode), a fita rasgada e o último quadro ("FIM?")
local allowCountdown = false
local fimMostrado = false
local allowEnd = false
local rasgada = false

function onCreate()
	precacheSound('projetor')
	makeLuaSprite('roloFim', 'rua/fim', 0, 0)
	setObjectCamera('roloFim', 'other')
	setProperty('roloFim.alpha', 0)
	addLuaSprite('roloFim', true)
end

function onStartCountdown()
	if not allowCountdown and isStoryMode and not seenCutscene then
		setProperty('inCutscene', true)
		runTimer('roloDialogo', 0.8)
		allowCountdown = true
		return Function_Stop
	end
	return Function_Continue
end

function onTimerCompleted(tag, loops, loopsLeft)
	if tag == 'roloDialogo' then
		startDialogue('dialogue', 'rolo-fita')
	elseif tag == 'roloFimDepois' then
		endSong()
	end
end

function onEvent(name, value1, value2)
	if name == 'Fita Rasgada' then
		rasgada = string.lower(value1 or '') ~= 'off'
	end
end

function onBeatHit()
	-- com a fita rasgada o ícone do Rolo treme a cada batida
	if rasgada then
		setProperty('iconP2.angle', curBeat % 2 == 0 and 10 or -10)
		doTweenAngle('roloIconTreme', 'iconP2', 0, 0.2, 'quadOut')
	end
end

-- com a fita rasgada cada nota do Rolo puxa um pouquinho de vida (nunca abaixo de 20%)
function opponentNoteHit(id, direction, noteType, isSustainNote)
	if rasgada and not isSustainNote then
		if getHealth() > 0.4 then addHealth(-0.01) end
	end
end

function onEndSong()
	-- 1) o último quadro: "FIM?"
	if not fimMostrado then
		fimMostrado = true
		playSound('projetor', 0.9)
		doTweenAlpha('roloFimEntra', 'roloFim', 1, 1.2, 'quadOut')
		runTimer('roloFimDepois', 3.2)
		return Function_Stop
	end
	-- 2) a conversa final (Story Mode)
	if not allowEnd and isStoryMode then
		allowEnd = true
		setProperty('inCutscene', true)
		doTweenAlpha('roloFimSai', 'roloFim', 0, 0.6, 'quadOut')
		startDialogue('dialogue-end', 'rolo-fita')
		return Function_Stop
	end
	return Function_Continue
end
