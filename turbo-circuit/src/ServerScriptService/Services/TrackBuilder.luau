-- Gera o blockout das pistas a partir do TrackConfig. Roda na EDIÇÃO (não durante o jogo):
--   require(game.ServerScriptService.Services.TrackBuilder).buildAll()
-- Checkpoints, IA e itens usam o TrackConfig, então dá para trocar a arte sem mexer na lógica.
local Shared = game:GetService("ReplicatedStorage").Shared
local Tracks = require(Shared.Config.TrackConfig)
local GameConfig = require(Shared.Config.GameConfig)
local TrackMath = require(Shared.Modules.TrackMath)

local B = {}
local V, C, rgb, A = Vector3.new, CFrame.new, Color3.fromRGB, CFrame.Angles
local Mat = Enum.Material

-- opts: solid (colide), query (raios enxergam), shape, mat, t (transparência), class
local function box(parent, name, size, cf, color, opts)
	opts = opts or {}
	local p = Instance.new(opts.class or "Part")
	p.Name, p.Size, p.CFrame, p.Color = name, size, cf, color
	p.Anchored, p.CanCollide, p.CanTouch = true, opts.solid == true, false
	p.CanQuery = opts.query == true
	p.CastShadow = false
	p.Material = opts.mat or Mat.SmoothPlastic
	p.Transparency = opts.t or 0
	p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
	if opts.shape then
		p.Shape = opts.shape
	end
	p.Parent = parent
	return p
end

local function folder(parent, name)
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent
	return f
end

local function inRange(range, i, n)
	local f = (i - 1) / n
	return range and f >= range[1] and f <= range[2]
end

local function buildRoad(track, path, model)
	local road, walls, decor = folder(model, "Road"), folder(model, "Walls"), folder(model, "Structure")
	for i = 1, path.n do
		local j = i % path.n + 1
		local a, b, w = path.pts[i], path.pts[j], path.w[i]
		local step = (b - a).Magnitude
		local angle = math.abs(path.curv[i]) * step
		local onBridge = inRange(track.bridge, i, path.n)
		local mid = CFrame.lookAt((a + b) / 2, b)
		box(road, "R" .. i, V(w, 2, step + w * angle * 0.6 + 0.4), mid * C(0, -1, 0), onBridge and rgb(150, 105, 65) or track.road, { solid = true, query = true })

		for _, side in { -1, 1 } do
			local p = a + path.right[i] * side * (w / 2 + 0.5)
			local q = b + path.right[j] * side * (path.w[j] / 2 + 0.5)
			box(walls, "M" .. i, V(1.4, 4.5, (q - p).Magnitude + 0.6), CFrame.lookAt((p + q) / 2, q) * C(0, 1.25, 0), track.walls[i // 2 % 2 + 1], { solid = true })
		end

		-- sustentação dos trechos altos: pilares em pontes, aterro no resto
		local h = mid.Y - track.origin.Y - 1.6
		if h > 1 then
			local flat = CFrame.lookAt(V(mid.X, track.origin.Y + h / 2, mid.Z), V(b.X, track.origin.Y + h / 2, b.Z))
			if track.id == "CoastlineCity" or onBridge then
				if i % 4 == 0 then
					box(decor, "Pilar", V(w * 0.7, h, 5), flat, onBridge and rgb(105, 70, 45) or rgb(200, 200, 205))
				end
			else
				box(decor, "Aterro", V(w + 8, h, step + w * angle * 0.6 + 2), flat, track.ground)
			end
		end
	end

	for _, d in track.slow do
		local cf = TrackMath.at(path, d[1] * path.L, d[2], 0.06)
		box(road, "Lento", V(15, 0.2, 26), cf, track.slowColor, { query = true, mat = Mat.Sand }):SetAttribute("Slow", true)
	end

	-- linha de largada em xadrez e pórtico
	local start = TrackMath.at(path, 0, 0, 0.05)
	local w = path.w[1]
	for c = 0, 9 do
		for r = 0, 1 do
			box(decor, "Xadrez", V(w / 10, 0.15, 3), start * C(-w / 2 + (c + 0.5) * w / 10, 0, r * 3), (c + r) % 2 == 0 and rgb(245, 245, 245) or rgb(20, 20, 20))
		end
	end
	for _, side in { -1, 1 } do
		box(decor, "Portico", V(2.5, 20, 2.5), start * C(side * (w / 2 + 3), 9, 0), rgb(40, 42, 50))
	end
	local beam = box(decor, "Placa", V(w + 9, 5, 2), start * C(0, 18, 0), track.color)
	local gui = Instance.new("SurfaceGui")
	gui.Face, gui.CanvasSize = Enum.NormalId.Back, Vector2.new(1000, 90)
	gui.Parent = beam
	local label = Instance.new("TextLabel")
	label.Size, label.BackgroundTransparency = UDim2.fromScale(1, 1), 1
	label.Text, label.Font, label.TextScaled = "LARGADA  •  CHEGADA", Enum.Font.GothamBold, true
	label.TextColor3 = Color3.new(1, 1, 1)
	label.Parent = gui

	for k = 1, GameConfig.Checkpoints - 1 do
		local cf, i = TrackMath.at(path, path.cps[k])
		for _, side in { -1, 1 } do
			box(decor, "CP" .. k, V(1, 9, 1), cf * C(side * (path.w[i] / 2 + 2), 4, 0), rgb(255, 210, 60), { mat = Mat.Neon })
		end
	end
end

local SHIRTS = { rgb(235, 70, 70), rgb(70, 140, 240), rgb(250, 200, 50), rgb(90, 200, 110), rgb(240, 240, 240), rgb(200, 90, 220) }
local SKINS = { rgb(245, 205, 170), rgb(200, 150, 110), rgb(140, 95, 65), rgb(95, 65, 45) }

local function buildStands(track, path, model, rng, blocked)
	local crowd = folder(model, "Crowd")
	local structure = folder(model, "Stands")
	for _, st in track.stands do
		local base, i = TrackMath.at(path, st[1] * path.L)
		local away = path.right[i] * st[2]
		local pos = base.Position + away * (path.w[i] / 2 + 10)
		pos = V(pos.X, track.origin.Y, pos.Z)
		-- -Z aponta para a pista; as fileiras sobem para +Z
		local cf = CFrame.lookAt(pos, pos - V(away.X, 0, away.Z))
		table.insert(blocked, { pos + away * 8, 30 })
		for row = 0, 2 do
			local h = 2.5 + row * 2.5
			box(structure, "Degrau", V(44, h, 5), cf * C(0, h / 2, row * 5), rgb(175, 180, 190))
			for c = 1, 9 do
				local spot = cf * C(-22 + c * 4.4 + rng:NextNumber(-0.6, 0.6), h, row * 5)
				local id = tostring(row * 9 + c)
				box(crowd, id, V(1.6, 2.6, 1.1), spot * C(0, 1.3, 0), SHIRTS[rng:NextInteger(1, #SHIRTS)])
				box(crowd, id, V(1.2, 1.2, 1.2), spot * C(0, 3.2, 0), SKINS[rng:NextInteger(1, #SKINS)], { shape = Enum.PartType.Ball })
			end
		end
		box(structure, "Cobertura", V(46, 0.6, 18), cf * C(0, 15, 6) * A(0.12, 0, 0), track.color)
		for _, x in { -22, 22 } do
			box(structure, "Coluna", V(0.8, 15, 0.8), cf * C(x, 7.5, 13), rgb(70, 72, 80))
		end
	end
end

local theme = {}

function theme.CoastlineCity(o, decor, scatter)
	box(decor, "Mar", V(2048, 2, 1500), o * C(0, -1.6, -150), rgb(35, 150, 205), { solid = true })
	box(decor, "Cidade", V(1500, 4, 760), o * C(0, -2, 190), rgb(185, 205, 170), { solid = true })
	box(decor, "Praia", V(1500, 3.9, 60), o * C(0, -2.3, -215), rgb(240, 222, 170), { solid = true })
	local pastel = { rgb(250, 225, 200), rgb(200, 225, 245), rgb(250, 205, 205), rgb(225, 240, 215), rgb(245, 245, 240) }
	scatter(34, 20, 14, 130, function(cf, rng)
		if (cf.Position - o.Position).Z < -130 then
			return false
		end
		local h = rng:NextInteger(3, 11) * 9
		local w = rng:NextInteger(20, 30)
		box(decor, "Predio", V(w, h, w), cf * C(0, h / 2, 0), pastel[rng:NextInteger(1, #pastel)], { query = true })
		box(decor, "Janelas", V(w + 0.3, h * 0.75, w * 0.7), cf * C(0, h / 2, 0), rgb(110, 160, 195))
		return true
	end)
	scatter(46, 4, 4, 22, function(cf, rng)
		if (cf.Position - o.Position).Z < -235 then
			return false
		end
		local h = rng:NextNumber(13, 19)
		box(decor, "Tronco", V(1.3, h, 1.3), cf * C(0, h / 2, 0), rgb(150, 110, 70))
		for k = 0, 1 do
			box(decor, "Folha", V(13, 0.5, 2.6), cf * C(0, h, 0) * A(0, k * 1.57 + 0.4, 0.12), rgb(60, 165, 80))
		end
		return true
	end)
	scatter(14, 14, 10, 90, function(cf, rng)
		if (cf.Position - o.Position).Z > -270 then
			return false
		end
		box(decor, "Casco", V(8, 3, 20), cf * C(0, 0.5, 0), rgb(250, 250, 250))
		box(decor, "Cabine", V(5, 3, 8), cf * C(0, 3.5, 2), rgb(60, 130, 200))
		box(decor, "Mastro", V(0.5, 18, 0.5), cf * C(0, 10, -3), rgb(230, 230, 230))
		return true
	end)
end

function theme.RedMesaDesert(o, decor, scatter, track, path, free)
	box(decor, "Chao", V(1900, 4, 1400), o * C(80, -2, 30), rgb(222, 160, 100), { solid = true })
	local rocks = { rgb(190, 90, 50), rgb(205, 110, 65), rgb(170, 75, 45) }
	for i = 1, path.n, 2 do
		if inRange(track.canyon, i, path.n) and not inRange(track.tunnel, i, path.n) then
			for side = -1, 1, 2 do
				local pos = path.pts[i] + path.right[i] * side * (path.w[i] / 2 + 13)
				if free(pos, 8) then
					local h = pos.Y - o.Y + 16 + (i * 7 % 5) * 5
					local cf = CFrame.lookAt(V(pos.X, o.Y + h / 2, pos.Z), V(pos.X, o.Y + h / 2, pos.Z) + V(path.dir[i].X, 0, path.dir[i].Z))
					box(decor, "Canion", V(14, h, 38), cf, rocks[i // 2 % 3 + 1], { query = true })
				end
			end
		end
	end
	for i = 1, path.n do
		if inRange(track.tunnel, i, path.n) then
			local cf, w = CFrame.lookAt(path.pts[i], path.pts[i % path.n + 1]), path.w[i]
			box(decor, "Teto", V(w + 30, 5, 23), cf * C(0, 24, -9), rocks[1], { query = true })
			for _, side in { -1, 1 } do
				box(decor, "Tunel", V(12, 26, 23), cf * C(side * (w / 2 + 9), 10, -9), rocks[3], { query = true })
				box(decor, "LuzTunel", V(0.4, 0.8, 12), cf * C(side * (w / 2 + 2.6), 9, -9), rgb(255, 200, 110), { mat = Mat.Neon })
			end
		end
	end
	scatter(52, 30, 25, 190, function(cf, rng)
		local h, w = rng:NextInteger(25, 85), rng:NextInteger(26, 42)
		box(decor, "Mesa", V(w, h, w * 0.9), cf * C(0, h / 2, 0), rocks[rng:NextInteger(1, 3)], { query = true })
		box(decor, "Topo", V(w * 0.7, h * 0.25, w * 0.6), cf * C(0, h * 1.12, 0) * A(0, 0.5, 0), rocks[rng:NextInteger(1, 3)])
		return true
	end)
	scatter(46, 4, 4, 60, function(cf, rng)
		local h = rng:NextNumber(7, 12)
		box(decor, "Cacto", V(1.8, h, 1.8), cf * C(0, h / 2, 0), rgb(70, 130, 70))
		box(decor, "Braco", V(5.5, 1.3, 1.3), cf * C(0, h * 0.5, 0), rgb(70, 130, 70))
		return true
	end)
	scatter(5, 10, 8, 20, function(cf)
		box(decor, "Posto", V(14, 8, 10), cf * C(0, 4, 0), rgb(150, 105, 65), { mat = Mat.WoodPlanks })
		box(decor, "Telhado", V(18, 1, 14), cf * C(0, 8.5, 0), rgb(200, 60, 40), { mat = Mat.Metal })
		return true
	end)
end

function theme.VerdantHighlands(o, decor, scatter)
	box(decor, "Chao", V(1900, 4, 1400), o * C(-30, -2, 30), rgb(95, 155, 75), { solid = true })
	box(decor, "Lago", V(560, 0.6, 330), o * C(-70, 0.1, -235), rgb(50, 140, 190))
	box(decor, "Penhasco", V(190, 95, 60), o * C(20, 47, -445), rgb(110, 115, 105), { query = true })
	box(decor, "Cachoeira", V(42, 93, 3), o * C(20, 46, -414), rgb(190, 230, 250))
	box(decor, "Espuma", V(60, 3, 16), o * C(20, 1, -405), rgb(240, 250, 255), { t = 0.2 })
	for k = 0, 11 do
		local a = k / 12 * math.pi * 2
		local r = 130 + k * 37 % 90
		box(decor, "Montanha", V(r * 2, r * 2, r * 2), o * C(math.cos(a) * 930, -r * 0.3, math.sin(a) * 800), k % 2 == 0 and rgb(80, 130, 85) or rgb(105, 135, 120), { shape = Enum.PartType.Ball })
	end
	local greens = { rgb(60, 135, 60), rgb(80, 160, 70), rgb(45, 115, 65) }
	scatter(190, 7, 5, 85, function(cf, rng)
		local p = cf.Position - o.Position
		if p.X > -355 and p.X < 215 and p.Z > -405 and p.Z < -65 then
			return false -- lago
		end
		local h, d = rng:NextNumber(6, 11), rng:NextNumber(10, 16)
		box(decor, "Tronco", V(1.8, h, 1.8), cf * C(0, h / 2, 0), rgb(110, 75, 50))
		box(decor, "Copa", V(d, d, d), cf * C(0, h + d * 0.35, 0), greens[rng:NextInteger(1, 3)], { shape = Enum.PartType.Ball })
		return true
	end)
end

function B.build(track, parent)
	local path = TrackMath.get(track)
	local rng = Random.new(11)
	local model = Instance.new("Model")
	model.Name = track.id
	track.ground = track.id == "RedMesaDesert" and rgb(200, 135, 85) or rgb(90, 140, 75)
	buildRoad(track, path, model)

	local blocked = {}
	buildStands(track, path, model, rng, blocked)

	local function free(pos, r)
		for i, p in path.pts do
			local d = pos - p
			if d.X * d.X + d.Z * d.Z < (path.w[i] / 2 + r + 4) ^ 2 then
				return false
			end
		end
		for _, b in blocked do
			if (V(pos.X, 0, pos.Z) - V(b[1].X, 0, b[1].Z)).Magnitude < b[2] + r then
				return false
			end
		end
		return true
	end
	-- espalha objetos ao lado da pista sem encostar nela nem uns nos outros
	local function scatter(count, r, near, far, make)
		local placed, tries = 0, 0
		while placed < count and tries < count * 12 do
			tries += 1
			local i = rng:NextInteger(1, path.n)
			local side = rng:NextInteger(0, 1) * 2 - 1
			local pos = path.pts[i] + path.right[i] * side * (path.w[i] / 2 + r + rng:NextNumber(near, far))
			pos = V(pos.X, track.origin.Y, pos.Z)
			if free(pos, r) and make(C(pos) * A(0, rng:NextNumber(0, 6.28), 0), rng) then
				placed += 1
				table.insert(blocked, { pos, r })
			end
		end
	end
	theme[track.id](C(track.origin), folder(model, "Decor"), scatter, track, path, free)
	model.Parent = parent
	return model
end

function B.buildAll()
	local parent = workspace.Tracks
	parent:ClearAllChildren()
	local report = {}
	for _, track in Tracks do
		report[track.id] = #B.build(track, parent):GetDescendants()
	end
	return report
end

return B
