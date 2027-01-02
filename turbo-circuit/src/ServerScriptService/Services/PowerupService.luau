-- Caixas de item, fichas e efeitos. Coleta e duração são decididas aqui, no servidor.
local TweenService = game:GetService("TweenService")
local Shared = game:GetService("ReplicatedStorage").Shared
local GameConfig = require(Shared.Config.GameConfig)
local Powerups = require(Shared.Config.PowerupConfig)
local TrackMath = require(Shared.Modules.TrackMath)
local VehicleService = require(script.Parent.VehicleService)

local P = {}
local BOX_ROWS = { 0.11, 0.36, 0.62, 0.87 }
local COIN_ROWS = { 0.05, 0.2, 0.29, 0.43, 0.54, 0.69, 0.79, 0.95 }
local GONE = math.huge

function P.setup(race)
	local folder = Instance.new("Folder")
	folder.Name = "Pickups"
	folder.Parent = race.trackModel
	race.pickups, race.boxes, race.coins = folder, {}, {}

	local function add(list, name, s, lat, up, size, color, shape)
		local p = Instance.new("Part")
		p.Name, p.Size, p.Color, p.Material = name, size, color, Enum.Material.Neon
		p.Shape = shape
		p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, false
		local cf = TrackMath.at(race.path, s, lat, up)
		p.CFrame = shape == Enum.PartType.Cylinder and cf * CFrame.Angles(0, math.pi / 2, 0) or cf * CFrame.Angles(0.6, 0.6, 0)
		p.Parent = folder
		table.insert(list, { part = p, home = p.CFrame, s = s, lat = lat, back = 0 })
	end
	for _, f in BOX_ROWS do
		for _, lat in { -12, 0, 12 } do
			add(race.boxes, "Caixa", f * race.path.L, lat, 2.6, Vector3.new(3.6, 3.6, 3.6), Color3.fromRGB(90, 235, 190), Enum.PartType.Block)
		end
	end
	for i, f in COIN_ROWS do
		for k = 0, 4 do
			add(race.coins, "Ficha", f * race.path.L + k * 13, (i % 3 - 1) * 9, 2, Vector3.new(0.4, 2.8, 2.8), Color3.fromRGB(255, 215, 50), Enum.PartType.Cylinder)
		end
	end
end

local function setEffect(entry, kind, on)
	entry.model:SetAttribute(kind, on or nil)
	entry.model[kind].Transparency = on and (kind == "Nitro" and 0.1 or 0.6) or 1
	if kind == "Shield" then
		VehicleService.setDensity(entry, on and Powerups.Shield.density or entry.cfg.density)
	end
end

function P.randomItem(rng)
	local total = 0
	for _, c in Powerups do
		total += c.weight
	end
	local roll = rng:NextNumber(0, total)
	for kind, c in Powerups do
		roll -= c.weight
		if roll <= 0 then
			return kind
		end
	end
	return "Nitro"
end

-- só ativa com item na mão, sem outro efeito ativo e fora do cooldown
function P.use(entry, now)
	local kind = entry.item
	if not kind or entry.effect or now < entry.readyAt then
		return false
	end
	entry.item = nil
	entry.effect = kind
	entry.effectEnds = now + Powerups[kind].duration
	setEffect(entry, kind, true)
	return true
end

function P.clear(entry)
	if entry.effect then
		setEffect(entry, entry.effect, false)
		entry.effect = nil
	end
end

local function near(part, body, radius)
	return (part.Position - body.Position).Magnitude < radius
end

function P.tick(race, onPickup)
	local now = race.clock
	for _, list in { race.boxes, race.coins } do
		for _, item in list do
			if item.back > 0 and now >= item.back then
				item.back = 0
				item.part.CFrame, item.part.Transparency = item.home, 0
			end
		end
	end
	for _, e in race.entries do
		if e.effect and now >= e.effectEnds then
			local cooldown = Powerups[e.effect].cooldown
			P.clear(e)
			e.readyAt = now + cooldown
		end
		if not e.place then
			if not e.item then
				for _, b in race.boxes do
					if b.back == 0 and near(b.part, e.body, e.effect == "Magnet" and 14 or 7) then
						b.back = now + GameConfig.BoxRespawn
						b.part.Transparency = 1
						e.item = P.randomItem(race.rng)
						e.itemAt = now
						onPickup(e, "item")
						break
					end
				end
			end
			local magnet = e.effect == "Magnet"
			for _, c in race.coins do
				if c.back == 0 and near(c.part, e.body, magnet and Powerups.Magnet.radius or 6.5) then
					c.back = now + GameConfig.CoinRespawn
					e.coins = math.min(e.coins + 1, GameConfig.CoinMax)
					e.model:SetAttribute("Coins", e.coins)
					onPickup(e, "coin")
					if magnet then
						TweenService:Create(c.part, TweenInfo.new(0.25), { Position = e.body.Position, Transparency = 1 }):Play()
					else
						c.part.Transparency = 1
					end
				end
			end
		end
	end
end

return P
