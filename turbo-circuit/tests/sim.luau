-- Simula corridas completas com os scripts reais do servidor, sem Roblox/Rustudio.
-- Uso (na pasta turbo-circuit): lune run tests/sim 60   (e também 20, o ritmo de um celular fraco)
-- Só a física de contato é falsa: paredes seguram o carro na largura da pista e carros se empurram.
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox")
local Vector3, CFrame, Color3, Enum = roblox.Vector3, roblox.CFrame, roblox.Color3, roblox.Enum

local now, sleepers = 0, {}
local task_ = {}
function task_.wait(t)
	table.insert(sleepers, { at = now + (t or 0), co = coroutine.running() })
	return coroutine.yield()
end
function task_.spawn(f, ...)
	local co = coroutine.create(f)
	assert(coroutine.resume(co, ...))
end
function task_.delay(t, f)
	table.insert(sleepers, { at = now + t, co = coroutine.create(f) })
end
local function runSleepers()
	for i = #sleepers, 1, -1 do
		local s = sleepers[i]
		if s.at <= now then
			table.remove(sleepers, i)
			assert(coroutine.resume(s.co))
		end
	end
end

-- Instance de mentira: propriedades livres, filhos por nome, atributos
local Inst = {}
local function signal()
	local s = { list = {} }
	function s:Connect(f)
		table.insert(s.list, f)
	end
	function s:Fire(...)
		for _, f in s.list do
			f(...)
		end
	end
	return s
end
local meta = {}
local function new(class, name)
	return setmetatable({ _p = { ClassName = class, Name = name or class }, _c = {}, _a = {} }, meta)
end
function meta.__index(self, k)
	if Inst[k] then
		return Inst[k]
	end
	local v = rawget(self, "_p")[k]
	if v ~= nil then
		return v
	end
	for _, c in rawget(self, "_c") do
		if c.Name == k then
			return c
		end
	end
	if k == "Mass" then
		local s = self.Size
		return s.X * s.Y * s.Z * self.CustomPhysicalProperties.density
	elseif k == "Position" then
		return self.CFrame.Position
	elseif k == "AssemblyLinearVelocity" or k == "AssemblyAngularVelocity" then
		return Vector3.zero
	end
	return nil
end
function meta.__newindex(self, k, v)
	if k == "Parent" then
		local old = self._p.Parent
		if old then
			table.remove(old._c, table.find(old._c, self))
		end
		if v then
			table.insert(v._c, self)
		end
	end
	self._p[k] = v
end
function Inst.GetAttribute(self, k)
	return self._a[k]
end
function Inst.SetAttribute(self, k, v)
	self._a[k] = v
end
function Inst.Destroy(self)
	self.Parent = nil
end
function Inst.FindFirstChild(self, name)
	for _, c in self._c do
		if c.Name == name then
			return c
		end
	end
	return nil
end
function Inst.GetChildren(self)
	return table.clone(self._c)
end
function Inst.PivotTo(self, cf)
	self.PrimaryPart.CFrame = cf
end
function Inst.SetNetworkOwner() end

local game_, workspace_ = new("DataModel", "game"), new("Workspace", "Workspace")
local function child(parent, class, name)
	local c = new(class, name)
	c.Parent = parent
	return c
end
workspace_._p.Gravity = 196.2
child(workspace_, "Folder", "Tracks")
child(workspace_, "Folder", "Cars")
for _, s in { "ReplicatedStorage", "ServerStorage", "ServerScriptService", "Players", "RunService", "TweenService" } do
	child(game_, s, s)
end
function Inst.GetService(_, name)
	return game_:FindFirstChild(name)
end
game_.Players.PlayerRemoving = signal()
game_.RunService.Heartbeat = signal()
function Inst.Create()
	return { Play = function() end }
end
local remotes = child(game_.ReplicatedStorage, "Folder", "Remotes")
child(remotes, "RemoteEvent", "Command").OnServerEvent = signal()
local sent = {}
function Inst.FireClient(_, _, name, ...)
	table.insert(sent, { t = now, name = name, args = { ... } })
end
child(remotes, "RemoteEvent", "State")

-- carrega src/ como ModuleScripts
local cache = {}
local env
local function requireInst(inst)
	if cache[inst] == nil then
		local e = table.clone(env)
		e.script = inst
		cache[inst] = luau.load(inst.Source, { debugName = inst.Name, environment = e, injectGlobals = true })()
	end
	return cache[inst]
end
env = {
	game = game_, workspace = workspace_, require = requireInst, task = task_,
	os = { clock = function() return now end },
	Vector3 = Vector3, CFrame = CFrame, Color3 = Color3, Enum = Enum,
	Instance = { new = function(c) return new(c) end },
	PhysicalProperties = { new = function(d) return { density = d } end },
	RaycastParams = { new = function() return {} end },
	TweenInfo = { new = function() return {} end },
	Random = { new = function(seed)
		local r = { }
		function r.NextNumber(_, a, b) return a + math.random() * (b - a) end
		function r.NextInteger(_, a, b) return math.random(a, b) end
		return r
	end },
}
local function load(dir, parent)
	for _, f in fs.readDir(dir) do
		if fs.isDir(dir .. "/" .. f) then
			load(dir .. "/" .. f, parent:FindFirstChild(f) or child(parent, "Folder", f))
		elseif f:match("%.luau$") and not f:match("server") then
			child(parent, "ModuleScript", (f:gsub("%.luau$", ""))).Source = fs.readFile(dir .. "/" .. f)
		end
	end
end
load("src/ReplicatedStorage", game_.ReplicatedStorage)
load("src/ServerScriptService", game_.ServerScriptService)
load("src/ServerStorage", game_.ServerStorage)

local Shared, Services = game_.ReplicatedStorage.Shared, game_.ServerScriptService.Services
local Config = requireInst(Shared.Config.GameConfig)
local Tracks, Cars = requireInst(Shared.Config.TrackConfig), requireInst(Shared.Config.CarConfig)
local TrackMath = requireInst(Shared.Modules.TrackMath)
local Race = requireInst(Services.RaceService)
print(requireInst(game_.ServerStorage.Tests.SelfTest)())

for _, t in Tracks do
	local m = child(workspace_.Tracks, "Model", t.id)
	child(m, "Folder", "Road")
end
local active
function Inst.Raycast(_, origin, dir)
	local path = TrackMath.get(active)
	local s, lat, i = TrackMath.locate(path, origin)
	if math.abs(lat) > path.w[i] / 2 + 1 then
		return nil
	end
	local ground = TrackMath.at(path, s, lat).Position
	local dist = origin.Y - ground.Y
	if dist < 0 or dist > -dir.Y then
		return nil
	end
	local part = new("Part")
	for _, d in active.slow do
		if math.abs(TrackMath.wrap(path, d[1] * path.L - s)) < 13 and math.abs(d[2] - lat) < 7.5 then
			part:SetAttribute("Slow", true)
		end
	end
	return { Distance = dist, Normal = path.right[i]:Cross(path.dir[i]).Unit, Position = ground, Instance = part }
end

local hits = 0
local function physics(r, dt)
	for _, e in r.entries do
		local b = e.body
		if not b.Anchored then
			local v, w = b.AssemblyLinearVelocity, b.AssemblyAngularVelocity
			local cf = b.CFrame
			local pos = cf.Position + v * dt
			local rot = cf.Rotation
			if w.Magnitude > 1e-4 then
				rot = CFrame.fromAxisAngle(w.Unit, w.Magnitude * dt) * rot
			end
			local s, lat, i = TrackMath.locate(r.path, pos)
			local max = r.path.w[i] / 2 - 3
			if math.abs(lat) > max then
				hits += 1
				local right = r.path.right[i]
				pos -= right * (lat - math.sign(lat) * max)
				if v:Dot(right) * lat > 0 then
					v -= right * v:Dot(right)
				end
			end
			b.CFrame, b.AssemblyLinearVelocity = CFrame.new(pos) * rot, v
		end
	end
	for a = 1, #r.entries do
		for c = a + 1, #r.entries do
			local A, B = r.entries[a].body, r.entries[c].body
			local d = B.CFrame.Position - A.CFrame.Position
			if d.Magnitude < 6.5 and d.Magnitude > 0.01 then
				local push = d.Unit * (6.5 - d.Magnitude) / 2
				A.CFrame = CFrame.new(-push) * A.CFrame
				B.CFrame = CFrame.new(push) * B.CFrame
				local rel = (B.AssemblyLinearVelocity - A.AssemblyLinearVelocity):Dot(d.Unit)
				if rel < 0 then
					A.AssemblyLinearVelocity += d.Unit * rel / 2
					B.AssemblyLinearVelocity -= d.Unit * rel / 2
				end
			end
		end
	end
end

Config.TestAutopilot = true
Race.init()
local player = { UserId = 1, DisplayName = "Jogador" }
local fails = 0
for _, fps in { tonumber(require("@lune/process").args[1]) or 60 } do
	for _, track in Tracks do
		for d, diff in Config.Difficulty do
			active, sent, hits = track, {}, 0
			now += 5
			local car = Cars[(d - 1) % #Cars + 1]
			game_.ReplicatedStorage.Remotes.Command.OnServerEvent:Fire(player, "start", track.id, car.id, diff.id)
			local r = Race.current()
			local vmax, order, changes, used, respawns = {}, "", 0, {}, 0
			local respawn = r.respawn
			r.respawn = function(e)
				respawns += 1
				respawn(e)
			end
			while r.finishedCount < #r.entries and r.clock < 400 do
				local dt = 1 / fps
				now += dt
				runSleepers()
				physics(r, dt)
				game_.RunService.Heartbeat:Fire(dt)
				local o = ""
				for _, e in r.entries do
					vmax[e.id] = math.max(vmax[e.id] or 0, e.body.AssemblyLinearVelocity.Magnitude)
					o ..= e.pos or 0
					if e.effect and not e.seen then
						used[e.effect] = (used[e.effect] or 0) + 1
					end
					e.seen = e.effect ~= nil
				end
				if o ~= order then
					order, changes = o, changes + 1
				end
			end
			local times = {}
			for _, e in r.entries do
				table.insert(times, string.format("%s %s%s", e.cfg.id, e.time and string.format("%.1f", e.time) or "NAO TERMINOU", e.player and "*" or ""))
				if not e.time or #e.st.laps ~= Config.Laps then
					fails += 1
				end
			end
			print(string.format("%dfps %-16s %-7s %s | trocas %d | paredes %d | respawn %d | N%d E%d I%d", fps, track.id, diff.id, table.concat(times, "  "), changes, hits, respawns, used.Nitro or 0, used.Shield or 0, used.Magnet or 0))
		end
	end
end
assert(fails == 0, fails .. " carros não completaram a corrida")
print("SIM OK")
