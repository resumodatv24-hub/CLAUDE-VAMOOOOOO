-- Junta teclado, controle e toque em dois números: throttle e steer (-1 a 1).
local UIS = game:GetService("UserInputService")

local I = {
	touch = { gas = false, brake = false, steer = 0 }, -- escrito pelos botões da tela
	analog = false, -- false: esquerda/direita; true: volante
	onUse = nil, onPause = nil, onReset = nil,
	override = nil, -- testes: { throttle, steer }
}
local pad = { steer = 0, gas = 0, brake = 0 }
local smooth = 0

local function down(...)
	for _, key in { ... } do
		if UIS:IsKeyDown(key) then
			return true
		end
	end
	return false
end

function I.read(dt)
	if I.override then
		return I.override[1], I.override[2]
	end
	local K = Enum.KeyCode
	local gas = I.touch.gas or down(K.W, K.Up) or pad.gas > 0.1
	local brake = I.touch.brake or down(K.S, K.Down) or pad.brake > 0.1
	local steer = (down(K.D, K.Right) and 1 or 0) - (down(K.A, K.Left) and 1 or 0)
	steer = math.clamp(steer + I.touch.steer + pad.steer, -1, 1)
	-- suaviza o liga/desliga das teclas
	smooth += math.clamp(steer - smooth, -7 * dt, 7 * dt)
	return brake and -1 or gas and 1 or 0, smooth
end

function I.clear()
	I.touch.gas, I.touch.brake, I.touch.steer = false, false, 0
end

UIS.InputBegan:Connect(function(input, processed)
	local k = input.KeyCode
	if k == Enum.KeyCode.Space and not processed or k == Enum.KeyCode.ButtonX then
		I.onUse()
	elseif k == Enum.KeyCode.P or k == Enum.KeyCode.Escape or k == Enum.KeyCode.ButtonStart then
		I.onPause()
	elseif k == Enum.KeyCode.R or k == Enum.KeyCode.ButtonY then
		I.onReset()
	end
end)

local function gamepad(input)
	local z = input.Position.Z
	if input.KeyCode == Enum.KeyCode.Thumbstick1 then
		local x = input.Position.X
		pad.steer = math.abs(x) > 0.15 and x or 0
	elseif input.KeyCode == Enum.KeyCode.ButtonR2 then
		pad.gas = z
	elseif input.KeyCode == Enum.KeyCode.ButtonL2 then
		pad.brake = z
	end
end
UIS.InputChanged:Connect(gamepad)
UIS.InputEnded:Connect(gamepad)

return I
