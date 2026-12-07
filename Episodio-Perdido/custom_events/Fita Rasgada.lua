-- Fita Rasgada: a fita se desfaz (HUD e câmera). O cenário é tratado em stages/rua.lua.
local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

function onCreate()
	precacheSound('estatica')
	precacheSound('projetor')
end

function onEvent(name, value1, value2)
	if name ~= 'Fita Rasgada' then return end
	local on = string.lower(value1 or '') ~= 'off'
	local d = tonumber(value2) or 1
	if on then
		playSound('projetor', 0.7)
		playSound('estatica', 0.8)
		if flashingLights then cameraFlash('game', 'C0000000', d, true) end
		if setting('estatica', true) then
			cameraShake('game', 0.02, 0.6)
			cameraShake('hud', 0.01, 0.6)
		end
		setProperty('defaultCamZoom', getProperty('defaultCamZoom') + 0.06)
	else
		setProperty('defaultCamZoom', getProperty('defaultCamZoom') - 0.06)
	end
	setVar('roloFitaRasgada', on)
end
