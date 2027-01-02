-- IA dos bots: escolhe faixa, mira à frente no traçado e freia antes das curvas.
-- Usa a mesma física e os mesmos limites do jogador. Não há ajuda para alcançar quem está na frente.
local Shared = game:GetService("ReplicatedStorage").Shared
local GameConfig = require(Shared.Config.GameConfig)
local TrackMath = require(Shared.Modules.TrackMath)

local B = {}

function B.setup(entry, race, diff)
	local path, cfg = race.path, entry.cfg
	local limit = {}
	for i = 1, path.n do
		-- maior velocidade em que o carro consegue girar o bastante para o raio da curva
		local R = 1 / math.max(math.abs(path.curv[i]), 1e-4)
		local v = cfg.steer * R / (1 + 0.35 * cfg.steer * R / cfg.max)
		limit[i] = math.min(v * diff.corner, cfg.max * diff.speed)
	end
	entry.brain = {
		diff = diff, limit = limit, top = cfg.max * diff.speed,
		home = ({ -10, 9, -3, 4 })[entry.id], lane = 0,
		throttle = 0, steer = 0, nextThink = 0, stuck = 0, reverse = 0, tries = 0,
	}
	entry.brain.lane = entry.brain.home
end

-- decisões "lentas": faixa, ultrapassagem, desvio e itens
local function decide(entry, race, speed)
	local b, path, s = entry.brain, race.path, entry.st.s
	local i = TrackMath.index(path, s)
	local half = path.w[i] / 2 - 6
	local lane = b.home
	-- por dentro da curva que vem
	local curve = path.curv[(i + 3) % path.n + 1]
	if math.abs(curve) > 0.004 then
		lane = lane * 0.4 + math.sign(curve) * half * (b.diff.smart and 0.7 or 0.4)
	end

	if not entry.item then
		for _, box in race.boxes do
			local ahead = TrackMath.wrap(path, box.s - s)
			if box.back == 0 and ahead > 10 and ahead < 110 and math.abs(box.lat - entry.lat) < 14 then
				lane = box.lat
				break
			end
		end
	end
	local slowAhead = false
	for _, d in race.track.slow do
		local ahead = TrackMath.wrap(path, d[1] * path.L - s)
		if ahead > -12 and ahead < 90 and math.abs(d[2] - lane) < 12 then
			slowAhead = true
			if b.diff.id ~= "facil" then
				lane = -math.sign(d[2]) * 6
			end
		end
	end
	local crowded = false
	for _, o in race.entries do
		if o ~= entry then
			local ahead = TrackMath.wrap(path, o.st.s - s)
			if math.abs(ahead) < 16 then
				crowded = true
			end
			if ahead > 0 and ahead < 34 and math.abs(o.lat - lane) < 7 and o.body.AssemblyLinearVelocity.Magnitude < speed + 6 then
				lane = o.lat + (o.lat > 0 and -9 or 9)
			end
		end
	end
	b.lane = math.clamp(lane, -half, half)

	if entry.item and race.clock - entry.itemAt > 1 then
		local straight = true
		for k = 0, 9 do
			if b.limit[(i + k - 1) % path.n + 1] < b.top * 0.97 then
				straight = false
			end
		end
		local good = entry.item == "Nitro" and straight or entry.item == "Shield" and (crowded or slowAhead) or entry.item == "Magnet"
		local patience = b.diff.smart and 14 or 5
		if good or race.clock - entry.itemAt > patience and (entry.item ~= "Nitro" or straight) then
			race.usePowerup(entry)
		end
	end
end

function B.think(entry, race, dt)
	local b, path = entry.brain, race.path
	local cf, vel = entry.body.CFrame, entry.body.AssemblyLinearVelocity
	local speed = vel:Dot(cf.LookVector)

	if b.reverse > 0 then
		b.reverse -= dt
		b.throttle, b.steer = -1, -b.turn
		return
	end
	if race.clock >= b.nextThink then
		b.nextThink = race.clock + b.diff.think
		decide(entry, race, speed)
	end

	local target = TrackMath.at(path, entry.st.s + 16 + math.max(speed, 0) * 0.38, b.lane).Position
	local rel = cf:PointToObjectSpace(target)
	local angle = math.atan2(rel.X, -rel.Z)
	b.steer = math.clamp(angle * 2.6, -1, 1)

	local i, step, allowed = TrackMath.index(path, entry.st.s), path.L / path.n, math.huge
	for k = 0, 9 do
		local v = b.limit[(i + k - 1) % path.n + 1]
		allowed = math.min(allowed, math.sqrt(v * v + 2 * 55 * k * step))
	end
	if math.abs(angle) > 0.9 then
		allowed = math.min(allowed, 30)
	end
	b.throttle = speed < allowed and 1 or speed > allowed + 5 and -1 or 0

	-- preso: tenta ré duas vezes; depois volta ao último checkpoint
	b.stuck = speed < 6 and b.stuck + dt or 0
	if speed > 30 then
		b.tries = 0
	end
	if b.stuck > 1.5 then
		b.stuck = 0
		b.tries += 1
		if b.tries > 2 then
			b.tries = 0
			race.respawn(entry)
		else
			b.reverse, b.turn = 0.9, b.steer
		end
	end
end

return B
