-- Cliente da Rádio Pedra Funda: liga a interface (UI) ao estúdio 3D.
-- Fica em StarterPlayer.StarterPlayerScripts.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local GuiService = game:GetService("GuiService")
local Workspace = game:GetService("Workspace")

local jogador = Players.LocalPlayer
local pasta = ReplicatedStorage:WaitForChild("PedraFunda")
local remoto: RemoteFunction = pasta:WaitForChild("Jogo")
local Publico = require(pasta:WaitForChild("Publico"))
local criarUI = require(pasta:WaitForChild("UI"))

local estudio = Workspace:WaitForChild("Estudio")
local externo = Workspace:WaitForChild("Externo")
local sons = Workspace:WaitForChild("Sons")

-- ---------------------------------------------------------------- sons
local tocandoAgora: { Sound } = {}
local function som(nome: string, volume: number?, duracao: number?)
	local s = sons:FindFirstChild(nome)
	if not (s and s:IsA("Sound")) or s.SoundId == "" then return end
	local base = s:GetAttribute("VolumeBase") or s.Volume
	s:SetAttribute("VolumeBase", base)
	s.Volume = base * (volume or 1)
	s.TimePosition = 0
	s:Play()
	if s.Looped then table.insert(tocandoAgora, s) end
	if duracao then
		task.delay(duracao, function() s:Stop() end)
	end
end
local function pararSons()
	for _, s in tocandoAgora do s:Stop() end
	table.clear(tocandoAgora)
end

-- ---------------------------------------------------------------- efeitos do mundo
local cor = Lighting:FindFirstChild("CorPedraFunda") or Instance.new("ColorCorrectionEffect")
cor.Name = "CorPedraFunda"
cor.Parent = Lighting

local carro = externo:FindFirstChild("CarroDoLucio")
local telaMonitor = estudio:FindFirstChild("Computador") and estudio.Computador:FindFirstChild("Tela")
local relogio = estudio:FindFirstChild("Relogio")

local function textoSuperficie(parte: Instance?, s: string)
	if not parte then return end
	local sg = parte:FindFirstChildOfClass("SurfaceGui")
	local l = sg and sg:FindFirstChildOfClass("TextLabel")
	if l then l.Text = s end
end

local function aoMudarEstado(E)
	local peso = E.fim and 0 or E.ch
	-- a neblina fecha e a cor some conforme a história avança; no final amanhece
	if E.fim then
		Lighting.ClockTime = 5.7
		Lighting.FogEnd = 900
		Lighting.FogColor = Color3.fromRGB(190, 170, 160)
		cor.Saturation = 0
		cor.TintColor = Color3.fromRGB(255, 240, 225)
		cor.Brightness = 0.05
	else
		Lighting.ClockTime = 3.2
		Lighting.FogEnd = 420 - peso * 55
		Lighting.FogColor = Color3.fromRGB(12, 18, 30)
		cor.Saturation = -0.15 * peso
		cor.TintColor = Color3.fromRGB(225, 235, 255)
		cor.Brightness = 0
	end
	-- o carro do Lúcio aparece no mirante a partir do capítulo 4
	if carro then
		local mostrar = E.ch >= 4
		for _, d in carro:GetDescendants() do
			if d:IsA("BasePart") then
				d.LocalTransparencyModifier = mostrar and 0 or 1
				d.CanCollide = mostrar
			elseif d:IsA("ProximityPrompt") then
				d.Enabled = mostrar
			elseif d:IsA("Light") then
				d.Enabled = mostrar
			end
		end
	end
	textoSuperficie(telaMonitor, E.fim and "obrigada." or (E.ch >= 3 and "ela ainda fala" or "Rádio Pedra Funda FM 87,9\nwww.radiopedrafunda.com.br"))
	textoSuperficie(relogio, E.fim and "05:42" or Publico.HORA[E.ch])
end

local function falhaMundo(forte: boolean?)
	local antes = cor.Contrast
	cor.Contrast = forte and 0.6 or 0.25
	local lamp = estudio:FindFirstChild("Luminaria") and estudio.Luminaria:FindFirstChild("Lampada")
	local luz = lamp and lamp:FindFirstChildOfClass("PointLight")
	if luz then luz.Enabled = false end
	task.delay(forte and 0.35 or 0.15, function()
		cor.Contrast = antes
		if luz then luz.Enabled = true end
	end)
end

-- ---------------------------------------------------------------- controles enquanto usa o computador
local function travar(sim: boolean)
	local char = jogador.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	if hum then
		if sim then
			hum:SetAttribute("Velocidade", hum:GetAttribute("Velocidade") or hum.WalkSpeed)
			hum.WalkSpeed = 0
			hum.JumpPower = 0
		else
			hum.WalkSpeed = hum:GetAttribute("Velocidade") or 12
			hum.JumpPower = 50
		end
	end
	pcall(function()
		GuiService.TouchControlsEnabled = not sim
	end)
end

-- ---------------------------------------------------------------- interface
local ui = criarUI({
	Publico = Publico,
	gui = jogador:WaitForChild("PlayerGui"),
	chamar = function(acao, a, b)
		local ok, r1, r2 = pcall(function()
			return remoto:InvokeServer(acao, a, b)
		end)
		if not ok then
			warn("[PedraFunda]", r1)
			return nil
		end
		return r1, r2
	end,
	on = function(inst: Instance, evento: string, fn)
		return (inst :: any)[evento]:Connect(fn)
	end,
	esperar = task.wait,
	spawn = task.spawn,
	delay = task.delay,
	animar = true,
	som = som,
	pararSons = pararSons,
	aoMudarEstado = aoMudarEstado,
	falhaMundo = falhaMundo,
	travar = travar,
	aoFinal = function()
		falhaMundo(true)
	end,
})

-- ---------------------------------------------------------------- objetos do estúdio
local function prompt(parte: Instance?, fn)
	if not parte then return end
	local p = parte:FindFirstChildWhichIsA("ProximityPrompt", true)
	if p then p.Triggered:Connect(fn) end
end

prompt(estudio:FindFirstChild("Computador"), function()
	ui.abrir()
end)
prompt(estudio:FindFirstChild("Receptor"), function()
	ui.abrir("aovivo")
end)
prompt(carro, function()
	ui.abrir("aovivo")
	ui.aviso("O rádio do carro ainda está ligado. A bateria não acabou em vinte anos.")
end)
prompt(estudio:FindFirstChild("Quadro"), function()
	local E = ui.estado()
	ui.aviso(E.ch >= 3 and "Escala da madrugada: Lúcio. Alguém escreveu por cima, a lápis: “3:17. não atende.”"
		or "Escala da madrugada: Lúcio Marçal (00h–04h). Lembrete do Tião: “senha do painel é a mesma de sempre, pergunta pro Lúcio”.", 7)
end)
prompt(externo:FindFirstChild("Mirante"), function()
	local E = ui.estado()
	local falas = {
		"A represa está parada. Lá longe, a ponta de uma torre de igreja sai da água.",
		"A ponta da torre tem uma janelinha. Parece que tem luz lá dentro.",
		"Você tem a impressão de ouvir um sino. Debaixo d'água.",
		"A luz da torre acende e apaga devagar. Como quem respira.",
		"Daqui dá para ouvir, bem baixinho, alguém lendo nomes.",
	}
	ui.aviso(E.fim and "O dia está nascendo. A luz da torre se apagou." or falas[E.ch], 6)
	if E.ch >= 3 and not E.fim then falhaMundo(false) end
end)

ui.iniciar()
