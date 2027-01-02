-- Física arcade: um corpo só, guiado por velocidade e um raio até o asfalto (não capota e não treme).
-- Usada pelo cliente (carro do jogador) e pelo servidor (bots). A gravidade do motor é anulada
-- por um VectorForce no carro; quem aplica a queda é este módulo.
local Config = script.Parent.Parent.Config
local GameConfig = require(Config.GameConfig)
local PowerupConfig = require(Config.PowerupConfig)

local P = {}
local Y = Vector3.yAxis

function P.newParams(road)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { road }
	return params
end

function P.topSpeed(model, cfg)
	local max = cfg.max * (1 + (model:GetAttribute("Coins") or 0) * GameConfig.CoinBonus)
	return model:GetAttribute("Nitro") and max * cfg.boost or max
end

function P.step(model, cfg, params, throttle, steer, dt)
	local body = model.PrimaryPart
	if not body or body.Anchored then
		return
	end
	dt = math.min(dt, 0.1)
	local cf, v = body.CFrame, body.AssemblyLinearVelocity
	local hit = workspace:Raycast(cf.Position + Y * 3, Y * -(GameConfig.RideHeight + 7), params)
	local gap = hit and (hit.Distance - 3 - GameConfig.RideHeight)

	if not hit or gap > 1.5 then
		body.AssemblyLinearVelocity = v - Y * GameConfig.Gravity * dt
		body.AssemblyAngularVelocity = cf.UpVector:Cross(Y) * 4 - Y * steer * 0.5
		return
	end

	local up = hit.Normal
	local look = cf.LookVector
	local f = (look - up * look:Dot(up)).Unit
	local r = f:Cross(up)
	local vf, vr = v:Dot(f), v:Dot(r)

	local nitro = model:GetAttribute("Nitro")
	local max = P.topSpeed(model, cfg)
	if hit.Instance:GetAttribute("Slow") and not model:GetAttribute("Shield") then
		max *= GameConfig.SlowFactor
	end

	if nitro then
		throttle = 1
	end
	if vf > max then
		vf = math.max(max, vf - GameConfig.Brake * dt)
	elseif throttle > 0 then
		local gain = cfg.accel * (nitro and PowerupConfig.Nitro.accel or 1) * (1.25 - 0.85 * math.max(vf, 0) / max)
		vf = math.min(max, vf + (vf < 0 and GameConfig.Brake or gain) * throttle * dt)
	elseif throttle < 0 then
		vf = math.max(-GameConfig.ReverseSpeed, vf + (vf > 0 and GameConfig.Brake or cfg.accel) * throttle * dt)
	else
		vf -= math.sign(vf) * math.min(math.abs(vf), GameConfig.Coast * dt)
	end
	vr *= math.exp(-cfg.grip * dt)

	local yaw = -steer * P.turnRate(cfg, vf) * (vf < -1 and -1 or 1)
	body.AssemblyLinearVelocity = f * vf + r * vr + up * math.clamp(-gap * 10, -30, 30)
	body.AssemblyAngularVelocity = cf.UpVector:Cross(up) * 8 + up * yaw
end

-- rad/s com o volante todo virado
function P.turnRate(cfg, speed)
	speed = math.abs(speed)
	return cfg.steer * math.min(speed / 22, 1) * (1 - 0.35 * math.min(speed / cfg.max, 1))
end

return P
