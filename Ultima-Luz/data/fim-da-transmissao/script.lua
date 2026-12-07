-- Fim da Transmissão: diálogo (Story Mode) e o final: a lanterna da Lumi limpa a
-- Escuridão do Pompom antes da conversa de despedida.
local allowCountdown = false
local curado = false
local allowEnd = false

function onCreate()
	precacheSound('lanterna')
	addCharacterToList('pompom', 'dad')
end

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
	elseif tag == 'luzCuraFim' then
		endSong()
	end
end

function onEndSong()
	-- 1) a luz: a Lumi acende a lanterna e o Pompom volta ao normal
	if not curado then
		curado = true
		playSound('lanterna', 1)
		triggerEvent('Escuridao', 'off', '0.8')
		triggerEvent('Change Character', 'dad', 'pompom')
		if flashingLights then cameraFlash('game', 'FFFFFF', 1.2, true) end
		playAnim('gf', 'cheer', true)
		setProperty('gf.specialAnim', true)
		runTimer('luzCuraFim', 2.2)
		return Function_Stop
	end
	-- 2) a conversa final (Story Mode)
	if not allowEnd and isStoryMode then
		allowEnd = true
		setProperty('inCutscene', true)
		startDialogue('dialogue-end', 'luz-pausa')
		return Function_Stop
	end
	return Function_Continue
end
