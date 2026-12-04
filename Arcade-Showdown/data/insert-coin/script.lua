-- Diálogo antes da música (somente no Story Mode)
local allowCountdown = false

function onStartCountdown()
	if not allowCountdown and isStoryMode and not seenCutscene then
		setProperty('inCutscene', true)
		runTimer('arcadeStartDialogue', 0.8)
		allowCountdown = true
		return Function_Stop
	end
	return Function_Continue
end

function onTimerCompleted(tag, loops, loopsLeft)
	if tag == 'arcadeStartDialogue' then
		startDialogue('dialogue', 'arcade-lobby')
	end
end
