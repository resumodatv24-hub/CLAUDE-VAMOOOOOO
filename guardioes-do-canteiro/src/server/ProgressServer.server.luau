-- Guardiões do Canteiro: salva o progresso de cada jogador (fases destravadas, volume, opções).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")

-- O jogo não usa personagem: a câmera fica fixa sobre o canteiro.
Players.CharacterAutoLoads = false

local MAX_LEVEL = 5
local store = nil
pcall(function()
	store = DataStoreService:GetDataStore("GuardioesDoCanteiro_v1")
end)

local rf = Instance.new("RemoteFunction")
rf.Name = "ProgressRF"
rf.Parent = ReplicatedStorage

local cache = {}
local dirty = {}

local function defaults()
	return { unlocked = 1, cleared = 0, volume = 0.6, autoCollect = false }
end

local function sanitize(raw)
	local d = defaults()
	if type(raw) == "table" then
		if type(raw.unlocked) == "number" then
			d.unlocked = math.clamp(math.floor(raw.unlocked), 1, MAX_LEVEL)
		end
		if type(raw.cleared) == "number" then
			d.cleared = math.clamp(math.floor(raw.cleared), 0, MAX_LEVEL)
		end
		if type(raw.volume) == "number" then
			d.volume = math.clamp(raw.volume, 0, 1)
		end
		if type(raw.autoCollect) == "boolean" then
			d.autoCollect = raw.autoCollect
		end
	end
	return d
end

local function keyFor(player)
	return "jogador_" .. player.UserId
end

local function load(player)
	if cache[player] then
		return cache[player]
	end
	local raw = nil
	if store then
		local ok, res = pcall(function()
			return store:GetAsync(keyFor(player))
		end)
		if ok then
			raw = res
		else
			warn("[Progresso] DataStore indisponível, usando memória da sessão:", res)
		end
	end
	cache[player] = sanitize(raw)
	return cache[player]
end

local function save(player)
	local d = cache[player]
	if not d or not store then
		return
	end
	local ok, err = pcall(function()
		store:SetAsync(keyFor(player), d)
	end)
	if ok then
		dirty[player] = nil
	else
		warn("[Progresso] Não foi possível salvar:", err)
	end
end

rf.OnServerInvoke = function(player, kind, value)
	local d = load(player)
	if kind == "won" then
		local n = tonumber(value)
		if n and n >= 1 and n <= d.unlocked then
			d.cleared = math.max(d.cleared, n)
			d.unlocked = math.max(d.unlocked, math.min(n + 1, MAX_LEVEL))
			task.spawn(save, player)
		end
	elseif kind == "volume" then
		if type(value) == "number" then
			d.volume = math.clamp(value, 0, 1)
			dirty[player] = true
		end
	elseif kind == "auto" then
		if type(value) == "boolean" then
			d.autoCollect = value
			dirty[player] = true
		end
	elseif kind == "reset" then
		d.unlocked = 1
		d.cleared = 0
		task.spawn(save, player)
	end
	return { unlocked = d.unlocked, cleared = d.cleared, volume = d.volume, autoCollect = d.autoCollect }
end

Players.PlayerAdded:Connect(load)
Players.PlayerRemoving:Connect(function(player)
	save(player)
	cache[player] = nil
	dirty[player] = nil
end)

-- Salva opções alteradas de tempos em tempos.
task.spawn(function()
	while true do
		task.wait(30)
		for player in pairs(dirty) do
			save(player)
		end
	end
end)

game:BindToClose(function()
	for _, player in ipairs(Players:GetPlayers()) do
		save(player)
	end
end)
