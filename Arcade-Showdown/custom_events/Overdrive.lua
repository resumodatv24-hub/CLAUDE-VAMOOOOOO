-- Visual do HUD no modo Overdrive (o cenário é tratado em stages/arcade.lua)
function onEvent(name, value1, value2)
	if name ~= 'Overdrive' then return end
	local on = string.lower(value1 or '') ~= 'off'
	local dur = tonumber(value2) or 1

	local effects = getModSetting('glitchEffects')
	if effects == nil then effects = true end

	if on then
		playSound('arcade-glitch', 1)
		if flashingLights then cameraFlash('game', 'C0FF2030', dur, true) end
		if effects then
			cameraShake('game', 0.02, 0.5)
			cameraShake('hud', 0.01, 0.5)
		end
		setProperty('defaultCamZoom', getProperty('defaultCamZoom') + 0.05)
	else
		setProperty('defaultCamZoom', getProperty('defaultCamZoom') - 0.05)
	end
end
