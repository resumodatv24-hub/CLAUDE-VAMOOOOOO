-- Transforma os pontos de controle de uma pista em um traçado medido em studs (s = distância desde a largada).
local GameConfig = require(script.Parent.Parent.Config.GameConfig)

local M = {}
local cache = {}

local function catmull(a, b, c, d, t)
	return (b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * (t * t) + (b * 3 - c * 3 + d - a) * (t * t * t)) * 0.5
end

function M.get(track)
	if cache[track.id] then
		return cache[track.id]
	end
	local ctrl, dense, width, dist = track.points, {}, {}, { 0 }
	local P = {}
	for i, p in ctrl do
		P[i] = track.origin + Vector3.new(p[1], p[3] + 1, p[2])
	end
	local n = #P
	for i = 1, n do
		local a, b, c, d = P[(i - 2) % n + 1], P[i], P[i % n + 1], P[(i + 1) % n + 1]
		for k = 0, 19 do
			table.insert(dense, catmull(a, b, c, d, k / 20))
			table.insert(width, ctrl[i][4] + (ctrl[i % n + 1][4] - ctrl[i][4]) * k / 20)
		end
	end
	table.insert(dense, dense[1])
	table.insert(width, width[1])
	for i = 2, #dense do
		dist[i] = dist[i - 1] + (dense[i] - dense[i - 1]).Magnitude
	end

	-- reamostra em passos iguais e alisa os bicos das curvas
	local total = dist[#dist]
	local count = math.round(total / GameConfig.SampleSpacing)
	local pts, w, j = {}, {}, 1
	for i = 1, count do
		local target = (i - 1) * total / count
		while dist[j + 1] < target do
			j += 1
		end
		local f = (target - dist[j]) / (dist[j + 1] - dist[j])
		pts[i] = dense[j]:Lerp(dense[j + 1], f)
		w[i] = width[j] + (width[j + 1] - width[j]) * f
	end
	for _ = 1, 5 do
		local new = {}
		for i = 1, count do
			new[i] = (pts[(i - 2) % count + 1] + pts[i] * 2 + pts[i % count + 1]) / 4
		end
		pts = new
	end

	local s, dir, right, L = {}, {}, {}, 0
	for i = 1, count do
		local step = pts[i % count + 1] - pts[i]
		s[i], dir[i] = L, step.Unit
		right[i] = dir[i]:Cross(Vector3.yAxis).Unit
		L += step.Magnitude
	end
	-- curvatura (1/raio) com sinal: positiva = curva para a direita
	local raw, curv = {}, {}
	for i = 1, count do
		raw[i] = -dir[(i - 2) % count + 1]:Cross(dir[i]).Y / (L / count)
	end
	for i = 1, count do
		curv[i] = (raw[(i - 2) % count + 1] + raw[i] + raw[i % count + 1]) / 3
	end
	local cps = {}
	for k = 0, GameConfig.Checkpoints do
		cps[k] = k * L / GameConfig.Checkpoints
	end

	local path = { n = count, pts = pts, w = w, s = s, dir = dir, right = right, curv = curv, L = L, cps = cps }
	cache[track.id] = path
	return path
end

-- diferença pelo caminho mais curto do circuito
function M.wrap(path, d)
	return (d + path.L / 2) % path.L - path.L / 2
end

-- devolve s, desvio lateral (direita positiva) e índice. hint = último índice conhecido.
function M.locate(path, pos, hint)
	local from, to = 1, path.n
	if hint then
		from, to = hint - 8, hint + 8
	end
	local best, bi = math.huge, 1
	for k = from, to do
		local i = (k - 1) % path.n + 1
		local d = pos - path.pts[i]
		local m = d.X * d.X + d.Z * d.Z
		if m < best then
			best, bi = m, i
		end
	end
	if hint and best > 90 * 90 then
		return M.locate(path, pos)
	end
	local rel = pos - path.pts[bi]
	if rel:Dot(path.dir[bi]) < 0 then
		bi = (bi - 2) % path.n + 1
		rel = pos - path.pts[bi]
	end
	return (path.s[bi] + rel:Dot(path.dir[bi])) % path.L, rel:Dot(path.right[bi]), bi
end

function M.index(path, s)
	s %= path.L
	local i = math.clamp(math.floor(s / path.L * path.n) + 1, 1, path.n)
	while i > 1 and path.s[i] > s do
		i -= 1
	end
	while i < path.n and path.s[i + 1] <= s do
		i += 1
	end
	return i
end

-- CFrame sobre o asfalto em s, olhando para a frente, deslocado lat studs para a direita
function M.at(path, s, lat, up)
	s %= path.L
	local i = M.index(path, s)
	local pos = path.pts[i] + path.dir[i] * (s - path.s[i]) + path.right[i] * (lat or 0) + Vector3.yAxis * (up or 0)
	return CFrame.lookAt(pos, pos + path.dir[i]), i
end

return M
