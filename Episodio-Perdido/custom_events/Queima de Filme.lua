-- Queima de Filme: o projetor pisca (o cenário escurece em stages/rua.lua)
function onEvent(name, value1, value2)
	if name ~= 'Queima de Filme' then return end
	local d = tonumber(value2) or 0.5
	if flashingLights then
		cameraFlash('game', '90F2F0E8', d, true)   -- AARRGGBB: branco amarelado de filme velho
	end
end
