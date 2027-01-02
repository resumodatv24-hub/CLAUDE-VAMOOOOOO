-- Liga interface, controles, câmera e a física do carro do jogador.
local RS = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Lighting = game:GetService("Lighting")
local Shared = RS:WaitForChild("Shared")
local Remotes = RS:WaitForChild("Remotes")
local Controllers = script.Parent:WaitForChild("Controllers")
local Cars = require(Shared.Config.CarConfig)
local Tracks = require(Shared.Config.TrackConfig)
local Powerups = require(Shared.Config.PowerupConfig)
local CarBuilder = require(Shared.Modules.CarBuilder)
local CarPhysics = require(Shared.Modules.CarPhysics)
local Input = require(Controllers.InputController)
local Cam = require(Controllers.CameraController)
local UI = require(Controllers.UIController)

local mine, cfg, params -- carro do jogador, sua configuração e o filtro do asfalto
local paused, racing = false, false
local crowd = {}
local GARAGE = Vector3.new(0, 600, 0)

local function find(list, id)
	for _, item in list do
		if item.id == id then
			return item
		end
	end
	return nil
end

UI.send = function(...)
	Remotes.Command:FireServer(...)
end

-- garagem: só existe neste cliente
local garage = Instance.new("Folder")
garage.Name = "Garagem"
garage.Parent = workspace
local stage = Instance.new("Part")
stage.Shape, stage.Size = Enum.PartType.Cylinder, Vector3.new(1, 19, 19)
stage.CFrame = CFrame.new(GARAGE - Vector3.yAxis * 2.5) * CFrame.Angles(0, 0, math.pi / 2)
stage.Anchored, stage.Color, stage.Material = true, Color3.fromRGB(60, 70, 105), Enum.Material.SmoothPlastic
stage.Parent = garage
Cam.garage = GARAGE
local shown

function UI.onCar(id)
	if shown then
		shown:Destroy()
	end
	shown = CarBuilder.build(find(Cars, id))
	shown.PrimaryPart.Anchored = true
	shown:PivotTo(CFrame.new(GARAGE) * CFrame.Angles(0, 0.6, 0))
	shown.Parent = garage
end

function UI.onLeave()
	mine, racing, paused, Cam.target = nil, false, false, nil
	crowd = {}
end

Input.onUse = function()
	if racing and not paused then
		UI.send("use")
	end
end
Input.onPause = function()
	if racing then
		UI.send("pause", not paused)
	end
end
Input.onReset = function()
	if racing and not paused then
		UI.send("reset")
	end
end

local function loadCrowd(track)
	crowd = {}
	for _, p in track:WaitForChild("Crowd"):GetChildren() do
		table.insert(crowd, { part = p, home = p.CFrame, phase = tonumber(p.Name) * 1.7 })
	end
end

local events = {}

function events.start(trackId, model)
	local track = workspace.Tracks:WaitForChild(trackId)
	mine, paused, racing = model, false, false
	cfg = find(Cars, model:GetAttribute("CarId"))
	params = CarPhysics.newParams(track:WaitForChild("Road"))
	Cam.target = model:WaitForChild("Body")
	Lighting.ClockTime = find(Tracks, trackId).clock
	UI.raceStart(trackId)
	loadCrowd(track)
end
function events.count(n)
	UI.count(n)
	racing = n == 0
end
events.hud = UI.state
events.notice = UI.notice
function events.item(kind)
	UI.notice("Item: " .. Powerups[kind].nome, Powerups[kind].color)
end
function events.used(kind)
	UI.notice(Powerups[kind].nome .. "!", Powerups[kind].color)
end
function events.lap(lap, laps)
	UI.notice(lap == laps and "ÚLTIMA VOLTA!" or "Volta " .. lap, Color3.fromRGB(255, 196, 40))
end
function events.finish()
	racing = false
end
events.results = UI.results
function events.paused(on)
	paused = on
	if on then
		UI.hud(false)
		UI.pauseMenu()
	else
		UI.hud(true)
	end
end

Remotes.State.OnClientEvent:Connect(function(name, ...)
	if events[name] then
		events[name](...)
	end
end)

RunService.Heartbeat:Connect(function(dt)
	if mine and mine.Parent and racing and not paused and not mine:GetAttribute("Auto") then
		local throttle, steer = Input.read(dt)
		CarPhysics.step(mine, cfg, params, throttle, steer, dt)
	end
end)

-- giro das rodas, só visual
local spin = {}
local function wheels(car, dt)
	local body = car.PrimaryPart
	if not body then
		return
	end
	local speed = body.AssemblyLinearVelocity:Dot(body.CFrame.LookVector)
	spin[car] = ((spin[car] or 0) - speed * dt / 1.25) % (2 * math.pi)
	local turn = math.clamp(body.AssemblyAngularVelocity.Y * 0.45, -0.5, 0.5)
	for i = 1, 4 do
		local wheel = car:FindFirstChild("Wheel" .. i)
		if wheel then
			wheel.W.C0 = CFrame.new(wheel.W.C0.Position) * CFrame.Angles(0, i <= 2 and turn or 0, 0) * CFrame.Angles(spin[car], 0, 0)
		end
	end
end
workspace:WaitForChild("Cars").ChildRemoved:Connect(function(car)
	spin[car] = nil
end)

local slow = 0
RunService.RenderStepped:Connect(function(dt)
	if mine and not mine.Parent then
		Cam.target = nil
	end
	Cam.update(dt)
	if shown and not Cam.target then
		shown:PivotTo(shown:GetPivot() * CFrame.Angles(0, dt * 0.5, 0))
	end
	local cars = workspace.Cars:GetChildren()
	for _, car in cars do
		wheels(car, dt)
	end
	if Cam.target then
		UI.frame(Cam.target.AssemblyLinearVelocity.Magnitude)
	end

	slow += dt
	if slow > 0.1 then
		slow = 0
		UI.mapDots(cars, mine)
		-- plateia pula só quando está por perto
		local eye, parts, frames = workspace.CurrentCamera.CFrame.Position, {}, {}
		for _, c in crowd do
			if (c.home.Position - eye).Magnitude < 260 then
				table.insert(parts, c.part)
				table.insert(frames, c.home + Vector3.yAxis * math.max(0, math.sin(os.clock() * 7 + c.phase)) * 1.1)
			end
		end
		if #parts > 0 then
			workspace:BulkMoveTo(parts, frames, Enum.BulkMoveMode.FireCFrameChanged)
		end
	end
end)

UI.onCar(UI.choice.car)
UI.main()
