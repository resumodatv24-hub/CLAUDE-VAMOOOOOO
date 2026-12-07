-- Sinal Fraco: diálogo antes da música (só no Story Mode)
local allowCountdown = false

function onStartCountdown()
	if not allowCountdown and isStoryMode and not seenCutscene then
		setProperty('inCutscene', true)
		runTimer('luzDialogo', 0.8)
		allowCountdown = true
		return Function_Stop
	end
	return Function_Continue
end

function onTimerCompleted(tag, loops, loopsLeft)
	if tag == 'luzDialogo' then
		startDialogue('dialogue', 'luz-pausa')
	end
end
