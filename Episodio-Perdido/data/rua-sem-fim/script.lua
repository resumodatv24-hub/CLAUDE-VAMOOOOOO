-- Diálogo antes da música (só no Story Mode)
local allowCountdown = false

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
	end
end
