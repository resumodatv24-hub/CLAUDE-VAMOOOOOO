-- Fita Velha: diálogo antes da música (Story Mode) + o rosto do Rolo falha na pausa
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

-- compasso 32 = começo da pausa (batida 128): por um instante o rosto dele se desfaz
function onBeatHit()
	if curBeat == 128 then
		triggerEvent('Play Animation', 'glitch', 'dad')
		playSound('estatica', 0.5)
		local v = getModSetting('estatica')
		if v == nil or v == true then cameraShake('game', 0.008, 0.4) end
	end
end
