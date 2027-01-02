-- Estado da partida: largada, laço da corrida, pausa, chegada e resultados.
-- shortcut: uma corrida por servidor; trocar "race" por uma lista quando houver multijogador.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ServerStorage = game:GetService("ServerStorage")
local RS = game:GetService("ReplicatedStorage")
local Config, Modules = RS.Shared.Config, RS.Shared.Modules
local GameConfig = require(Config.GameConfig)
local Cars = require(Config.CarConfig)
local Tracks = require(Config.TrackConfig)
local CarPhysics = require(Modules.CarPhysics)
local TrackMath = require(Modules.TrackMath)
local BotService = require(script.Parent.BotService)
local CheckpointService = require(script.Parent.CheckpointService)
local PowerupService = require(script.Parent.PowerupService)
local TrackBuilder = require(script.Parent.TrackBuilder)
local VehicleService = require(script.Parent.VehicleService)

local R = {}
local State = RS.Remotes.State
local store
local race -- corrida atual ou nil

local BOT_NAMES = { "Lia", "Bruno", "Kenji" }
local BOT_COLORS = { Color3.fromRGB(60, 190, 120), Color3.fromRGB(160, 90, 220), Color3.fromRGB(240, 240, 245) }

local function find(list, id)
	for _, item in list do
		if item.id == id then
			return item
		end
	end
	return nil
end

local function cleanup()
	if not race then
		return
	end
	local old = race
	race = nil
	old.dead = true
	for _, e in old.entries do
		e.model:Destroy()
	end
	old.pickups:Destroy()
	old.trackModel.Parent = store
end

local function sendResults(r)
	local rows = {}
	for _, e in CheckpointService.rank(r.entries, r.path) do
		local best
		for _, t in e.st.laps do
			best = math.min(best or t, t)
		end
		table.insert(rows, { pos = e.pos, name = e.name, car = e.cfg.nome, time = e.time, best = best, you = e.player ~= nil, lap = e.st.lap })
	end
	State:FireClient(r.player, "results", rows)
end

local function finish(r, e)
	r.finishedCount += 1
	e.place, e.time = r.finishedCount, r.clock
	PowerupService.clear(e)
	if e.player then
		r.playerDone = true
		State:FireClient(r.player, "finish", e.place, #r.entries)
		-- depois da chegada a IA leva o carro para ele não parar no meio da pista
		e.auto = true
		VehicleService.updateOwner(e)
	end
	if r.playerDone then
		sendResults(r)
	end
end

local function countdown(r)
	task.wait(GameConfig.LoadTime)
	for n = 3, 1, -1 do
		if r.dead then
			return
		end
		State:FireClient(r.player, "count", n)
		task.wait(1)
		while r.paused do
			task.wait(0.1)
		end
	end
	if r.dead then
		return
	end
	r.phase = "race"
	for _, e in r.entries do
		VehicleService.freeze(e, false)
	end
	State:FireClient(r.player, "count", 0)
end

local function start(player, trackId, carId, diffId)
	local track, car, diff = find(Tracks, trackId), find(Cars, carId), find(GameConfig.Difficulty, diffId)
	if not (track and car and diff) then
		return
	end
	cleanup()
	local model = store:FindFirstChild(track.id)
	model.Parent = workspace.Tracks
	local path = TrackMath.get(track)
	local r = {
		player = player, track = track, trackModel = model, path = path, ids = { trackId, carId, diffId },
		phase = "count", clock = 0, entries = {}, finishedCount = 0, rng = Random.new(), accum = 0, hud = 0,
	}
	race = r
	r.params = CarPhysics.newParams(model.Road)
	r.respawn = function(e)
		PowerupService.clear(e)
		VehicleService.respawn(e, path)
	end
	r.usePowerup = function(e)
		return PowerupService.use(e, r.clock)
	end

	local carIndex = table.find(Cars, car)
	local total = GameConfig.Bots + 1
	for id = 1, total do
		local isPlayer = id == total -- o jogador larga em último
		local e = {
			id = id, isBot = not isPlayer, player = isPlayer and player or nil,
			name = isPlayer and player.DisplayName or BOT_NAMES[(id - 1) % #BOT_NAMES + 1],
			cfg = isPlayer and car or Cars[(carIndex + id - 1) % #Cars + 1],
			color = not isPlayer and BOT_COLORS[(id - 1) % #BOT_COLORS + 1] or nil,
			coins = 0, readyAt = 0, offTime = 0, auto = not isPlayer or GameConfig.TestAutopilot,
		}
		local s = path.L - 18 - (id - 1) * 13
		e.lat = id % 2 == 0 and 9 or -9
		e.st = CheckpointService.new(s)
		VehicleService.spawn(e, (TrackMath.at(path, s, e.lat, GameConfig.RideHeight)))
		e.model:SetAttribute("Auto", e.auto)
		BotService.setup(e, r, diff)
		table.insert(r.entries, e)
		if isPlayer then
			r.me = e
		end
	end
	PowerupService.setup(r)
	State:FireClient(player, "start", trackId, r.me.model)
	task.spawn(countdown, r)
end

local function logic(r, dt)
	for _, e in r.entries do
		local pos = e.body.Position
		local s, lat, i = TrackMath.locate(r.path, pos, e.hint)
		e.hint, e.lat = i, lat
		local half = r.path.w[i] / 2
		local event = CheckpointService.update(e.st, r.path, s, lat, half, dt, r.clock, GameConfig.Laps)
		if event == "finish" then
			finish(r, e)
		elseif event and e.player then
			State:FireClient(r.player, event, e.st.lap, GameConfig.Laps)
		end

		-- fora da pista, caído ou de cabeça para baixo
		local out = math.abs(lat) > half + 4 or pos.Y < r.path.pts[i].Y - 8 or e.body.CFrame.UpVector.Y < 0.3
		e.offTime = out and e.offTime + dt or 0
		if e.offTime > 1.2 then
			r.respawn(e)
			if e.player then
				State:FireClient(r.player, "notice", "De volta à pista!")
			end
		end
		if e.auto then
			BotService.think(e, r, dt)
		end
	end
	PowerupService.tick(r, function(e, what)
		if e.player then
			State:FireClient(r.player, what, e.item)
		end
	end)
	CheckpointService.rank(r.entries, r.path)
end

local function sendHud(r)
	local e, now = r.me, r.clock
	local vel = e.body.AssemblyLinearVelocity
	State:FireClient(r.player, "hud", {
		pos = e.pos, total = #r.entries, lap = e.st.lap, laps = GameConfig.Laps,
		time = now, lapTime = now - e.st.lapStart,
		item = e.item, effect = e.effect, left = e.effect and e.effectEnds - now, wait = math.max(0, e.readyAt - now),
		coins = e.coins, wrong = vel:Dot(r.path.dir[e.hint or 1]) < -8,
	})
end

local function step(dt)
	local r = race
	if not r or r.phase ~= "race" or r.paused then
		return
	end
	r.clock += dt
	r.accum += dt
	if r.accum >= GameConfig.LogicRate then
		logic(r, r.accum)
		r.accum = 0
	end
	for _, e in r.entries do
		if e.auto then
			CarPhysics.step(e.model, e.cfg, r.params, e.brain.throttle, e.brain.steer, dt)
		end
	end
	r.hud += dt
	if r.hud >= GameConfig.HudRate and not r.playerDone then
		r.hud = 0
		sendHud(r)
	end
end

local function setPaused(r, paused)
	if r.paused == paused or r.phase ~= "race" then
		return
	end
	r.paused = paused
	for _, e in r.entries do
		VehicleService.freeze(e, paused)
	end
	State:FireClient(r.player, "paused", paused)
end

local commands = {
	start = start,
	restart = function(player)
		if race then
			start(player, table.unpack(race.ids))
		end
	end,
	menu = function()
		cleanup()
	end,
	use = function()
		if race and race.phase == "race" and not race.paused and not race.me.place and race.usePowerup(race.me) then
			State:FireClient(race.player, "used", race.me.effect)
		end
	end,
	reset = function()
		-- espera 3 s entre pedidos para não virar atalho
		if race and race.phase == "race" and not race.paused and not race.me.place and os.clock() - (race.me.respawnedAt or 0) > 3 then
			race.respawn(race.me)
		end
	end,
	pause = function(_, on)
		if race then
			setPaused(race, on == true)
		end
	end,
}

function R.init()
	store = Instance.new("Folder")
	store.Name = "TrackStore"
	store.Parent = ServerStorage
	for _, track in Tracks do
		if not workspace.Tracks:FindFirstChild(track.id) then
			TrackBuilder.build(track, workspace.Tracks)
		end
	end
	for _, model in workspace.Tracks:GetChildren() do
		model.Parent = store -- só a pista em uso fica no Workspace
	end

	local last = {}
	RS.Remotes.Command.OnServerEvent:Connect(function(player, name, a, b, c)
		local handler = type(name) == "string" and commands[name]
		if not handler or os.clock() - (last[player] or 0) < 0.1 then
			return
		end
		last[player] = os.clock()
		if race and race.player ~= player then
			State:FireClient(player, "notice", "Já existe uma corrida em andamento.")
			return
		end
		handler(player, a, b, c)
	end)
	Players.PlayerRemoving:Connect(function(player)
		last[player] = nil
		if race and race.player == player then
			cleanup()
		end
	end)
	RunService.Heartbeat:Connect(step)
end

-- usado pelos testes
function R.current()
	return race
end

return R
