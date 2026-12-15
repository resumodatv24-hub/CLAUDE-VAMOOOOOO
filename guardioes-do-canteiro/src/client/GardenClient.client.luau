-- Guardiões do Canteiro: jogo de defesa em fileiras (cliente).
-- Tabuleiro 5 x 9, Orvalho como recurso, 6 plantas, 4 pragas, 5 fases.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")
local Debris = game:GetService("Debris")

local D = require(ReplicatedStorage:WaitForChild("GameData"))
local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local camera = workspace.CurrentCamera

local TILE = D.TILE
local ROWS, COLS = D.ROWS, D.COLS
local BOARD_END_X = (COLS - 1) * TILE + TILE / 2 -- borda direita do gramado
local SPAWN_X = BOARD_END_X + 5
local HOUSE_X = -TILE / 2 - 3 -- passou daqui: derrota

------------------------------------------------------------------------
-- Progresso salvo
------------------------------------------------------------------------
local progress = { unlocked = 1, cleared = 0, volume = 0.6, autoCollect = false }
local progressRF = ReplicatedStorage:WaitForChild("ProgressRF", 10)

local function applyServerData(d)
	if type(d) == "table" then
		for k, v in pairs(d) do
			progress[k] = v
		end
	end
end

local function callServer(kind, value, wait)
	if not progressRF then
		return
	end
	local function run()
		local ok, res = pcall(function()
			return progressRF:InvokeServer(kind, value)
		end)
		if ok then
			applyServerData(res)
		end
	end
	if wait then
		run()
	else
		task.spawn(run)
	end
end

callServer("get", nil, true)

------------------------------------------------------------------------
-- Som
------------------------------------------------------------------------
local master = Instance.new("SoundGroup")
master.Name = "CanteiroSom"
master.Volume = progress.volume
master.Parent = SoundService

local SFX = {
	click = { "rbxasset://sounds/electronicpingshort.wav", 0.6, 1.4 },
	plant = { "rbxasset://sounds/collide.wav", 0.8, 1.2 },
	collect = { "rbxasset://sounds/electronicpingshort.wav", 0.7, 1.9 },
	shoot = { "rbxasset://sounds/swordlunge.wav", 0.25, 1.8 },
	hit = { "rbxasset://sounds/swordslash.wav", 0.25, 1.4 },
	boom = { "rbxasset://sounds/collide.wav", 1, 0.5 },
	chomp = { "rbxasset://sounds/clickfast.wav", 0.4, 0.8 },
	win = { "rbxasset://sounds/victory.wav", 0.9, 1 },
	lose = { "rbxasset://sounds/uuhhh.mp3", 0.9, 0.8 },
	wave = { "rbxasset://sounds/unsheath.wav", 0.8, 0.7 },
}
local soundTemplates = {}
for name, info in pairs(SFX) do
	local s = Instance.new("Sound")
	s.Name = "sfx_" .. name
	s.SoundId = info[1]
	s.Volume = info[2]
	s.PlaybackSpeed = info[3]
	s.SoundGroup = master
	s.Parent = SoundService
	soundTemplates[name] = s
end
local lastPlayed = {}
local function sfx(name)
	local t = soundTemplates[name]
	if not t or master.Volume <= 0 then
		return
	end
	local now = os.clock()
	if lastPlayed[name] and now - lastPlayed[name] < 0.06 then
		return
	end
	lastPlayed[name] = now
	local s = t:Clone()
	s.Parent = SoundService
	s:Play()
	Debris:AddItem(s, 4)
end

------------------------------------------------------------------------
-- Construção 3D
------------------------------------------------------------------------
local world = Instance.new("Folder")
world.Name = "CanteiroMundo"
world.Parent = workspace
local dynamic = Instance.new("Folder")
dynamic.Name = "CanteiroDinamico"
dynamic.Parent = workspace

local SM = Enum.Material.SmoothPlastic
local function part(parent, shape, size, color, cf, material, extra)
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.CastShadow = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if shape then
		p.Shape = shape
	end
	p.Size = size
	p.Color = color
	p.Material = material or SM
	p.CFrame = cf
	if extra then
		for k, v in pairs(extra) do
			p[k] = v
		end
	end
	p.Parent = parent
	return p
end
local BALL, CYL = Enum.PartType.Ball, Enum.PartType.Cylinder
local UPRIGHT = CFrame.Angles(0, 0, math.rad(90)) -- cilindro em pé

local function tilePos(r, c)
	return Vector3.new((c - 1) * TILE, 0.2, (r - 1) * TILE)
end

local tiles = {}
local function buildScenery()
	part(world, nil, Vector3.new(260, 2, 200), Color3.fromRGB(70, 125, 55), CFrame.new(24, -1.1, 12), Enum.Material.Grass)
	for r = 1, ROWS do
		tiles[r] = {}
		for c = 1, COLS do
			local light = (r + c) % 2 == 0
			local col = light and Color3.fromRGB(120, 196, 88) or Color3.fromRGB(98, 172, 72)
			tiles[r][c] = part(world, nil, Vector3.new(TILE, 0.4, TILE), col, CFrame.new(tilePos(r, c) - Vector3.new(0, 0.2, 0)), SM)
		end
	end
	-- trilha de terra por onde as pragas chegam
	part(world, nil, Vector3.new(30, 0.3, ROWS * TILE + 4), Color3.fromRGB(120, 88, 58), CFrame.new(BOARD_END_X + 15, -0.05, 12), Enum.Material.Ground)
	-- poças de lama ao fundo
	for i = 1, 5 do
		part(world, CYL, Vector3.new(0.2, 5 + i % 3, 5 + i % 3), Color3.fromRGB(80, 60, 45), CFrame.new(BOARD_END_X + 12 + (i % 2) * 8, 0.12, (i - 1) * TILE) * UPRIGHT, Enum.Material.Mud)
	end
	-- cercas vivas no topo e embaixo
	for x = -6, 60, 4 do
		part(world, nil, Vector3.new(4, 2.4, 2.4), Color3.fromRGB(45, 110, 45), CFrame.new(x, 1.2, -4.6), Enum.Material.Grass)
		part(world, nil, Vector3.new(4, 1.2, 1.6), Color3.fromRGB(45, 110, 45), CFrame.new(x, 0.6, (ROWS - 1) * TILE + 4.4), Enum.Material.Grass)
	end
	-- flores decorativas na cerca de trás
	for i = 0, 15 do
		local cols = { Color3.fromRGB(255, 220, 90), Color3.fromRGB(255, 140, 190), Color3.fromRGB(255, 255, 255) }
		part(world, BALL, Vector3.new(0.9, 0.9, 0.9), cols[i % 3 + 1], CFrame.new(-6 + i * 4.2, 2.6, -4.2), SM)
	end
	-- a estufa que os guardiões protegem (à esquerda)
	local gx = HOUSE_X - 5
	part(world, nil, Vector3.new(8, 0.6, ROWS * TILE + 6), Color3.fromRGB(190, 180, 160), CFrame.new(gx, 0.3, 12), Enum.Material.Concrete)
	part(world, nil, Vector3.new(7, 9, ROWS * TILE + 4), Color3.fromRGB(200, 240, 255), CFrame.new(gx, 5, 12), Enum.Material.Glass, { Transparency = 0.55 })
	for z = -3, 27, 6 do
		part(world, nil, Vector3.new(7.2, 0.5, 0.5), Color3.fromRGB(240, 240, 240), CFrame.new(gx, 9.5, z), SM)
		part(world, nil, Vector3.new(0.5, 9, 0.5), Color3.fromRGB(240, 240, 240), CFrame.new(gx + 3.5, 5, z), SM)
	end
	part(world, nil, Vector3.new(7.4, 0.6, ROWS * TILE + 4.4), Color3.fromRGB(240, 240, 240), CFrame.new(gx, 9.8, 12), SM)
	for i = 0, 6 do
		part(world, nil, Vector3.new(1.6, 1.2, 1.6), Color3.fromRGB(180, 95, 60), CFrame.new(gx - 1, 1.2, -1 + i * 4.3), Enum.Material.Brick)
		part(world, BALL, Vector3.new(1.6, 1.6, 1.6), Color3.fromRGB(90, 190, 90), CFrame.new(gx - 1, 2.4, -1 + i * 4.3), SM)
	end
	-- árvores ao redor
	local function tree(x, z, s)
		part(world, CYL, Vector3.new(6 * s, 1.2 * s, 1.2 * s), Color3.fromRGB(110, 75, 45), CFrame.new(x, 3 * s, z) * UPRIGHT, Enum.Material.Wood)
		part(world, BALL, Vector3.new(6 * s, 6 * s, 6 * s), Color3.fromRGB(55, 140, 60), CFrame.new(x, 7 * s, z), Enum.Material.Grass)
	end
	tree(-18, -12, 1.2)
	tree(8, -14, 1)
	tree(34, -15, 1.3)
	tree(60, -12, 1.1)
	tree(72, 6, 1.2)
	tree(70, 26, 1)
end
buildScenery()

-- destaque da casa sob o mouse
local hoverPart = part(world, nil, Vector3.new(TILE - 0.3, 0.1, TILE - 0.3), Color3.fromRGB(255, 255, 255), CFrame.new(0, -50, 0), Enum.Material.Neon, { Transparency = 0.7 })

camera.CameraType = Enum.CameraType.Scriptable
camera.FieldOfView = 40
local function placeCamera()
	camera.CameraType = Enum.CameraType.Scriptable
	camera.CFrame = CFrame.lookAt(Vector3.new(26, 64, 58), Vector3.new(26, 0, 14.5))
end
placeCamera()

------------------------------------------------------------------------
-- Modelos das plantas
------------------------------------------------------------------------
local function eyes(m, at, dirX, spread, size)
	size = size or 0.7
	for _, s in ipairs({ -1, 1 }) do
		part(m, BALL, Vector3.new(size, size, size), Color3.new(1, 1, 1), CFrame.new(at + Vector3.new(0, 0, s * spread)), SM)
		part(m, BALL, Vector3.new(size * 0.5, size * 0.5, size * 0.5), Color3.fromRGB(20, 20, 20), CFrame.new(at + Vector3.new(dirX * size * 0.35, 0, s * spread)), SM)
	end
end

local PlantBuilders = {}
PlantBuilders.calice = function(m, o, anim)
	part(m, CYL, Vector3.new(2.2, 0.5, 0.5), Color3.fromRGB(70, 150, 70), CFrame.new(o + Vector3.new(0, 1.1, 0)) * UPRIGHT)
	part(m, nil, Vector3.new(1.8, 0.2, 0.8), Color3.fromRGB(110, 200, 90), CFrame.new(o + Vector3.new(0.8, 0.8, 0)) * CFrame.Angles(0, 0, math.rad(25)))
	part(m, nil, Vector3.new(1.8, 0.2, 0.8), Color3.fromRGB(110, 200, 90), CFrame.new(o + Vector3.new(-0.8, 0.8, 0)) * CFrame.Angles(0, 0, math.rad(-25)))
	part(m, CYL, Vector3.new(0.5, 1.4, 1.4), Color3.fromRGB(225, 240, 255), CFrame.new(o + Vector3.new(0, 2.25, 0)) * UPRIGHT)
	part(m, CYL, Vector3.new(1.1, 2.8, 2.8), Color3.fromRGB(225, 240, 255), CFrame.new(o + Vector3.new(0, 2.9, 0)) * UPRIGHT)
	local drop = part(m, BALL, Vector3.new(1.6, 1.6, 1.6), Color3.fromRGB(110, 220, 255), CFrame.new(o + Vector3.new(0, 3.6, 0)), Enum.Material.Neon)
	anim.drop = drop
	eyes(m, o + Vector3.new(1.4, 2.95, 0), 1, 0.45, 0.55)
end
PlantBuilders.espinheira = function(m, o, anim)
	local body = part(m, nil, Vector3.new(2.6, 3.2, 2.6), Color3.fromRGB(70, 165, 60), CFrame.new(o + Vector3.new(0, 1.8, 0)))
	part(m, nil, Vector3.new(1.8, 0.8, 1.8), Color3.fromRGB(95, 190, 80), CFrame.new(o + Vector3.new(0, 3.8, 0)))
	for i, h in ipairs({ 1.2, 2.2, 3.1 }) do
		local off = (i % 2 == 0) and 0.5 or -0.5
		part(m, nil, Vector3.new(0.3, 0.3, 1), Color3.fromRGB(240, 150, 50), CFrame.new(o + Vector3.new(off, h, 1.6)))
		part(m, nil, Vector3.new(0.3, 0.3, 1), Color3.fromRGB(240, 150, 50), CFrame.new(o + Vector3.new(-off, h, -1.6)))
		part(m, nil, Vector3.new(1, 0.3, 0.3), Color3.fromRGB(240, 150, 50), CFrame.new(o + Vector3.new(-1.6, h, off)))
	end
	part(m, nil, Vector3.new(0.3, 1, 0.3), Color3.fromRGB(240, 150, 50), CFrame.new(o + Vector3.new(0, 4.6, 0)))
	anim.barrel = part(m, CYL, Vector3.new(1.6, 1.1, 1.1), Color3.fromRGB(50, 130, 45), CFrame.new(o + Vector3.new(1.8, 2.4, 0)))
	part(m, CYL, Vector3.new(0.2, 0.7, 0.7), Color3.fromRGB(25, 50, 25), CFrame.new(o + Vector3.new(2.62, 2.4, 0)))
	eyes(m, o + Vector3.new(1.3, 3.2, 0), 1, 0.55)
	anim.body = body
end
PlantBuilders.casco = function(m, o, anim)
	anim.body = part(m, nil, Vector3.new(4, 3.4, 4.6), Color3.fromRGB(135, 122, 105), CFrame.new(o + Vector3.new(0, 1.7, 0)), Enum.Material.Slate)
	anim.top = part(m, nil, Vector3.new(3.2, 1.2, 3.8), Color3.fromRGB(150, 138, 120), CFrame.new(o + Vector3.new(0, 3.9, 0)), Enum.Material.Slate)
	part(m, nil, Vector3.new(3.4, 0.4, 4), Color3.fromRGB(80, 160, 70), CFrame.new(o + Vector3.new(0, 4.6, 0)), Enum.Material.Grass)
	part(m, BALL, Vector3.new(0.8, 0.8, 0.8), Color3.fromRGB(255, 220, 90), CFrame.new(o + Vector3.new(0.6, 5, 0.9)))
	eyes(m, o + Vector3.new(2, 2.6, 0), 1, 0.8, 0.8)
	part(m, nil, Vector3.new(0.2, 0.25, 1.4), Color3.fromRGB(60, 50, 40), CFrame.new(o + Vector3.new(2.05, 1.6, 0)))
end
PlantBuilders.brotogelo = function(m, o, anim)
	part(m, CYL, Vector3.new(0.6, 2.6, 2.6), Color3.fromRGB(120, 140, 170), CFrame.new(o + Vector3.new(0, 0.3, 0)) * UPRIGHT, Enum.Material.Slate)
	local ice = Color3.fromRGB(170, 225, 255)
	anim.body = part(m, nil, Vector3.new(1, 3.6, 1), ice, CFrame.new(o + Vector3.new(0, 2.2, 0)) * CFrame.Angles(0, math.rad(45), math.rad(8)), Enum.Material.Glass, { Transparency = 0.15 })
	part(m, nil, Vector3.new(0.8, 2.4, 0.8), ice, CFrame.new(o + Vector3.new(-0.5, 1.6, 0.7)) * CFrame.Angles(math.rad(20), math.rad(45), 0), Enum.Material.Glass, { Transparency = 0.15 })
	part(m, nil, Vector3.new(0.8, 2.2, 0.8), ice, CFrame.new(o + Vector3.new(-0.5, 1.5, -0.7)) * CFrame.Angles(math.rad(-20), math.rad(45), 0), Enum.Material.Glass, { Transparency = 0.15 })
	part(m, BALL, Vector3.new(1.6, 1.6, 1.6), Color3.fromRGB(200, 240, 255), CFrame.new(o + Vector3.new(0.4, 3.1, 0)), SM)
	anim.barrel = part(m, CYL, Vector3.new(1.3, 0.8, 0.8), Color3.fromRGB(120, 210, 255), CFrame.new(o + Vector3.new(1.4, 2.8, 0)), Enum.Material.Neon)
	eyes(m, o + Vector3.new(1.05, 3.35, 0), 1, 0.35, 0.5)
end
PlantBuilders.cogumelo = function(m, o, anim)
	part(m, CYL, Vector3.new(2, 1.4, 1.4), Color3.fromRGB(245, 235, 210), CFrame.new(o + Vector3.new(0, 1, 0)) * UPRIGHT)
	anim.cap = part(m, CYL, Vector3.new(0.9, 3.8, 3.8), Color3.fromRGB(150, 80, 205), CFrame.new(o + Vector3.new(0, 2.3, 0)) * UPRIGHT)
	anim.dome = part(m, BALL, Vector3.new(3.1, 3.1, 3.1), Color3.fromRGB(150, 80, 205), CFrame.new(o + Vector3.new(0, 2.8, 0)))
	for i = 0, 4 do
		local a = i * math.pi * 2 / 5
		part(m, nil, Vector3.new(0.5, 0.3, 0.5), Color3.fromRGB(255, 230, 60), CFrame.new(o + Vector3.new(math.cos(a) * 1, 4.2, math.sin(a) * 1)), Enum.Material.Neon)
	end
	eyes(m, o + Vector3.new(0.75, 1.3, 0), 1, 0.3, 0.45)
end
PlantBuilders.urtiga = function(m, o, anim)
	part(m, nil, Vector3.new(2, 1.4, 2), Color3.fromRGB(50, 120, 50), CFrame.new(o + Vector3.new(0, 0.8, 0)))
	part(m, CYL, Vector3.new(1, 0.6, 0.6), Color3.fromRGB(50, 120, 50), CFrame.new(o + Vector3.new(0, 1.8, 0)) * UPRIGHT)
	local center = o + Vector3.new(0, 2.4, 0)
	local spinners = {}
	table.insert(spinners, { part(m, CYL, Vector3.new(0.5, 4.2, 4.2), Color3.fromRGB(215, 60, 85), CFrame.new(center) * UPRIGHT), CFrame.new() * UPRIGHT })
	for i = 0, 5 do
		local a = i * math.pi / 3
		local off = CFrame.Angles(0, a, 0) * CFrame.new(2.3, 0, 0)
		table.insert(spinners, { part(m, nil, Vector3.new(1.2, 0.3, 0.3), Color3.fromRGB(255, 200, 70), CFrame.new(center) * off), off })
	end
	part(m, BALL, Vector3.new(1.3, 1.3, 1.3), Color3.fromRGB(255, 120, 140), CFrame.new(center + Vector3.new(0, 0.6, 0)), Enum.Material.Neon)
	anim.spinCenter = center
	anim.spinners = spinners
end

------------------------------------------------------------------------
-- Modelos das pragas (construídos na origem, movidos com PivotTo)
------------------------------------------------------------------------
local EnemyBuilders = {}
EnemyBuilders.lodo = function(m)
	local body = part(m, BALL, Vector3.new(3.2, 3.2, 3.2), Color3.fromRGB(115, 88, 55), CFrame.new(0, 1.6, 0), Enum.Material.Mud)
	part(m, BALL, Vector3.new(1, 1, 1), Color3.fromRGB(90, 68, 42), CFrame.new(0.6, 2.8, 0.8), Enum.Material.Mud)
	part(m, BALL, Vector3.new(0.8, 0.8, 0.8), Color3.fromRGB(90, 68, 42), CFrame.new(0.9, 1.6, -1.2), Enum.Material.Mud)
	eyes(m, Vector3.new(-1.25, 2.3, 0), -1, 0.55, 0.8)
	part(m, nil, Vector3.new(0.2, 0.3, 1.2), Color3.fromRGB(40, 25, 15), CFrame.new(-1.5, 1.4, 0))
	return body
end
EnemyBuilders.pedra = function(m)
	local body = part(m, BALL, Vector3.new(3.4, 3.4, 3.4), Color3.fromRGB(100, 80, 60), CFrame.new(0, 1.7, 0), Enum.Material.Mud)
	part(m, nil, Vector3.new(2.6, 1, 2.8), Color3.fromRGB(125, 125, 130), CFrame.new(0, 3.4, 0) * CFrame.Angles(0, math.rad(10), 0), Enum.Material.Slate)
	part(m, nil, Vector3.new(1.2, 0.8, 1.2), Color3.fromRGB(110, 110, 118), CFrame.new(0.2, 4.1, 0.1) * CFrame.Angles(0, math.rad(30), 0), Enum.Material.Slate)
	part(m, nil, Vector3.new(0.7, 1.8, 2.8), Color3.fromRGB(125, 125, 130), CFrame.new(-1.6, 1.1, 0), Enum.Material.Slate)
	part(m, nil, Vector3.new(1.4, 1.4, 0.6), Color3.fromRGB(110, 110, 118), CFrame.new(0.4, 1.8, 1.6), Enum.Material.Slate)
	eyes(m, Vector3.new(-1.35, 2.5, 0), -1, 0.6, 0.75)
	return body
end
EnemyBuilders.corisco = function(m)
	local body = part(m, nil, Vector3.new(3.4, 1.3, 1.5), Color3.fromRGB(235, 200, 50), CFrame.new(0.2, 1.3, 0))
	part(m, nil, Vector3.new(1.5, 1.3, 1.4), Color3.fromRGB(245, 215, 70), CFrame.new(-2, 1.8, 0))
	part(m, nil, Vector3.new(2.4, 0.4, 0.4), Color3.fromRGB(235, 200, 50), CFrame.new(2.9, 1.7, 0) * CFrame.Angles(0, 0, math.rad(25)))
	part(m, nil, Vector3.new(2.6, 0.25, 0.3), Color3.fromRGB(255, 120, 30), CFrame.new(0.2, 2.0, 0) * CFrame.Angles(0, 0, math.rad(-8)), Enum.Material.Neon)
	for _, x in ipairs({ -1, 1.2 }) do
		for _, z in ipairs({ -0.6, 0.6 }) do
			part(m, nil, Vector3.new(0.35, 0.8, 0.35), Color3.fromRGB(180, 140, 30), CFrame.new(x, 0.4, z))
		end
	end
	eyes(m, Vector3.new(-2.5, 2.1, 0), -1, 0.4, 0.55)
	return body
end
EnemyBuilders.rei = function(m)
	local body = part(m, BALL, Vector3.new(7, 7, 7), Color3.fromRGB(95, 62, 92), CFrame.new(0, 3.5, 0), Enum.Material.Mud)
	part(m, BALL, Vector3.new(2.2, 2.2, 2.2), Color3.fromRGB(75, 48, 72), CFrame.new(1.8, 5.3, 1.8), Enum.Material.Mud)
	part(m, BALL, Vector3.new(1.8, 1.8, 1.8), Color3.fromRGB(75, 48, 72), CFrame.new(2.2, 2, -2.2), Enum.Material.Mud)
	local gold = Color3.fromRGB(240, 190, 50)
	part(m, CYL, Vector3.new(1, 3.6, 3.6), gold, CFrame.new(0, 7.3, 0) * UPRIGHT, Enum.Material.Metal)
	for i = 0, 4 do
		local a = i * math.pi * 2 / 5
		part(m, nil, Vector3.new(0.6, 1.4, 0.6), gold, CFrame.new(math.cos(a) * 1.5, 8.3, math.sin(a) * 1.5), Enum.Material.Metal)
		part(m, BALL, Vector3.new(0.5, 0.5, 0.5), Color3.fromRGB(80, 220, 120), CFrame.new(math.cos(a) * 1.5, 9.1, math.sin(a) * 1.5), Enum.Material.Neon)
	end
	eyes(m, Vector3.new(-2.8, 4.6, 0), -1, 1.1, 1.4)
	part(m, nil, Vector3.new(0.3, 0.6, 3), Color3.fromRGB(35, 15, 25), CFrame.new(-3.25, 2.6, 0))
	return body
end

------------------------------------------------------------------------
-- Estado do jogo
------------------------------------------------------------------------
local G = {
	state = "menu", -- menu | playing | paused | won | lost
	level = 1,
	orvalho = 0,
	time = 0,
	grid = {},
	plants = {},
	enemies = {},
	projectiles = {},
	orbs = {},
	effects = {},
	cooldowns = {},
	selected = nil,
	waveIndex = 0,
	nextWaveAt = 0,
	spawnQueue = {},
	spawnTimer = 0,
	spawnSpacing = 2,
	lastWaveEnd = 0,
	skyTimer = 4,
	timeScale = 1,
	spawned = 0,
	totalEnemies = 0,
	killed = 0,
	lastBanner = "",
}

local UI = {} -- preenchido na seção de interface
local function levelDef()
	return D.Levels[G.level]
end

local function showBanner(text, dur, color)
	G.lastBanner = text
	if UI.banner then
		UI.banner(text, dur, color)
	end
end

------------------------------------------------------------------------
-- Plantas
------------------------------------------------------------------------
local function createPlant(id, r, c)
	local def = D.Plants[id]
	local m = Instance.new("Model")
	m.Name = id
	local o = tilePos(r, c)
	local anim = {}
	PlantBuilders[id](m, o, anim)
	m.Parent = dynamic
	local p = {
		id = id,
		def = def,
		row = r,
		col = c,
		x = o.X,
		hp = def.hp,
		model = m,
		anim = anim,
		timer = def.firstProduce or def.fuse or 0.3,
		spin = 0,
		bornAt = G.time,
	}
	-- pequena animação de nascimento
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then
			p.origColors = p.origColors or {}
			p.origColors[d] = d.Color
		end
	end
	G.grid[r][c] = p
	table.insert(G.plants, p)
	return p
end

local function removePlant(p)
	if p.removed then
		return
	end
	p.removed = true
	if G.grid[p.row] and G.grid[p.row][p.col] == p then
		G.grid[p.row][p.col] = nil
	end
	local i = table.find(G.plants, p)
	if i then
		table.remove(G.plants, i)
	end
	if p.model then
		p.model:Destroy()
	end
end

local function tryPlace(id, r, c, free)
	if G.state ~= "playing" then
		return false, "fora de jogo"
	end
	if r < 1 or r > ROWS or c < 1 or c > COLS then
		return false, "fora do gramado"
	end
	if G.grid[r][c] then
		return false, "casa ocupada"
	end
	local def = D.Plants[id]
	if not def then
		return false, "planta inválida"
	end
	if not free then
		if not table.find(levelDef().plants, id) then
			return false, "planta não liberada"
		end
		if G.orvalho < def.cost then
			return false, "Orvalho insuficiente"
		end
		if (G.cooldowns[id] or 0) > 0 then
			return false, "recarregando"
		end
		G.orvalho -= def.cost
		G.cooldowns[id] = def.cooldown
	end
	createPlant(id, r, c)
	sfx("plant")
	return true
end

------------------------------------------------------------------------
-- Orvalho (recurso)
------------------------------------------------------------------------
local function spawnOrb(from, to, value)
	local p = part(dynamic, BALL, Vector3.new(2, 2, 2), Color3.fromRGB(120, 225, 255), CFrame.new(from), Enum.Material.Neon, { Transparency = 0.05 })
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(120, 225, 255)
	light.Range = 6
	light.Brightness = 1.5
	light.Parent = p
	local orb = { part = p, from = from, to = to, t = 0, fall = (from - to).Magnitude / 7 + 0.3, life = 11, value = value or D.ORB_VALUE }
	table.insert(G.orbs, orb)
	return orb
end

local function collectOrb(orb)
	if orb.collected then
		return
	end
	orb.collected = true
	local i = table.find(G.orbs, orb)
	if i then
		table.remove(G.orbs, i)
	end
	G.orvalho += orb.value
	sfx("collect")
	local p = orb.part
	local target = camera.CFrame.Position + camera.CFrame.LookVector * 12 - camera.CFrame.RightVector * 7 + camera.CFrame.UpVector * 4
	local tw = TweenService:Create(p, TweenInfo.new(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { Position = target, Size = Vector3.new(0.6, 0.6, 0.6) })
	tw:Play()
	Debris:AddItem(p, 0.5)
end

------------------------------------------------------------------------
-- Pragas
------------------------------------------------------------------------
local function spawnEnemy(kind, row, x)
	local def = D.Enemies[kind]
	row = row or math.random(1, ROWS)
	local m = Instance.new("Model")
	m.Name = kind
	local body = EnemyBuilders[kind](m)
	m.PrimaryPart = body
	m.Parent = dynamic
	local colors = {}
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then
			colors[d] = d.Color
		end
	end
	local e = {
		kind = kind,
		def = def,
		row = row,
		x = x or (SPAWN_X + math.random() * 3),
		hp = def.hp,
		maxHp = def.hp,
		slowT = 0,
		flash = 0,
		bob = math.random() * 6,
		model = m,
		pivot0 = m:GetPivot(),
		colors = colors,
		summonT = def.summonEvery,
	}
	table.insert(G.enemies, e)
	return e
end

local function poof(pos, color, size)
	local p = part(dynamic, BALL, Vector3.new(1, 1, 1), color, CFrame.new(pos), Enum.Material.Neon, { Transparency = 0.2 })
	TweenService:Create(p, TweenInfo.new(0.35), { Size = Vector3.new(size, size, size), Transparency = 1 }):Play()
	Debris:AddItem(p, 0.4)
end

local function killEnemy(e)
	if e.dead then
		return
	end
	e.dead = true
	G.killed += 1
	local i = table.find(G.enemies, e)
	if i then
		table.remove(G.enemies, i)
	end
	poof(Vector3.new(e.x, 1.5, (e.row - 1) * TILE), Color3.fromRGB(120, 90, 60), e.def.size * 1.4)
	e.model:Destroy()
end

local function damageEnemy(e, dmg, slow)
	if e.dead then
		return
	end
	e.hp -= dmg
	e.flash = 0.12
	if slow then
		e.slowT = math.max(e.slowT, slow)
	end
	if e.hp <= 0 then
		killEnemy(e)
	end
end

------------------------------------------------------------------------
-- Projéteis e efeitos
------------------------------------------------------------------------
local function fire(p, ice)
	local def = p.def
	local pos = Vector3.new(p.x + 2.4, 2.6, (p.row - 1) * TILE)
	local color = ice and Color3.fromRGB(150, 225, 255) or Color3.fromRGB(240, 160, 60)
	local size = ice and Vector3.new(1, 1, 1) or Vector3.new(1.4, 0.4, 0.4)
	local proj = part(dynamic, ice and BALL or nil, size, color, CFrame.new(pos), Enum.Material.Neon)
	table.insert(G.projectiles, { part = proj, x = pos.X, row = p.row, damage = def.damage, slow = ice and def.slowTime or nil })
	sfx("shoot")
end

local function explode(p)
	local def = p.def
	local center = Vector3.new(p.x, 2, (p.row - 1) * TILE)
	local reach = def.radiusTiles * TILE
	for _, e in ipairs(table.clone(G.enemies)) do
		if math.abs(e.row - p.row) <= 1 and math.abs(e.x - p.x) <= reach then
			damageEnemy(e, def.damage)
		end
	end
	local blast = part(dynamic, BALL, Vector3.new(2, 2, 2), Color3.fromRGB(255, 230, 90), CFrame.new(center), Enum.Material.Neon, { Transparency = 0.1 })
	TweenService:Create(blast, TweenInfo.new(0.5), { Size = Vector3.new(reach * 2.2, reach * 2.2, reach * 2.2), Transparency = 1, Color = Color3.fromRGB(160, 80, 220) }):Play()
	Debris:AddItem(blast, 0.55)
	sfx("boom")
	removePlant(p)
end

local function pulse(p)
	local def = p.def
	local reach = def.radiusTiles * TILE
	local pz = (p.row - 1) * TILE
	local hitAny = false
	for _, e in ipairs(table.clone(G.enemies)) do
		local dz = (e.row - 1) * TILE - pz
		local dx = e.x - p.x
		if dx * dx + dz * dz <= reach * reach then
			hitAny = true
			damageEnemy(e, def.damage)
		end
	end
	if hitAny then
		local ring = part(dynamic, CYL, Vector3.new(0.3, 2, 2), Color3.fromRGB(255, 120, 140), CFrame.new(p.x, 0.6, pz) * UPRIGHT, Enum.Material.Neon, { Transparency = 0.3 })
		TweenService:Create(ring, TweenInfo.new(0.35), { Size = Vector3.new(0.3, reach * 2, reach * 2), Transparency = 1 }):Play()
		Debris:AddItem(ring, 0.4)
		sfx("hit")
	end
	return hitAny
end

local function enemyAhead(row, x)
	for _, e in ipairs(G.enemies) do
		if e.row == row and e.x >= x - 1 and e.x <= BOARD_END_X + 2 then
			return true
		end
	end
	return false
end

------------------------------------------------------------------------
-- Fases e ondas
------------------------------------------------------------------------
local function clearBoard()
	for _, p in ipairs(table.clone(G.plants)) do
		removePlant(p)
	end
	dynamic:ClearAllChildren()
	G.plants, G.enemies, G.projectiles, G.orbs = {}, {}, {}, {}
	G.grid = {}
	for r = 1, ROWS do
		G.grid[r] = {}
	end
	G.selected = nil
	hoverPart.CFrame = CFrame.new(0, -50, 0)
end

local function startLevel(n)
	n = math.clamp(n, 1, D.MAX_LEVEL)
	clearBoard()
	G.level = n
	local def = levelDef()
	G.orvalho = def.start
	G.time = 0
	G.cooldowns = {}
	for _, id in ipairs(def.plants) do
		G.cooldowns[id] = D.Plants[id].startCooldown or 0
	end
	G.waveIndex = 0
	G.nextWaveAt = def.firstWave
	G.spawnQueue = {}
	G.spawnTimer = 0
	G.lastWaveEnd = 0
	G.skyTimer = 4
	G.spawned = 0
	G.killed = 0
	G.totalEnemies = 0
	for _, w in ipairs(def.waves) do
		G.totalEnemies += #w
	end
	G.state = "playing"
	if UI.onLevelStart then
		UI.onLevelStart()
	end
	showBanner(("Fase %d: %s"):format(n, def.name), 3)
	task.delay(3.2, function()
		if G.state == "playing" and G.level == n and G.time < 6 then
			showBanner("Prepare-se! As pragas vêm aí.", 2.5)
		end
	end)
end

local function endLevel(won)
	if G.state ~= "playing" then
		return
	end
	G.selected = nil
	if won then
		G.state = "won"
		progress.cleared = math.max(progress.cleared, G.level)
		progress.unlocked = math.max(progress.unlocked, math.min(G.level + 1, D.MAX_LEVEL))
		callServer("won", G.level)
		sfx("win")
	else
		G.state = "lost"
		sfx("lose")
	end
	if UI.onLevelEnd then
		UI.onLevelEnd(won)
	end
end

local function startNextWave()
	local def = levelDef()
	G.waveIndex += 1
	local wave = def.waves[G.waveIndex]
	G.spawnQueue = table.clone(wave)
	G.spawnQueue.final = nil
	if wave.final then
		showBanner("ONDA FINAL!", 3, Color3.fromRGB(255, 90, 70))
		sfx("wave")
		G.spawnTimer = 2.5
		G.spawnSpacing = 1.3
	else
		if G.waveIndex == 1 then
			showBanner("As pragas estão chegando!", 2)
		end
		G.spawnTimer = 0
		G.spawnSpacing = 2.2
	end
end

local function updateWaves(dt)
	local def = levelDef()
	if #G.spawnQueue > 0 then
		G.spawnTimer -= dt
		if G.spawnTimer <= 0 then
			local kind = table.remove(G.spawnQueue, 1)
			spawnEnemy(kind, kind == "rei" and 3 or nil)
			G.spawned += 1
			G.spawnTimer = G.spawnSpacing
			if #G.spawnQueue == 0 then
				G.lastWaveEnd = G.time
				G.nextWaveAt = G.time + def.gap
			end
		end
	elseif G.waveIndex < #def.waves then
		local clearEarly = G.waveIndex > 0 and #G.enemies == 0 and G.time >= G.lastWaveEnd + 6
		if G.time >= G.nextWaveAt or clearEarly then
			startNextWave()
		end
	elseif #G.enemies == 0 then
		endLevel(true)
	end
end

------------------------------------------------------------------------
-- Simulação
------------------------------------------------------------------------
local function simulate(dt)
	G.time += dt
	local def = levelDef()

	for id, cd in pairs(G.cooldowns) do
		if cd > 0 then
			G.cooldowns[id] = math.max(0, cd - dt)
		end
	end

	-- Orvalho que cai do céu
	G.skyTimer -= dt
	if G.skyTimer <= 0 then
		G.skyTimer = def.sky
		local r = math.random(1, ROWS)
		local x = math.random() * (BOARD_END_X - 6) + 1
		local to = Vector3.new(x, 1.3, (r - 1) * TILE + (math.random() - 0.5) * 2)
		spawnOrb(to + Vector3.new(0, 36, 0), to)
	end

	-- plantas
	for _, p in ipairs(table.clone(G.plants)) do
		if not p.removed then
			local pd = p.def
			if p.id == "calice" then
				p.timer -= dt
				if p.timer <= 0 then
					p.timer = pd.produceEvery
					local o = tilePos(p.row, p.col)
					local to = o + Vector3.new((math.random() - 0.5) * 3, 1.1, 1.6 + math.random() * 0.8)
					spawnOrb(o + Vector3.new(0, 4, 0), to)
				end
			elseif p.id == "espinheira" or p.id == "brotogelo" then
				p.timer -= dt
				if p.timer <= 0 and enemyAhead(p.row, p.x) then
					p.timer = pd.fireEvery
					p.recoil = 0.15
					fire(p, p.id == "brotogelo")
				end
			elseif p.id == "cogumelo" then
				p.timer -= dt
				if p.timer <= 0 then
					explode(p)
				end
			elseif p.id == "urtiga" then
				p.timer -= dt
				if p.timer <= 0 then
					if pulse(p) then
						p.timer = pd.pulseEvery
					else
						p.timer = 0.1
					end
				end
			end
			if not p.removed and p.hp <= 0 then
				poof(tilePos(p.row, p.col) + Vector3.new(0, 1.5, 0), Color3.fromRGB(90, 160, 70), 4)
				removePlant(p)
			end
		end
	end

	-- pragas
	for _, e in ipairs(table.clone(G.enemies)) do
		if not e.dead then
			e.slowT = math.max(0, e.slowT - dt)
			e.flash = math.max(0, e.flash - dt)
			local mult = e.slowT > 0 and 0.5 or 1
			local reach = e.def.size * 0.5 + 1.2
			local target = nil
			for c = COLS, 1, -1 do
				local p = G.grid[e.row][c]
				if p and not p.removed then
					local d = e.x - p.x
					if d <= reach and d >= -1.5 then
						target = p
						break
					end
				end
			end
			if target then
				e.eating = true
				target.hp -= e.def.dps * mult * dt
				target.hurt = 0.1
				e.chompT = (e.chompT or 0) - dt
				if e.chompT <= 0 then
					e.chompT = 0.8
					sfx("chomp")
				end
			else
				e.eating = false
				e.x -= e.def.speed * mult * dt
			end
			if e.def.boss then
				e.summonT -= dt
				if e.summonT <= 0 then
					e.summonT = e.def.summonEvery
					for _, dr in ipairs({ -1, 1 }) do
						local r = math.clamp(e.row + dr * math.random(1, 2), 1, ROWS)
						spawnEnemy("lodo", r, math.min(e.x + 2, SPAWN_X))
					end
					showBanner("O Rei Lamaçal chamou reforços!", 2, Color3.fromRGB(200, 140, 255))
				end
			end
			if e.x < HOUSE_X then
				endLevel(false)
				return
			end
		end
	end

	-- projéteis
	for _, pr in ipairs(table.clone(G.projectiles)) do
		pr.x += 30 * dt
		local hit = nil
		for _, e in ipairs(G.enemies) do
			if e.row == pr.row and math.abs(e.x - pr.x) < e.def.size * 0.5 + 0.4 then
				if not hit or e.x < hit.x then
					hit = e
				end
			end
		end
		if hit or pr.x > SPAWN_X + 6 then
			if hit then
				damageEnemy(hit, pr.damage, pr.slow)
				poof(Vector3.new(pr.x, 2.6, (pr.row - 1) * TILE), pr.part.Color, 1.6)
			end
			pr.part:Destroy()
			table.remove(G.projectiles, table.find(G.projectiles, pr))
		end
	end

	-- orbes
	for _, orb in ipairs(table.clone(G.orbs)) do
		if orb.t < orb.fall then
			orb.t = math.min(orb.fall, orb.t + dt)
		else
			orb.life -= dt
			if progress.autoCollect and orb.life < 10.2 then
				collectOrb(orb)
			elseif orb.life <= 0 then
				orb.collected = true
				table.remove(G.orbs, table.find(G.orbs, orb))
				orb.part:Destroy()
			end
		end
	end

	if G.state == "playing" then
		updateWaves(dt)
	end
end

------------------------------------------------------------------------
-- Visual (a cada quadro)
------------------------------------------------------------------------
local clock = 0
local HURT = Color3.fromRGB(255, 255, 255)
local SLOWC = Color3.fromRGB(140, 200, 255)
local function render(dt)
	clock += dt
	for _, e in ipairs(G.enemies) do
		local z = (e.row - 1) * TILE
		local bobY = e.eating and math.abs(math.sin(clock * 9 + e.bob)) * 0.25 or math.abs(math.sin(clock * (e.def.speed * 3 + 2) + e.bob)) * 0.45
		local tilt = e.eating and math.sin(clock * 9 + e.bob) * 0.12 or 0
		e.model:PivotTo(CFrame.new(e.x, bobY, z) * CFrame.Angles(0, 0, tilt) * e.pivot0.Rotation + Vector3.new(0, e.pivot0.Position.Y, 0))
		local mode = e.flash > 0 and 1 or (e.slowT > 0 and 2 or 0)
		if mode ~= e.colorMode then
			e.colorMode = mode
			for pt, c in pairs(e.colors) do
				if pt.Parent then
					if mode == 1 then
						pt.Color = c:Lerp(HURT, 0.6)
					elseif mode == 2 then
						pt.Color = c:Lerp(SLOWC, 0.5)
					else
						pt.Color = c
					end
				end
			end
		end
	end
	for _, pr in ipairs(G.projectiles) do
		pr.part.CFrame = CFrame.new(pr.x, 2.6, (pr.row - 1) * TILE)
	end
	for _, orb in ipairs(G.orbs) do
		local a = orb.fall > 0 and orb.t / orb.fall or 1
		local pos = orb.from:Lerp(orb.to, a) + Vector3.new(0, math.sin(clock * 3 + orb.from.X) * 0.25, 0)
		orb.part.CFrame = CFrame.new(pos)
		if orb.life < 3 then
			orb.part.Transparency = (math.floor(clock * 8) % 2 == 0) and 0.6 or 0.05
		end
	end
	for _, p in ipairs(G.plants) do
		local a = p.anim
		if p.id == "calice" and a.drop then
			local s = 1.4 + math.sin(clock * 3 + p.col) * 0.2
			a.drop.Size = Vector3.new(s, s, s)
		elseif p.id == "urtiga" and a.spinners then
			p.spin += dt * 5
			local base = CFrame.new(a.spinCenter) * CFrame.Angles(0, p.spin, 0)
			for _, sp in ipairs(a.spinners) do
				sp[1].CFrame = base * sp[2]
			end
		elseif p.id == "cogumelo" and a.cap then
			local on = math.floor(clock * 12) % 2 == 0
			local c = on and Color3.fromRGB(255, 240, 150) or Color3.fromRGB(150, 80, 205)
			a.cap.Color = c
			a.dome.Color = c
		end
		if p.hurt and p.hurt > 0 then
			p.hurt -= dt
		end
		if p.id == "casco" and a.body and p.hp < p.def.hp * 0.5 and not p.cracked then
			p.cracked = true
			a.body.Color = Color3.fromRGB(95, 85, 72)
			a.top.Color = Color3.fromRGB(100, 90, 78)
		end
	end
end

------------------------------------------------------------------------
-- Interface
------------------------------------------------------------------------
local FONT = Enum.Font.FredokaOne
local FONT2 = Enum.Font.GothamBold

local function new(class, props, children)
	local inst = Instance.new(class)
	for k, v in pairs(props or {}) do
		if k ~= "Parent" then
			inst[k] = v
		end
	end
	for _, ch in ipairs(children or {}) do
		ch.Parent = inst
	end
	if props and props.Parent then
		inst.Parent = props.Parent
	end
	return inst
end
local function corner(r)
	return new("UICorner", { CornerRadius = UDim.new(0, r or 12) })
end
local function stroke(color, th)
	return new("UIStroke", { Color = color or Color3.fromRGB(40, 60, 30), Thickness = th or 3, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
end

local gui = new("ScreenGui", { Name = "CanteiroGui", ResetOnSpawn = false, IgnoreGuiInset = true, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, Parent = playerGui })
local uiScale = new("UIScale", { Parent = gui })
local function updateScale()
	local vs = camera.ViewportSize
	uiScale.Scale = math.clamp(math.min(vs.X / 1280, vs.Y / 720), 0.55, 1.4)
end
updateScale()
camera:GetPropertyChangedSignal("ViewportSize"):Connect(updateScale)

local function button(parent, text, size, pos, color, onClick, name)
	local b = new("TextButton", {
		Name = name or text,
		Parent = parent,
		Size = size,
		Position = pos,
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = color or Color3.fromRGB(110, 190, 70),
		Text = text,
		TextColor3 = Color3.new(1, 1, 1),
		Font = FONT,
		TextScaled = true,
		AutoButtonColor = true,
	}, {
		corner(14),
		stroke(Color3.fromRGB(35, 60, 25), 3),
		new("UITextSizeConstraint", { MaxTextSize = 34 }),
		new("UIPadding", { PaddingTop = UDim.new(0, 6), PaddingBottom = UDim.new(0, 6), PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8) }),
	})
	b.MouseButton1Click:Connect(function()
		sfx("click")
		onClick(b)
	end)
	return b
end

local function panel(parent, name, size, color)
	return new("Frame", {
		Name = name,
		Parent = parent,
		Size = size,
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = color or Color3.fromRGB(245, 235, 200),
	}, { corner(22), stroke(Color3.fromRGB(70, 100, 40), 5) })
end

local function label(parent, text, size, pos, color, font, name)
	return new("TextLabel", {
		Name = name or "Label",
		Parent = parent,
		Size = size,
		Position = pos,
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundTransparency = 1,
		Text = text,
		TextColor3 = color or Color3.fromRGB(60, 80, 35),
		Font = font or FONT,
		TextScaled = true,
	})
end

-- ===== Menu principal =====
local menu = new("Frame", { Name = "Menu", Parent = gui, Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(30, 70, 35), BackgroundTransparency = 0.35 })
local titleFrame = new("Frame", { Name = "Titulo", Parent = menu, Size = UDim2.fromOffset(760, 190), Position = UDim2.new(0.5, 0, 0.2, 0), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1 })
local titleLbl = label(titleFrame, D.TITLE, UDim2.new(1, 0, 0.62, 0), UDim2.fromScale(0.5, 0.32), Color3.fromRGB(255, 236, 120), FONT, "TituloTexto")
new("UIStroke", { Parent = titleLbl, Color = Color3.fromRGB(60, 40, 20), Thickness = 4 })
local subLbl = label(titleFrame, D.SUBTITLE, UDim2.new(0.9, 0, 0.22, 0), UDim2.fromScale(0.5, 0.82), Color3.fromRGB(230, 255, 220), FONT2, "Subtitulo")
new("UIStroke", { Parent = subLbl, Color = Color3.fromRGB(20, 50, 20), Thickness = 2 })

local mainButtons = new("Frame", { Name = "Botoes", Parent = menu, Size = UDim2.fromOffset(340, 300), Position = UDim2.new(0.5, 0, 0.62, 0), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1 })
local levelsPanel = panel(menu, "Fases", UDim2.fromOffset(820, 470))
local optionsPanel = panel(menu, "Opcoes", UDim2.fromOffset(560, 420))
levelsPanel.Visible = false
optionsPanel.Visible = false

local function showMenuPage(page)
	titleFrame.Visible = page == "main"
	mainButtons.Visible = page == "main"
	levelsPanel.Visible = page == "levels"
	optionsPanel.Visible = page == "options"
	if page == "levels" and UI.refreshLevels then
		UI.refreshLevels()
	end
	if page == "options" and UI.refreshOptions then
		UI.refreshOptions()
	end
end

-- ===== HUD =====
local hud = new("Frame", { Name = "HUD", Parent = gui, Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Visible = false })
local topBar = new("Frame", {
	Name = "Barra",
	Parent = hud,
	Size = UDim2.fromOffset(120, 112),
	Position = UDim2.fromOffset(12, 10),
	BackgroundColor3 = Color3.fromRGB(110, 75, 45),
	AutomaticSize = Enum.AutomaticSize.X,
}, {
	corner(16),
	stroke(Color3.fromRGB(60, 38, 20), 4),
	new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8), VerticalAlignment = Enum.VerticalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder }),
	new("UIPadding", { PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8) }),
})
local resBox = new("Frame", { Name = "Orvalho", Parent = topBar, LayoutOrder = 0, Size = UDim2.fromOffset(96, 96), BackgroundColor3 = Color3.fromRGB(235, 225, 190) }, { corner(12) })
new("Frame", { Parent = resBox, Size = UDim2.fromOffset(40, 40), Position = UDim2.new(0.5, 0, 0, 8), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = Color3.fromRGB(110, 220, 255) }, { corner(20), stroke(Color3.fromRGB(40, 120, 170), 3) })
local resLabel = label(resBox, "0", UDim2.new(1, -8, 0, 28), UDim2.new(0.5, 0, 0, 64), Color3.fromRGB(40, 60, 30), FONT, "Valor")
label(resBox, D.RESOURCE, UDim2.new(1, -8, 0, 14), UDim2.new(0.5, 0, 0, 87), Color3.fromRGB(90, 100, 70), FONT2, "Nome")

local cardsFrame = new("Frame", { Name = "Cartas", Parent = topBar, LayoutOrder = 1, Size = UDim2.fromOffset(0, 96), AutomaticSize = Enum.AutomaticSize.X, BackgroundTransparency = 1 }, {
	new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }),
})
local cards = {}

local shovelBtn = new("TextButton", { Name = "Pa", Parent = topBar, LayoutOrder = 2, Size = UDim2.fromOffset(78, 96), BackgroundColor3 = Color3.fromRGB(200, 185, 150), Text = "", AutoButtonColor = true }, { corner(10) })
local shovelStroke = stroke(Color3.fromRGB(255, 230, 60), 0)
shovelStroke.Parent = shovelBtn
new("Frame", { Parent = shovelBtn, Size = UDim2.fromOffset(8, 40), Position = UDim2.fromOffset(35, 10), BackgroundColor3 = Color3.fromRGB(130, 90, 50), Rotation = 20 })
new("Frame", { Parent = shovelBtn, Size = UDim2.fromOffset(24, 22), Position = UDim2.fromOffset(28, 44), BackgroundColor3 = Color3.fromRGB(170, 175, 185), Rotation = 20 }, { corner(6) })
label(shovelBtn, "Pá", UDim2.new(1, -6, 0, 22), UDim2.new(0.5, 0, 0, 82), Color3.fromRGB(60, 45, 25), FONT, "Nome")

local pauseBtn = button(hud, "II", UDim2.fromOffset(64, 64), UDim2.new(1, -48, 0, 48), Color3.fromRGB(230, 160, 60), function()
	if UI.togglePause then
		UI.togglePause()
	end
end, "Pausa")

local progressFrame = new("Frame", { Name = "Progresso", Parent = hud, Size = UDim2.fromOffset(300, 34), Position = UDim2.new(1, -16, 1, -16), AnchorPoint = Vector2.new(1, 1), BackgroundColor3 = Color3.fromRGB(60, 45, 30) }, { corner(10), stroke(Color3.fromRGB(30, 20, 10), 3) })
local progressFill = new("Frame", { Name = "Barra", Parent = progressFrame, Size = UDim2.fromScale(0, 1), BackgroundColor3 = Color3.fromRGB(150, 210, 80) }, { corner(10) })
local progressLabel = label(progressFrame, "", UDim2.new(1, -10, 1, -6), UDim2.fromScale(0.5, 0.5), Color3.new(1, 1, 1), FONT2, "Texto")
progressLabel.ZIndex = 3
local levelLabel = label(hud, "", UDim2.fromOffset(300, 28), UDim2.new(1, -166, 1, -66), Color3.new(1, 1, 1), FONT, "NomeFase")
new("UIStroke", { Parent = levelLabel, Color = Color3.fromRGB(30, 50, 20), Thickness = 2 })

local bossFrame = new("Frame", { Name = "Chefe", Parent = hud, Size = UDim2.fromOffset(420, 30), Position = UDim2.new(0.5, 0, 1, -24), AnchorPoint = Vector2.new(0.5, 1), BackgroundColor3 = Color3.fromRGB(40, 20, 40), Visible = false }, { corner(10), stroke(Color3.fromRGB(20, 5, 20), 3) })
local bossFill = new("Frame", { Parent = bossFrame, Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(190, 80, 210) }, { corner(10) })
local bossLabel = label(bossFrame, "Rei Lamaçal", UDim2.new(1, -10, 1, -6), UDim2.fromScale(0.5, 0.5), Color3.new(1, 1, 1), FONT2, "Texto")
bossLabel.ZIndex = 3

local bannerLbl = label(gui, "", UDim2.fromOffset(900, 80), UDim2.fromScale(0.5, 0.42), Color3.fromRGB(255, 240, 140), FONT, "Aviso")
bannerLbl.ZIndex = 20
local bannerStroke = new("UIStroke", { Parent = bannerLbl, Color = Color3.fromRGB(50, 30, 10), Thickness = 4 })
bannerLbl.Visible = false
local bannerToken = 0
UI.banner = function(text, dur, color)
	bannerToken += 1
	local my = bannerToken
	bannerLbl.Text = text
	bannerLbl.TextColor3 = color or Color3.fromRGB(255, 240, 140)
	bannerLbl.Visible = true
	bannerLbl.TextTransparency = 0
	bannerStroke.Transparency = 0
	task.delay(dur or 2.5, function()
		if my == bannerToken then
			bannerLbl.Visible = false
		end
	end)
end

local toastLbl = label(gui, "", UDim2.fromOffset(500, 34), UDim2.new(0.5, 0, 1, -70), Color3.fromRGB(255, 255, 255), FONT2, "Dica")
new("UIStroke", { Parent = toastLbl, Color = Color3.fromRGB(80, 20, 20), Thickness = 2 })
toastLbl.Visible = false
local toastToken = 0
local function toast(text)
	toastToken += 1
	local my = toastToken
	toastLbl.Text = text
	toastLbl.Visible = true
	task.delay(1.6, function()
		if my == toastToken then
			toastLbl.Visible = false
		end
	end)
end

-- ===== Pausa e resultado =====
local overlay = new("Frame", { Name = "Sobreposicao", Parent = gui, Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.45, Visible = false, ZIndex = 30 })
local pausePanel = panel(overlay, "Pausa", UDim2.fromOffset(440, 420))
local resultPanel = panel(overlay, "Resultado", UDim2.fromOffset(560, 400))
label(pausePanel, "Pausado", UDim2.new(0.8, 0, 0, 60), UDim2.new(0.5, 0, 0, 55), nil, FONT, "Titulo")
local resultTitle = label(resultPanel, "", UDim2.new(0.9, 0, 0, 70), UDim2.new(0.5, 0, 0, 60), nil, FONT, "Titulo")
local resultMsg = label(resultPanel, "", UDim2.new(0.85, 0, 0, 60), UDim2.new(0.5, 0, 0, 140), Color3.fromRGB(90, 90, 60), FONT2, "Mensagem")

local function setOverlay(which)
	overlay.Visible = which ~= nil
	pausePanel.Visible = which == "pause"
	resultPanel.Visible = which == "result"
end

local function goMenu()
	clearBoard()
	G.state = "menu"
	hud.Visible = false
	setOverlay(nil)
	menu.Visible = true
	showMenuPage("main")
	bannerLbl.Visible = false
end

local function playLevel(n)
	menu.Visible = false
	setOverlay(nil)
	hud.Visible = true
	startLevel(n)
end

UI.togglePause = function()
	if G.state == "playing" then
		G.state = "paused"
		G.selected = nil
		setOverlay("pause")
	elseif G.state == "paused" then
		G.state = "playing"
		setOverlay(nil)
	end
end

button(pausePanel, "Continuar", UDim2.fromOffset(300, 64), UDim2.new(0.5, 0, 0, 150), nil, function()
	UI.togglePause()
end, "Continuar")
button(pausePanel, "Reiniciar fase", UDim2.fromOffset(300, 64), UDim2.new(0.5, 0, 0, 230), Color3.fromRGB(230, 160, 60), function()
	playLevel(G.level)
end, "Reiniciar")
button(pausePanel, "Menu principal", UDim2.fromOffset(300, 64), UDim2.new(0.5, 0, 0, 310), Color3.fromRGB(200, 90, 70), function()
	goMenu()
end, "Menu")

local resultA = button(resultPanel, "", UDim2.fromOffset(240, 66), UDim2.new(0.28, 0, 0, 300), nil, function()
	if G.state == "won" then
		if G.level < D.MAX_LEVEL then
			playLevel(G.level + 1)
		else
			goMenu()
		end
	else
		playLevel(G.level)
	end
end, "BotaoA")
button(resultPanel, "Menu", UDim2.fromOffset(200, 66), UDim2.new(0.74, 0, 0, 300), Color3.fromRGB(200, 90, 70), function()
	goMenu()
end, "BotaoMenu")

UI.onLevelEnd = function(won)
	setOverlay("result")
	if won then
		resultPanel.BackgroundColor3 = Color3.fromRGB(235, 250, 210)
		if G.level >= D.MAX_LEVEL then
			resultTitle.Text = "Você salvou o jardim!"
			resultMsg.Text = "O Rei Lamaçal foi derrotado. Todas as fases foram vencidas!"
			resultA.Text = "Voltar ao início"
		else
			resultTitle.Text = "Canteiro protegido!"
			resultMsg.Text = ("Fase %d vencida. A fase %d foi destravada!"):format(G.level, G.level + 1)
			resultA.Text = "Próxima fase"
		end
	else
		resultPanel.BackgroundColor3 = Color3.fromRGB(250, 220, 210)
		resultTitle.Text = "As pragas invadiram!"
		resultMsg.Text = "Elas chegaram à estufa. Tente outra estratégia."
		resultA.Text = "Tentar de novo"
	end
end

-- ===== Cartas de plantas =====
local function buildCards()
	for _, c in pairs(cards) do
		c.button:Destroy()
	end
	cards = {}
	for i, id in ipairs(levelDef().plants) do
		local def = D.Plants[id]
		local b = new("TextButton", { Name = id, Parent = cardsFrame, LayoutOrder = i, Size = UDim2.fromOffset(84, 96), BackgroundColor3 = Color3.fromRGB(245, 240, 215), Text = "", AutoButtonColor = true }, { corner(10) })
		local st = stroke(Color3.fromRGB(255, 230, 60), 0)
		st.Parent = b
		new("Frame", { Parent = b, Size = UDim2.fromOffset(40, 40), Position = UDim2.new(0.5, 0, 0, 7), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = def.color }, { corner(id == "casco" and 8 or 20), stroke(def.color:Lerp(Color3.new(0, 0, 0), 0.45), 3) })
		label(b, def.short, UDim2.new(1, -6, 0, 18), UDim2.new(0.5, 0, 0, 59), Color3.fromRGB(50, 60, 30), FONT2, "Nome")
		local costL = label(b, tostring(def.cost), UDim2.new(1, -6, 0, 20), UDim2.new(0.5, 0, 0, 82), Color3.fromRGB(30, 110, 160), FONT, "Custo")
		local shade = new("Frame", { Name = "Recarga", Parent = b, Size = UDim2.fromScale(1, 0), Position = UDim2.fromScale(0, 0), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.45, ZIndex = 5 }, { corner(10) })
		b.MouseButton1Click:Connect(function()
			if G.state ~= "playing" then
				return
			end
			if G.selected == id then
				G.selected = nil
			elseif G.orvalho < def.cost then
				toast("Orvalho insuficiente!")
			elseif (G.cooldowns[id] or 0) > 0 then
				toast("Planta recarregando...")
			else
				G.selected = id
				sfx("click")
			end
		end)
		cards[id] = { button = b, stroke = st, shade = shade, cost = costL, def = def }
	end
end

shovelBtn.MouseButton1Click:Connect(function()
	if G.state ~= "playing" then
		return
	end
	G.selected = (G.selected == "shovel") and nil or "shovel"
	sfx("click")
end)

UI.onLevelStart = function()
	buildCards()
	setOverlay(nil)
	levelLabel.Text = ("Fase %d — %s"):format(G.level, levelDef().name)
end

local function updateHud()
	resLabel.Text = tostring(G.orvalho)
	for id, c in pairs(cards) do
		local cd = G.cooldowns[id] or 0
		local frac = cd > 0 and cd / c.def.cooldown or 0
		c.shade.Size = UDim2.fromScale(1, frac)
		local cant = G.orvalho < c.def.cost
		c.button.BackgroundColor3 = cant and Color3.fromRGB(170, 165, 150) or Color3.fromRGB(245, 240, 215)
		c.cost.TextColor3 = cant and Color3.fromRGB(170, 50, 40) or Color3.fromRGB(30, 110, 160)
		c.stroke.Thickness = (G.selected == id) and 4 or 0
	end
	shovelStroke.Thickness = (G.selected == "shovel") and 4 or 0
	local total = math.max(1, G.totalEnemies)
	progressFill.Size = UDim2.fromScale(math.clamp(G.spawned / total, 0, 1), 1)
	local def = levelDef()
	local waves = #def.waves
	progressLabel.Text = G.waveIndex == 0 and "Preparação" or ((G.waveIndex >= waves) and "Onda final" or ("Onda %d de %d"):format(G.waveIndex, waves))
	local boss = nil
	for _, e in ipairs(G.enemies) do
		if e.def.boss then
			boss = e
		end
	end
	bossFrame.Visible = boss ~= nil
	if boss then
		bossFill.Size = UDim2.fromScale(math.clamp(boss.hp / boss.maxHp, 0, 1), 1)
	end
end

-- ===== Seleção de fases =====
label(levelsPanel, "Escolha a fase", UDim2.new(0.8, 0, 0, 56), UDim2.new(0.5, 0, 0, 46), nil, FONT, "Titulo")
local levelGrid = new("Frame", { Name = "Grade", Parent = levelsPanel, Size = UDim2.new(1, -40, 0, 290), Position = UDim2.new(0.5, 0, 0, 90), AnchorPoint = Vector2.new(0.5, 0), BackgroundTransparency = 1 }, {
	new("UIGridLayout", { CellSize = UDim2.fromOffset(240, 130), CellPadding = UDim2.fromOffset(16, 16), HorizontalAlignment = Enum.HorizontalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder }),
})
local levelButtons = {}
for i, def in ipairs(D.Levels) do
	local b = new("TextButton", { Name = "Fase" .. i, Parent = levelGrid, LayoutOrder = i, BackgroundColor3 = Color3.fromRGB(120, 195, 80), Text = "", AutoButtonColor = true }, { corner(14), stroke(Color3.fromRGB(40, 70, 25), 3) })
	local num = label(b, ("Fase %d"):format(i), UDim2.new(1, -12, 0, 40), UDim2.new(0.5, 0, 0, 30), Color3.new(1, 1, 1), FONT, "Numero")
	local nm = label(b, def.name, UDim2.new(1, -12, 0, 26), UDim2.new(0.5, 0, 0, 70), Color3.fromRGB(30, 60, 20), FONT2, "NomeFase")
	local st = label(b, "", UDim2.new(1, -12, 0, 22), UDim2.new(0.5, 0, 0, 104), Color3.fromRGB(255, 250, 200), FONT2, "Estado")
	b.MouseButton1Click:Connect(function()
		if i <= progress.unlocked then
			sfx("click")
			playLevel(i)
		else
			toast(("Vença a fase %d para destravar"):format(i - 1))
		end
	end)
	levelButtons[i] = { button = b, status = st, num = num, name = nm }
end
UI.refreshLevels = function()
	for i, lb in ipairs(levelButtons) do
		local unlocked = i <= progress.unlocked
		lb.button.BackgroundColor3 = unlocked and Color3.fromRGB(120, 195, 80) or Color3.fromRGB(130, 130, 120)
		if not unlocked then
			lb.status.Text = "Bloqueada"
		elseif i <= progress.cleared then
			lb.status.Text = "Vencida ✓"
		else
			lb.status.Text = "Disponível"
		end
	end
end
button(levelsPanel, "Voltar", UDim2.fromOffset(200, 56), UDim2.new(0.5, 0, 1, -44), Color3.fromRGB(200, 90, 70), function()
	showMenuPage("main")
end, "Voltar")

-- ===== Opções =====
label(optionsPanel, "Opções", UDim2.new(0.8, 0, 0, 56), UDim2.new(0.5, 0, 0, 46), nil, FONT, "Titulo")
local volLabel = label(optionsPanel, "", UDim2.new(0.8, 0, 0, 34), UDim2.new(0.5, 0, 0, 110), nil, FONT2, "VolumeTexto")
local volBar = new("TextButton", { Name = "VolumeBarra", Parent = optionsPanel, Size = UDim2.fromOffset(280, 30), Position = UDim2.new(0.5, 0, 0, 160), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = Color3.fromRGB(90, 80, 60), Text = "", AutoButtonColor = false }, { corner(10) })
local volFill = new("Frame", { Parent = volBar, Size = UDim2.fromScale(0.6, 1), BackgroundColor3 = Color3.fromRGB(110, 200, 255) }, { corner(10) })
local function setVolume(v, save)
	v = math.clamp(math.floor(v * 10 + 0.5) / 10, 0, 1)
	progress.volume = v
	master.Volume = v
	volLabel.Text = ("Volume: %d%%"):format(math.floor(v * 100 + 0.5))
	volFill.Size = UDim2.fromScale(v, 1)
	if save then
		callServer("volume", v)
	end
end
volBar.MouseButton1Down:Connect(function(x)
	local rel = (x - volBar.AbsolutePosition.X) / volBar.AbsoluteSize.X
	setVolume(rel, true)
	sfx("click")
end)
button(optionsPanel, "−", UDim2.fromOffset(56, 56), UDim2.new(0.5, -190, 0, 160), Color3.fromRGB(200, 120, 60), function()
	setVolume(progress.volume - 0.1, true)
end, "VolumeMenos")
button(optionsPanel, "+", UDim2.fromOffset(56, 56), UDim2.new(0.5, 190, 0, 160), Color3.fromRGB(90, 170, 70), function()
	setVolume(progress.volume + 0.1, true)
end, "VolumeMais")
local autoBtn
autoBtn = button(optionsPanel, "", UDim2.fromOffset(380, 56), UDim2.new(0.5, 0, 0, 232), Color3.fromRGB(110, 150, 200), function()
	progress.autoCollect = not progress.autoCollect
	callServer("auto", progress.autoCollect)
	UI.refreshOptions()
end, "ColetaAuto")
local resetArmed = false
local resetBtn
resetBtn = button(optionsPanel, "Apagar progresso", UDim2.fromOffset(300, 48), UDim2.new(0.5, 0, 0, 298), Color3.fromRGB(170, 110, 100), function()
	if not resetArmed then
		resetArmed = true
		resetBtn.Text = "Tem certeza? Clique de novo"
		task.delay(3, function()
			resetArmed = false
			resetBtn.Text = "Apagar progresso"
		end)
	else
		resetArmed = false
		resetBtn.Text = "Progresso apagado"
		progress.unlocked = 1
		progress.cleared = 0
		callServer("reset")
	end
end, "Apagar")
button(optionsPanel, "Voltar", UDim2.fromOffset(200, 52), UDim2.new(0.5, 0, 1, -40), Color3.fromRGB(200, 90, 70), function()
	showMenuPage("main")
end, "Voltar")
UI.refreshOptions = function()
	setVolume(progress.volume, false)
	autoBtn.Text = "Coleta automática: " .. (progress.autoCollect and "Ligada" or "Desligada")
end

-- botões do menu principal
button(mainButtons, "Jogar", UDim2.fromOffset(300, 78), UDim2.new(0.5, 0, 0, 40), Color3.fromRGB(110, 195, 70), function()
	playLevel(math.clamp(math.max(progress.unlocked, 1), 1, D.MAX_LEVEL))
end, "Jogar")
button(mainButtons, "Fases", UDim2.fromOffset(300, 66), UDim2.new(0.5, 0, 0, 135), Color3.fromRGB(80, 160, 200), function()
	showMenuPage("levels")
end, "Fases")
button(mainButtons, "Opções", UDim2.fromOffset(300, 66), UDim2.new(0.5, 0, 0, 220), Color3.fromRGB(200, 150, 70), function()
	showMenuPage("options")
end, "Opcoes")

setVolume(progress.volume, false)
showMenuPage("main")

------------------------------------------------------------------------
-- Entrada (mouse / toque / teclado)
------------------------------------------------------------------------
local function tileFromRay(ray)
	if math.abs(ray.Direction.Y) < 1e-4 then
		return nil
	end
	local t = (0.2 - ray.Origin.Y) / ray.Direction.Y
	if t < 0 then
		return nil
	end
	local hit = ray.Origin + ray.Direction * t
	local c = math.floor(hit.X / TILE + 0.5) + 1
	local r = math.floor(hit.Z / TILE + 0.5) + 1
	if r >= 1 and r <= ROWS and c >= 1 and c <= COLS then
		return r, c
	end
	return nil
end

local function handleWorldClick(x, y)
	if G.state ~= "playing" then
		return
	end
	-- 1) recolher Orvalho perto do clique
	local best, bestD = nil, 48 * uiScale.Scale + 10
	for _, orb in ipairs(G.orbs) do
		local sp, onScreen = camera:WorldToScreenPoint(orb.part.Position)
		if onScreen then
			local d = (Vector2.new(sp.X, sp.Y) - Vector2.new(x, y)).Magnitude
			if d < bestD then
				best, bestD = orb, d
			end
		end
	end
	if best then
		collectOrb(best)
		return
	end
	-- 2) plantar / remover
	local r, c = tileFromRay(camera:ScreenPointToRay(x, y))
	if not r then
		G.selected = nil
		return
	end
	if G.selected == "shovel" then
		local p = G.grid[r][c]
		if p then
			removePlant(p)
			sfx("plant")
			G.selected = nil
		end
	elseif G.selected then
		local ok, why = tryPlace(G.selected, r, c)
		if ok then
			G.selected = nil
		else
			toast(why)
		end
	end
end

UserInputService.InputBegan:Connect(function(input, gpe)
	if input.KeyCode == Enum.KeyCode.Escape or input.KeyCode == Enum.KeyCode.P then
		if G.selected and input.KeyCode == Enum.KeyCode.Escape then
			G.selected = nil
		else
			UI.togglePause()
		end
		return
	end
	if gpe then
		return
	end
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		handleWorldClick(input.Position.X, input.Position.Y)
	elseif input.UserInputType == Enum.UserInputType.MouseButton2 then
		G.selected = nil
	elseif G.state == "playing" and input.KeyCode.Value >= Enum.KeyCode.One.Value and input.KeyCode.Value <= Enum.KeyCode.Six.Value then
		local idx = input.KeyCode.Value - Enum.KeyCode.One.Value + 1
		local id = levelDef().plants[idx]
		if id then
			G.selected = (G.selected == id) and nil or id
		end
	end
end)

------------------------------------------------------------------------
-- Laço principal
------------------------------------------------------------------------
RunService.RenderStepped:Connect(function(rdt)
	local dt = math.min(rdt, 0.1)
	if camera.CameraType ~= Enum.CameraType.Scriptable then
		placeCamera()
	end
	if G.state == "playing" then
		local total = dt * G.timeScale
		while total > 1e-6 and G.state == "playing" do
			local step = math.min(total, 0.05)
			simulate(step)
			total -= step
		end
	end
	render(dt)
	if hud.Visible then
		updateHud()
	end
	-- destaque da casa sob o mouse quando algo está selecionado
	if G.state == "playing" and G.selected then
		local m = UserInputService:GetMouseLocation()
		local r, c = tileFromRay(camera:ViewportPointToRay(m.X, m.Y))
		if r then
			local ok = (G.selected == "shovel") == (G.grid[r][c] ~= nil)
			hoverPart.Color = ok and Color3.fromRGB(255, 255, 255) or Color3.fromRGB(255, 80, 80)
			hoverPart.CFrame = CFrame.new(tilePos(r, c) + Vector3.new(0, 0.06, 0))
		else
			hoverPart.CFrame = CFrame.new(0, -50, 0)
		end
	else
		hoverPart.CFrame = CFrame.new(0, -50, 0)
	end
end)

------------------------------------------------------------------------
-- Ganchos de teste (usados para verificar as fases no Play)
------------------------------------------------------------------------
local debugFn = Instance.new("BindableFunction")
debugFn.Name = "CanteiroDebug"
debugFn.OnInvoke = function(cmd, a, b, c)
	if cmd == "state" then
		local kinds = {}
		for _, e in ipairs(G.enemies) do
			kinds[e.kind] = (kinds[e.kind] or 0) + 1
		end
		return {
			state = G.state,
			level = G.level,
			orvalho = G.orvalho,
			time = math.floor(G.time * 10) / 10,
			wave = G.waveIndex,
			waves = #levelDef().waves,
			enemies = #G.enemies,
			kinds = kinds,
			plants = #G.plants,
			orbs = #G.orbs,
			spawned = G.spawned,
			total = G.totalEnemies,
			killed = G.killed,
			unlocked = progress.unlocked,
			cleared = progress.cleared,
			selected = G.selected,
			banner = G.lastBanner,
			volume = master.Volume,
		}
	elseif cmd == "start" then
		playLevel(a)
		return true
	elseif cmd == "place" then
		return tryPlace(a, b, c, false)
	elseif cmd == "collect" then
		local n = 0
		for _, orb in ipairs(table.clone(G.orbs)) do
			if orb.t >= orb.fall then
				collectOrb(orb)
				n += 1
			end
		end
		return n
	elseif cmd == "speed" then
		G.timeScale = a
		return true
	elseif cmd == "menu" then
		goMenu()
		return true
	elseif cmd == "grid" then
		local out = {}
		for r = 1, ROWS do
			local line = {}
			for col = 1, COLS do
				local p = G.grid[r][col]
				line[col] = p and p.id:sub(1, 3) or "."
			end
			out[r] = table.concat(line, " ")
		end
		return out
	elseif cmd == "orbscreen" then
		local out = {}
		for _, orb in ipairs(G.orbs) do
			local sp = camera:WorldToViewportPoint(orb.part.Position)
			table.insert(out, { sp.X, sp.Y, orb.t >= orb.fall })
		end
		return out
	elseif cmd == "tilescreen" then
		local sp = camera:WorldToViewportPoint(tilePos(a, b))
		return { sp.X, sp.Y }
	elseif cmd == "gui" then
		local inst = gui
		for name in string.gmatch(a, "[^%.]+") do
			inst = inst and inst:FindFirstChild(name, true)
		end
		if not inst then
			return nil
		end
		local inset = game:GetService("GuiService"):GetGuiInset()
		local ap, as = inst.AbsolutePosition, inst.AbsoluteSize
		return { ap.X + as.X / 2, ap.Y + as.Y / 2, inst.Visible, inset.Y }
	end
end
debugFn.Parent = ReplicatedStorage
