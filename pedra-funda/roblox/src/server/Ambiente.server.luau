-- Ambiente da Rádio Pedra Funda: cria a represa e o morro com Terrain e anima as luzes.
-- Fica em ServerScriptService.

local Workspace = game:GetService("Workspace")
local terreno = Workspace.Terrain

-- ---------------------------------------------------------------- terreno
local AGUA_Y = -20 -- superfície da represa

-- morro onde fica a rádio (o topo fica logo abaixo do piso do estúdio)
terreno:FillBlock(CFrame.new(0, -21, 60), Vector3.new(420, 40, 160), Enum.Material.Grass)
terreno:FillBlock(CFrame.new(0, -21, 60), Vector3.new(60, 40, 40), Enum.Material.Rock)
-- barranco até a água
terreno:FillWedge(CFrame.new(0, -32, -32) * CFrame.Angles(0, math.rad(180), 0), Vector3.new(420, 22, 24), Enum.Material.Rock)
-- fundo da represa e água
terreno:FillBlock(CFrame.new(0, -70, -260), Vector3.new(900, 20, 500), Enum.Material.Mud)
terreno:FillBlock(CFrame.new(0, AGUA_Y - 25, -260), Vector3.new(900, 50, 500), Enum.Material.Water)
-- morros em volta da represa
local morros = {
	{ -260, -40, -330, 120 }, { -120, -50, -470, 140 }, { 60, -45, -480, 150 }, { 240, -40, -420, 130 },
	{ 360, -45, -250, 120 }, { -380, -45, -220, 120 }, { 380, -45, -60, 110 }, { -380, -45, -40, 110 },
}
for _, m in morros do
	terreno:FillBall(Vector3.new(m[1], m[2], m[3]), m[4], Enum.Material.Grass)
end

-- ---------------------------------------------------------------- luzes
local function achar(caminho: string): Instance?
	local atual: Instance? = Workspace
	for nome in string.gmatch(caminho, "[^%.]+") do
		atual = atual and atual:FindFirstChild(nome)
	end
	return atual
end

-- luminária do estúdio piscando de vez em quando
task.spawn(function()
	local lamp = achar("Estudio.Luminaria.Lampada")
	local luz = lamp and lamp:FindFirstChildOfClass("PointLight")
	if not (lamp and luz) then return end
	local base = luz.Brightness
	while true do
		task.wait(3 + math.random() * 9)
		for _ = 1, math.random(2, 6) do
			luz.Brightness = base * math.random() * 0.3
			lamp.Transparency = 0.6
			task.wait(0.04 + math.random() * 0.08)
			luz.Brightness = base
			lamp.Transparency = 0
			task.wait(0.03 + math.random() * 0.1)
		end
	end
end)

-- luz vermelha da antena
task.spawn(function()
	local topo = achar("Externo.Antena.Topo")
	local luz = topo and topo:FindFirstChildOfClass("PointLight")
	if not (topo and luz) then return end
	while true do
		topo.Material = Enum.Material.Neon
		luz.Enabled = true
		task.wait(0.8)
		topo.Material = Enum.Material.SmoothPlastic
		luz.Enabled = false
		task.wait(1.2)
	end
end)

-- placa NO AR: acende sozinha, sem ninguém no microfone
task.spawn(function()
	local placa = achar("Estudio.NoAr")
	if not placa or not placa:IsA("BasePart") then return end
	local acesa = Color3.fromRGB(220, 20, 30)
	local apagada = Color3.fromRGB(60, 10, 12)
	while true do
		task.wait(8 + math.random() * 20)
		for _ = 1, math.random(1, 3) do
			placa.Color = acesa
			placa.Material = Enum.Material.Neon
			task.wait(0.2 + math.random() * 1.5)
			placa.Color = apagada
			placa.Material = Enum.Material.SmoothPlastic
			task.wait(0.3)
		end
	end
end)

-- a janela do sino, na torre que sai da água, brilha devagar
task.spawn(function()
	local janela = achar("Externo.TorreSubmersa.Janela")
	local luz = janela and janela:FindFirstChildOfClass("PointLight")
	if not (janela and luz) then return end
	local som = achar("Sons.Sino")
	while true do
		task.wait(25 + math.random() * 35)
		if som and som:IsA("Sound") and som.SoundId ~= "" then
			som:Play()
		end
		for i = 0, 20 do
			luz.Brightness = 1 + i * 0.25
			task.wait(0.05)
		end
		for i = 20, 0, -1 do
			luz.Brightness = 1 + i * 0.25
			task.wait(0.15)
		end
	end
end)
