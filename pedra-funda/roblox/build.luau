-- Gera PedraFunda.rbxlx: o estúdio 3D da rádio, a represa, a torre submersa e os scripts.
-- Uso (com Lune 0.8.x): lune run build.luau

local fs = require("@lune/fs")
local roblox = require("@lune/roblox")
local Instance, Vector3, CFrame, Color3, Enum = roblox.Instance, roblox.Vector3, roblox.CFrame, roblox.Color3, roblox.Enum
local Vector2, UDim2 = roblox.Vector2, roblox.UDim2

local game = Instance.new("DataModel")
local Workspace = game:GetService("Workspace")
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local ServerScriptService = game:GetService("ServerScriptService")
local StarterPlayer = game:GetService("StarterPlayer")

local function rgb(r, g, b)
	return Color3.fromRGB(r, g, b)
end
local function ler(caminho)
	return fs.readFile(caminho)
end

-- ---------------------------------------------------------------- peças
local function peca(pai, nome, tam, pos, cor, mat, extra)
	local p = Instance.new("Part")
	p.Name = nome
	p.Anchored = true
	p.Size = tam
	p.CFrame = typeof(pos) == "CFrame" and pos or CFrame.new(pos)
	p.Color = cor
	p.Material = mat or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in extra or {} do
		p[k] = v
	end
	p.Parent = pai
	return p
end
local function modelo(pai, nome)
	local m = Instance.new("Model")
	m.Name = nome
	m.Parent = pai
	return m
end
local function placa(parte, face, texto, corTexto, fundo, fonte, ppS)
	local sg = Instance.new("SurfaceGui")
	sg.Face = face
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	sg.PixelsPerStud = ppS or 60
	sg.LightInfluence = 0
	sg.Parent = parte
	local l = Instance.new("TextLabel")
	l.Size = UDim2.fromScale(1, 1)
	l.BackgroundColor3 = fundo or rgb(0, 0, 0)
	l.BackgroundTransparency = fundo and 0 or 1
	l.TextColor3 = corTexto
	local nome = (fonte or Enum.Font.SpecialElite).Name
	if nome == "ArimoBold" then
		l.FontFace = roblox.Font.new("rbxasset://fonts/families/Arimo.json", Enum.FontWeight.Bold)
	else
		l.FontFace = roblox.Font.new("rbxasset://fonts/families/" .. nome .. ".json")
	end
	l.TextScaled = true
	l.TextWrapped = true
	l.Text = texto
	l.Parent = sg
	return sg
end
local function luz(parte, classe, cor, brilho, alcance)
	local l = Instance.new(classe)
	l.Color = cor
	l.Brightness = brilho
	l.Range = alcance
	l.Shadows = true
	l.Parent = parte
	return l
end
local function aviso(parte, acao, objeto, distancia)
	local p = Instance.new("ProximityPrompt")
	p.ActionText = acao
	p.ObjectText = objeto
	p.HoldDuration = 0
	p.MaxActivationDistance = distancia or 10
	p.RequiresLineOfSight = false
	p.Parent = parte
	return p
end

local M = Enum.Material

-- ================================================================= estúdio
local est = modelo(Workspace, "Estudio")
local PAREDE = rgb(96, 108, 98)
peca(est, "Piso", Vector3.new(34, 1, 26), Vector3.new(0, -0.5, 0), rgb(92, 64, 42), M.WoodPlanks)
peca(est, "Teto", Vector3.new(34, 1, 26), Vector3.new(0, 12.5, 0), rgb(38, 38, 42), M.Concrete)
peca(est, "ParedeSul", Vector3.new(34, 13, 1), Vector3.new(0, 6, 12.5), PAREDE, M.Concrete)
peca(est, "ParedeLeste", Vector3.new(1, 13, 26), Vector3.new(16.5, 6, 0), PAREDE, M.Concrete)
peca(est, "ParedeOeste", Vector3.new(1, 13, 26), Vector3.new(-16.5, 6, 0), PAREDE, M.Concrete)
-- parede norte com janelão para a represa e a porta do mirante
peca(est, "ParedeNorteA", Vector3.new(9, 13, 1), Vector3.new(-12.5, 6, -12.5), PAREDE, M.Concrete)
peca(est, "ParedeNorteBaixo", Vector3.new(12, 4.5, 1), Vector3.new(-2, 1.75, -12.5), PAREDE, M.Concrete)
peca(est, "ParedeNorteCima", Vector3.new(12, 3.5, 1), Vector3.new(-2, 10.75, -12.5), PAREDE, M.Concrete)
peca(est, "Janela", Vector3.new(12, 5, 0.2), Vector3.new(-2, 6.5, -12.5), rgb(120, 150, 170), M.Glass, { Transparency = 0.85, CastShadow = false })
peca(est, "Caixilho", Vector3.new(0.3, 5, 0.4), Vector3.new(-2, 6.5, -12.5), rgb(40, 40, 40))
peca(est, "ParedeNorteB", Vector3.new(3, 13, 1), Vector3.new(5.5, 6, -12.5), PAREDE, M.Concrete)
peca(est, "SobrePorta", Vector3.new(4, 4.5, 1), Vector3.new(9, 10.25, -12.5), PAREDE, M.Concrete)
peca(est, "ParedeNorteC", Vector3.new(6, 13, 1), Vector3.new(14, 6, -12.5), PAREDE, M.Concrete)
-- rodapé e espuma acústica
peca(est, "Rodape", Vector3.new(32, 0.6, 0.2), Vector3.new(0, 0.3, 11.9), rgb(50, 40, 30), M.Wood)
for i = 0, 6 do
	for j = 0, 2 do
		peca(est, "Espuma", Vector3.new(3.6, 2.6, 0.4), Vector3.new(-12 + i * 4, 3 + j * 3, 11.8), rgb(45, 45, 50), M.Fabric)
	end
end

-- mesa
local mesa = modelo(est, "Mesa")
peca(mesa, "Tampo", Vector3.new(14, 0.6, 4), Vector3.new(-2, 3.3, -9.8), rgb(110, 76, 46), M.WoodPlanks)
for _, x in { -8.6, 4.6 } do
	for _, z in { -11.4, -8.2 } do
		peca(mesa, "Pe", Vector3.new(0.4, 3, 0.4), Vector3.new(x, 1.5, z), rgb(70, 48, 30), M.Wood)
	end
end

-- computador CRT
local pc = modelo(est, "Computador")
peca(pc, "Gabinete", Vector3.new(2.8, 2.5, 2.4), Vector3.new(-6, 4.85, -10.2), rgb(206, 199, 172))
local tela = peca(pc, "Tela", Vector3.new(2.2, 1.7, 0.1), Vector3.new(-6, 4.95, -8.96), rgb(18, 40, 26), M.SmoothPlastic)
placa(tela, Enum.NormalId.Back, "Rádio Pedra Funda FM 87,9\nwww.radiopedrafunda.com.br", rgb(140, 255, 160), rgb(10, 28, 16), Enum.Font.RobotoMono, 80)
luz(tela, "PointLight", rgb(120, 255, 170), 0.8, 8)
aviso(tela, "Usar o computador", "Computador da rádio", 10)
peca(pc, "Teclado", Vector3.new(2.6, 0.2, 0.9), Vector3.new(-6, 3.7, -8.3), rgb(196, 190, 165))
peca(pc, "Mouse", Vector3.new(0.35, 0.15, 0.5), Vector3.new(-4.2, 3.68, -8.3), rgb(196, 190, 165))

-- mesa de som
local mix = modelo(est, "MesaDeSom")
peca(mix, "Corpo", Vector3.new(4, 0.5, 2), Vector3.new(-1.5, 3.85, -9.6), rgb(48, 48, 54), M.Metal)
for i = 0, 9 do
	peca(mix, "Fader", Vector3.new(0.15, 0.2, 0.5), Vector3.new(-3.2 + i * 0.38, 4.15, -9.3 + (i % 3) * 0.15), i % 4 == 0 and rgb(200, 40, 40) or rgb(200, 200, 200))
end
-- microfone
local mic = modelo(est, "Microfone")
peca(mic, "Base", Vector3.new(0.9, 0.2, 0.9), Vector3.new(1.6, 3.7, -10.5), rgb(30, 30, 30), M.Metal)
peca(mic, "Haste", Vector3.new(0.15, 2.2, 0.15), Vector3.new(1.6, 4.8, -10.5), rgb(30, 30, 30), M.Metal)
peca(mic, "Braco", Vector3.new(0.15, 0.15, 1.6), Vector3.new(1.6, 5.9, -9.8), rgb(30, 30, 30), M.Metal)
peca(mic, "Cabeca", Vector3.new(0.7, 0.7, 0.7), Vector3.new(1.6, 5.9, -9.0), rgb(60, 60, 64), M.DiamondPlate, { Shape = Enum.PartType.Ball })
-- receptor de rádio
local rec = modelo(est, "Receptor")
local caixaRadio = peca(rec, "Caixa", Vector3.new(2.4, 1.4, 1.2), Vector3.new(3.8, 4.3, -10.2), rgb(98, 60, 34), M.Wood)
local dial = peca(rec, "Dial", Vector3.new(1.6, 0.5, 0.05), Vector3.new(3.8, 4.55, -9.58), rgb(230, 210, 150), M.SmoothPlastic)
placa(dial, Enum.NormalId.Back, "FM  76 · 88 · 98 · 108", rgb(60, 30, 10), rgb(235, 215, 160), Enum.Font.RobotoMono, 80)
luz(dial, "PointLight", rgb(255, 200, 120), 0.5, 5)
aviso(caixaRadio, "Ligar o rádio", "Receptor", 10)
-- placa NO AR
local noar = peca(est, "NoAr", Vector3.new(3, 1, 0.2), Vector3.new(9, 9, -11.9), rgb(60, 10, 12))
placa(noar, Enum.NormalId.Back, "NO AR", rgb(255, 230, 230), nil, Enum.Font.ArimoBold, 60)
-- cadeira
local cad = modelo(est, "Cadeira")
peca(cad, "Assento", Vector3.new(2, 0.3, 2), Vector3.new(-6, 2.2, -6.8), rgb(40, 40, 60), M.Fabric)
peca(cad, "Encosto", Vector3.new(2, 2.4, 0.3), Vector3.new(-6, 3.5, -5.8), rgb(40, 40, 60), M.Fabric)
peca(cad, "Coluna", Vector3.new(0.3, 2, 0.3), Vector3.new(-6, 1, -6.8), rgb(25, 25, 25), M.Metal)
-- luminária pendurada
local lum = modelo(est, "Luminaria")
peca(lum, "Fio", Vector3.new(0.1, 2.6, 0.1), Vector3.new(-1, 10.7, -5), rgb(20, 20, 20))
peca(lum, "Cupula", Vector3.new(1.6, 0.6, 1.6), Vector3.new(-1, 9.3, -5), rgb(40, 60, 50), M.Metal)
local lampada = peca(lum, "Lampada", Vector3.new(0.7, 0.7, 0.7), Vector3.new(-1, 8.85, -5), rgb(255, 214, 150), M.Neon, { Shape = Enum.PartType.Ball, CastShadow = false })
luz(lampada, "PointLight", rgb(255, 205, 150), 1.4, 28)
-- estante de fitas
local est2 = modelo(est, "Estante")
for j = 0, 2 do
	peca(est2, "Prateleira", Vector3.new(1.2, 0.2, 8), Vector3.new(-15.4, 3 + j * 2.4, -2), rgb(90, 62, 40), M.Wood)
	for k = 0, 13 do
		local cores = { rgb(180, 40, 40), rgb(40, 60, 150), rgb(220, 200, 60), rgb(30, 30, 30), rgb(200, 200, 200) }
		peca(est2, "Fita", Vector3.new(0.9, 1.4, 0.35), Vector3.new(-15.4, 3.8 + j * 2.4, -5.6 + k * 0.52), cores[(k + j) % 5 + 1], M.SmoothPlastic)
	end
end
-- quadro de avisos
local quadro = modelo(est, "Quadro")
local cortica = peca(quadro, "Cortica", Vector3.new(0.2, 3.2, 4.4), Vector3.new(-15.9, 6.6, 6), rgb(150, 110, 70), M.Fabric)
aviso(cortica, "Ler os avisos", "Quadro de avisos", 9)
local papel = peca(quadro, "Escala", Vector3.new(0.05, 1.6, 1.3), Vector3.new(-15.78, 6.9, 5), rgb(240, 236, 220))
placa(papel, Enum.NormalId.Right, "ESCALA\nmadrugada:\nLúcio", rgb(30, 30, 80), rgb(240, 236, 220), Enum.Font.IndieFlower, 60)
peca(quadro, "Bilhete", Vector3.new(0.05, 1, 1.1), Vector3.new(-15.78, 6.2, 7.2), rgb(250, 240, 150))
peca(quadro, "Foto", Vector3.new(0.05, 1.1, 1.4), Vector3.new(-15.78, 7.6, 7.0), rgb(140, 120, 90))
-- relógio digital
local rel = peca(est, "Relogio", Vector3.new(3, 1.3, 0.2), Vector3.new(0, 9.6, 11.9), rgb(10, 10, 10))
placa(rel, Enum.NormalId.Front, "02:58", rgb(255, 40, 40), rgb(10, 10, 10), Enum.Font.RobotoMono, 60)
-- cartaz 87,9
local cartaz = peca(est, "Cartaz", Vector3.new(0.2, 3.2, 2.4), Vector3.new(15.9, 6.6, -4), rgb(255, 204, 51))
placa(cartaz, Enum.NormalId.Left, "87,9\nPEDRA FUNDA FM", rgb(20, 33, 61), rgb(255, 204, 51), Enum.Font.Merriweather, 60)
-- caixas de som e cabos
peca(est, "CaixaSom", Vector3.new(1.4, 2, 1.2), Vector3.new(-14.6, 9.5, -11.2), rgb(25, 25, 25), M.Fabric)
peca(est, "CaixaSom", Vector3.new(1.4, 2, 1.2), Vector3.new(14.6, 9.5, -11.2), rgb(25, 25, 25), M.Fabric)
peca(est, "Tapete", Vector3.new(8, 0.1, 6), Vector3.new(-3, 0.05, -5), rgb(80, 30, 30), M.Fabric)
-- ponto de nascimento
local spawn = Instance.new("SpawnLocation")
spawn.Name = "Chegada"
spawn.Anchored = true
spawn.Size = Vector3.new(4, 0.2, 4)
spawn.CFrame = CFrame.new(0, 0.1, 6) * CFrame.Angles(0, 0, 0)
spawn.Transparency = 1
spawn.CanCollide = false
spawn.Neutral = true
spawn.Duration = 0
spawn.Parent = est

-- ================================================================= lado de fora
local ext = modelo(Workspace, "Externo")
-- mirante (sacada) sobre o barranco
local mir = modelo(ext, "Mirante")
peca(mir, "Piso", Vector3.new(12, 1, 11), Vector3.new(9, -0.5, -18.5), rgb(110, 110, 105), M.Concrete)
local grade = peca(mir, "Grade", Vector3.new(12, 0.3, 0.3), Vector3.new(9, 3.3, -23.8), rgb(35, 35, 35), M.Metal)
aviso(grade, "Olhar a represa", "Mirante", 8)
peca(mir, "GradeL", Vector3.new(0.3, 0.3, 11), Vector3.new(3.1, 3.3, -18.5), rgb(35, 35, 35), M.Metal)
peca(mir, "GradeR", Vector3.new(0.3, 0.3, 11), Vector3.new(14.9, 3.3, -18.5), rgb(35, 35, 35), M.Metal)
for i = 0, 6 do
	peca(mir, "Poste", Vector3.new(0.25, 3.3, 0.25), Vector3.new(3.2 + i * 1.95, 1.65, -23.8), rgb(35, 35, 35), M.Metal)
end
for i = 1, 5 do
	peca(mir, "Poste", Vector3.new(0.25, 3.3, 0.25), Vector3.new(3.1, 1.65, -23.8 + i * 1.8), rgb(35, 35, 35), M.Metal)
	peca(mir, "Poste", Vector3.new(0.25, 3.3, 0.25), Vector3.new(14.9, 1.65, -23.8 + i * 1.8), rgb(35, 35, 35), M.Metal)
end
-- poste de luz do mirante, fraquinho
local poste = peca(mir, "PosteLuz", Vector3.new(0.4, 9, 0.4), Vector3.new(14.5, 4.5, -14), rgb(40, 40, 40), M.Metal)
local lampPoste = peca(mir, "LampadaPoste", Vector3.new(1, 0.5, 1), Vector3.new(14.5, 9.1, -14), rgb(255, 230, 180), M.Neon)
luz(lampPoste, "PointLight", rgb(255, 220, 170), 0.6, 18)
local _ = poste

-- antena da rádio
local ant = modelo(ext, "Antena")
for _, dx in { -1.5, 1.5 } do
	for _, dz in { -1.5, 1.5 } do
		peca(ant, "Perna", Vector3.new(0.35, 44, 0.35), Vector3.new(24 + dx, 21, 6 + dz), rgb(150, 40, 40), M.Metal)
	end
end
for y = 2, 42, 5 do
	peca(ant, "Travessa", Vector3.new(3.4, 0.2, 0.2), Vector3.new(24, y, 4.5), rgb(200, 200, 200), M.Metal)
	peca(ant, "Travessa", Vector3.new(3.4, 0.2, 0.2), Vector3.new(24, y, 7.5), rgb(200, 200, 200), M.Metal)
	peca(ant, "Travessa", Vector3.new(0.2, 0.2, 3.4), Vector3.new(22.5, y, 6), rgb(150, 40, 40), M.Metal)
	peca(ant, "Travessa", Vector3.new(0.2, 0.2, 3.4), Vector3.new(25.5, y, 6), rgb(150, 40, 40), M.Metal)
end
local topo = peca(ant, "Topo", Vector3.new(1.3, 1.3, 1.3), Vector3.new(24, 43.6, 6), rgb(255, 30, 30), M.Neon, { Shape = Enum.PartType.Ball })
luz(topo, "PointLight", rgb(255, 40, 40), 2, 40)

-- torre da igreja submersa, no meio da represa
local torre = modelo(ext, "TorreSubmersa")
local PEDRA = rgb(70, 78, 72)
peca(torre, "Corpo", Vector3.new(10, 30, 10), Vector3.new(70, -29, -170), PEDRA, M.Slate)
peca(torre, "Cornija", Vector3.new(11, 0.8, 11), Vector3.new(70, -13.6, -170), rgb(60, 66, 62), M.Slate)
peca(torre, "Telhado1", Vector3.new(8, 2, 8), Vector3.new(70, -12.2, -170), rgb(55, 62, 58), M.Slate)
peca(torre, "Telhado2", Vector3.new(6, 2, 6), Vector3.new(70, -10.2, -170), rgb(55, 62, 58), M.Slate)
peca(torre, "Telhado3", Vector3.new(4, 2, 4), Vector3.new(70, -8.2, -170), rgb(55, 62, 58), M.Slate)
peca(torre, "Telhado4", Vector3.new(2, 3, 2), Vector3.new(70, -5.7, -170), rgb(55, 62, 58), M.Slate)
peca(torre, "Cruz", Vector3.new(0.5, 4, 0.5), Vector3.new(70, -2.2, -170), rgb(40, 40, 40), M.Metal)
peca(torre, "CruzBraco", Vector3.new(2.4, 0.5, 0.5), Vector3.new(70, -1.2, -170), rgb(40, 40, 40), M.Metal)
local janela = peca(torre, "Janela", Vector3.new(3, 4, 0.3), Vector3.new(70, -17, -164.9), rgb(255, 190, 110), M.Neon)
luz(janela, "PointLight", rgb(255, 190, 120), 1, 30)
peca(torre, "Sino", Vector3.new(1.6, 1.6, 1.6), Vector3.new(70, -17.4, -165.6), rgb(90, 70, 30), M.Metal, { Shape = Enum.PartType.Ball })
-- telhados de casas da cidade velha, quase na superfície
for i, c in { { 40, -150, 0 }, { 95, -185, 30 }, { 52, -205, 10 }, { 100, -150, -20 } } do
	peca(torre, "TelhadoVelho" .. i, Vector3.new(9, 1, 7), CFrame.new(c[1], -20.6, c[2]) * CFrame.Angles(0, math.rad(c[3]), math.rad(8)), rgb(90, 55, 45), M.Slate)
end

-- carro do Lúcio (só aparece a partir do capítulo 4)
local car = modelo(ext, "CarroDoLucio")
local VERMELHO = rgb(118, 40, 38)
local corpo = peca(car, "Corpo", Vector3.new(5, 1.5, 9), Vector3.new(-10, 1.3, -16), VERMELHO, M.SmoothPlastic)
peca(car, "Cabine", Vector3.new(4.6, 1.5, 4.8), Vector3.new(-10, 2.8, -15.4), VERMELHO)
peca(car, "Vidro", Vector3.new(4.4, 1.2, 4.9), Vector3.new(-10, 2.85, -15.4), rgb(40, 50, 60), M.Glass, { Transparency = 0.4 })
for _, x in { -12.4, -7.6 } do
	for _, z in { -19, -13 } do
		peca(car, "Roda", Vector3.new(1, 2, 2), Vector3.new(x, 0.55, z), rgb(20, 20, 20), M.SmoothPlastic, { Shape = Enum.PartType.Cylinder })
	end
end
for _, x in { -11.6, -8.4 } do
	local farol = peca(car, "Farol", Vector3.new(0.8, 0.5, 0.2), Vector3.new(x, 1.4, -20.55), rgb(255, 240, 200), M.Neon)
	local s = luz(farol, "SpotLight", rgb(255, 235, 200), 1.2, 40)
	s.Face = Enum.NormalId.Front
	s.Angle = 50
end
aviso(corpo, "Ouvir o rádio do carro", "Carro do Lúcio", 10)

-- ================================================================= sons
local sons = Instance.new("Folder")
sons.Name = "Sons"
sons.Parent = Workspace
local function som(nome, id, vol, loop, vel)
	local s = Instance.new("Sound")
	s.Name = nome
	s.SoundId = id
	s.Volume = vol
	s.Looped = loop or false
	s.PlaybackSpeed = vel or 1
	s.Parent = sons
end
-- coloque aqui os IDs de áudio que você escolher na Creator Store (veja o README)
som("Chiado", "", 0.5, true)
som("Murmurio", "", 0.35, true)
som("Sino", "", 0.8)
som("Vinheta", "", 0.6)
som("Bip", "rbxasset://sounds/electronicpingshort.wav", 0.4)
som("Erro", "rbxasset://sounds/electronicpingshort.wav", 0.4, false, 0.5)
som("Papel", "rbxasset://sounds/clickfast.wav", 0.5)
som("Falha", "rbxasset://sounds/clickfast.wav", 0.25, false, 0.6)

-- ================================================================= luz e céu
Lighting.ClockTime = 3.2
Lighting.Brightness = 0.8
Lighting.Ambient = rgb(28, 30, 42)
Lighting.OutdoorAmbient = rgb(42, 48, 66)
Lighting.FogColor = rgb(12, 18, 30)
Lighting.FogStart = 20
Lighting.FogEnd = 420
Lighting.GlobalShadows = true
Lighting.Technology = Enum.Technology.Future
Lighting.EnvironmentDiffuseScale = 0.3
Lighting.EnvironmentSpecularScale = 0.5
local bloom = Instance.new("BloomEffect")
bloom.Intensity = 0.6
bloom.Size = 30
bloom.Threshold = 0.9
bloom.Parent = Lighting

StarterPlayer.CharacterWalkSpeed = 12
StarterPlayer.CameraMaxZoomDistance = 24

-- ================================================================= scripts
local function script(classe, nome, arquivo, pai)
	local s = Instance.new(classe)
	s.Name = nome
	s.Source = ler(arquivo)
	s.Parent = pai
	return s
end

local rs = Instance.new("Folder")
rs.Name = "PedraFunda"
rs.Parent = ReplicatedStorage
local remoto = Instance.new("RemoteFunction")
remoto.Name = "Jogo"
remoto.Parent = rs
script("ModuleScript", "Publico", "src/shared/Publico.luau", rs)
script("ModuleScript", "UI", "src/shared/UI.luau", rs)

local ss = Instance.new("Folder")
ss.Name = "PedraFunda"
ss.Parent = ServerStorage
script("ModuleScript", "Conteudo", "src/server/Conteudo.luau", ss)
script("ModuleScript", "Regras", "src/server/Regras.luau", ss)

script("Script", "Servidor", "src/server/Servidor.server.luau", ServerScriptService)
script("Script", "Ambiente", "src/server/Ambiente.server.luau", ServerScriptService)

local sps = StarterPlayer:FindFirstChild("StarterPlayerScripts")
if not sps then
	sps = Instance.new("StarterPlayerScripts")
	sps.Parent = StarterPlayer
end
script("LocalScript", "Cliente", "src/client/Cliente.client.luau", sps)

fs.writeFile("PedraFunda.rbxlx", roblox.serializePlace(game, true))
print("ok: PedraFunda.rbxlx")
