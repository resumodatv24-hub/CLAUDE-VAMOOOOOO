function onEvent(name, value1, value2)
	if name ~= 'Neon Flash' then return end
	local color = (value1 ~= nil and value1 ~= '') and value1 or 'FFFFFF'
	local dur = tonumber(value2) or 0.6
	-- cor sem transparência vira semitransparente (AARRGGBB) pro flash não cegar
	if #color == 6 then color = '90' .. color end

	local zoomMult = getModSetting('chorusZoom')
	if zoomMult == nil then zoomMult = 1 end
	setProperty('camGame.zoom', getProperty('camGame.zoom') + 0.04 * zoomMult)
	setProperty('camHUD.zoom', getProperty('camHUD.zoom') + 0.03 * zoomMult)

	-- respeita a opção "Flashing Lights" do jogador
	if flashingLights then
		cameraFlash('game', color, dur, true)
	end
	if luaSpriteExists('arcadeSign') then
		playAnim('arcadeSign', 'flicker', true)
	end
end
