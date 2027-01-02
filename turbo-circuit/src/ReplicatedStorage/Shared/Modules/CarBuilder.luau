-- Monta o modelo de qualquer carro a partir do CarConfig. Frente = -Z.
-- Só o "Body" (caixa invisível) tem massa e colisão; o resto é visual.
local PowerupConfig = require(script.Parent.Parent.Config.PowerupConfig)
local B = {}
local V, C = Vector3.new, CFrame.new
local DARK = Color3.fromRGB(28, 28, 32)

function B.build(cfg, color)
	color = color or cfg.color
	local model = Instance.new("Model")
	model.Name = cfg.nome

	local function part(name, size, class)
		local p = Instance.new(class or "Part")
		p.Name, p.Size = name, size
		p.Material = Enum.Material.SmoothPlastic
		p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
		p.Parent = model
		return p
	end

	local body = part("Body", V(5.2, 1.6, cfg.length))
	body.Transparency, body.CastShadow = 1, false
	body.CustomPhysicalProperties = PhysicalProperties.new(cfg.density, 0, 0.1, 100, 1)
	model.PrimaryPart = body

	local function deco(name, size, cf, col, mat, class)
		local p = part(name, size, class)
		p.Color, p.Material = col, mat or Enum.Material.SmoothPlastic
		p.CanCollide, p.CanTouch, p.CanQuery, p.Massless, p.CastShadow = false, false, false, true, false
		local w = Instance.new("Weld")
		w.Name = "W"
		w.Part0, w.Part1, w.C0 = body, p, cf
		w.Parent = p
		return p
	end

	local W, L, half = cfg.width, cfg.length, cfg.length / 2
	deco("Base", V(W, 0.9, L), C(0, -0.3, 0), color)
	deco("Deck", V(W, 0.8, L - cfg.nose), C(0, 0.55, cfg.nose / 2), color)
	deco("Nose", V(W, 0.8, cfg.nose), C(0, 0.55, -half + cfg.nose / 2), color, nil, "WedgePart")
	local cy = 0.95 + cfg.cabin.Y / 2
	deco("Cabin", cfg.cabin, C(0, cy, cfg.cabinZ), Color3.fromRGB(45, 65, 85), Enum.Material.Glass)
	deco("Roof", V(cfg.cabin.X, 0.2, cfg.cabin.Z), C(0, 0.95 + cfg.cabin.Y, cfg.cabinZ), color)
	deco("Stripe", V(1, 0.05, L - cfg.nose), C(0, 0.97, cfg.nose / 2), cfg.accent)
	deco("Bumper", V(W + 0.3, 0.4, 0.5), C(0, -0.5, -half), cfg.accent)
	for _, x in { -1, 1 } do
		deco("Light", V(0.9, 0.3, 0.15), C(x * W * 0.34, 0.05, -half - 0.02), Color3.fromRGB(255, 245, 200), Enum.Material.Neon)
		deco("Tail", V(0.9, 0.3, 0.15), C(x * W * 0.34, 0.5, half + 0.02), Color3.fromRGB(255, 40, 40), Enum.Material.Neon)
		if cfg.spoiler then
			deco("Post", V(0.2, 0.9, 0.4), C(x * W * 0.35, 1.35, half - 0.8), DARK)
		end
	end
	if cfg.spoiler then
		deco("Wing", V(W + 0.3, 0.18, 1.1), C(0, 1.85, half - 0.7), cfg.accent)
	end

	local y = -2 + cfg.wheel / 2
	for i, p in { V(-1, y, -0.31), V(1, y, -0.31), V(-1, y, 0.31), V(1, y, 0.31) } do
		local wheel = deco("Wheel" .. i, V(0.9, cfg.wheel, cfg.wheel), C(p.X * (W / 2 + 0.2), y, p.Z * L), DARK)
		wheel.Shape = Enum.PartType.Cylinder
		-- calota em barra: deixa a rotação visível
		local hub = deco("Hub" .. i, V(0.95, cfg.wheel * 0.7, 0.45), C(), Color3.fromRGB(205, 210, 220), Enum.Material.Metal)
		hub.W.Part0 = wheel
	end

	local function fx(name, size, cf, shape, mat)
		local p = deco(name, size, cf, PowerupConfig[name].color, mat)
		p.Shape, p.Transparency = shape, 1
	end
	fx("Nitro", V(W * 0.6, 0.7, 2.6), C(0, 0, half + 1.3), Enum.PartType.Block, Enum.Material.Neon)
	fx("Shield", V(1, 1, 1) * (L + 2.5), C(0, 0.3, 0), Enum.PartType.Ball, Enum.Material.SmoothPlastic)
	fx("Magnet", V(0.2, L + 3, L + 3), C(0, -1.2, 0) * CFrame.Angles(0, 0, math.pi / 2), Enum.PartType.Cylinder, Enum.Material.Neon)
	return model
end

return B
