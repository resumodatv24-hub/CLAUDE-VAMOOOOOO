-- Final Boss: diálogo antes e depois da música (Story Mode) + efeitos do Overdrive
local allowCountdown = false
local allowEnd = false
local inOverdrive = false

function onStartCountdown()
	if not allowCountdown and isStoryMode and not seenCutscene then
		setProperty('inCutscene', true)
		runTimer('arcadeStartDialogue', 0.8)
		allowCountdown = true
		return Function_Stop
	end
	return Function_Continue
end

function onEndSong()
	if not allowEnd and isStoryMode then
		allowEnd = true
		setProperty('inCutscene', true)
		startDialogue('dialogue-end', 'arcade-lobby')
		return Function_Stop
	end
	return Function_Continue
end

function onTimerCompleted(tag, loops, loopsLeft)
	if tag == 'arcadeStartDialogue' then
		startDialogue('dialogue', 'arcade-lobby')
	end
end

function onEvent(name, value1, value2)
	if name == 'Overdrive' then
		inOverdrive = string.lower(value1) ~= 'off'
	end
end

function onBeatHit()
	-- no Overdrive o ícone do B1-T treme a cada batida
	if inOverdrive then
		setProperty('iconP2.angle', curBeat % 2 == 0 and 12 or -12)
		doTweenAngle('arcadeIconShake', 'iconP2', 0, 0.2, 'quadOut')
	end
end

-- No Overdrive cada nota do B1-T drena um pouquinho de vida (nunca abaixo de 20%)
function opponentNoteHit(id, direction, noteType, isSustainNote)
	if inOverdrive and not isSustainNote then
		local hp = getHealth()
		if hp > 0.4 then addHealth(-0.012) end
	end
end
