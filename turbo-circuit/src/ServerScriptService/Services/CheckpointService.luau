-- Progresso e colocação. Só trabalha com números (s = distância no traçado), então é testável sem física.
local TrackMath = require(game:GetService("ReplicatedStorage").Shared.Modules.TrackMath)

local C = {}

function C.new(s)
	return { lap = 1, next = 1, s = s, lapStart = 0, laps = {}, finished = false }
end

-- Avança o progresso. Devolve "checkpoint", "lap", "finish" ou nil.
-- Só vale o próximo checkpoint, cruzado para a frente, dentro da pista e sem salto de posição.
function C.update(st, path, s, lateral, halfWidth, dt, now, laps)
	local ds = TrackMath.wrap(path, s - st.s)
	local before = st.s
	st.s = s
	if st.finished or ds <= 0 or ds > math.max(60, 260 * dt) or math.abs(lateral) > halfWidth + 6 then
		return nil
	end
	local toNext = TrackMath.wrap(path, path.cps[st.next] - before)
	if toNext <= 0 or toNext > ds then
		return nil
	end
	if st.next < #path.cps then
		st.next += 1
		return "checkpoint"
	end
	table.insert(st.laps, now - st.lapStart)
	st.lapStart = now
	st.next = 1
	if st.lap >= laps then
		st.finished = true
		return "finish"
	end
	st.lap += 1
	return "lap"
end

-- studs válidos percorridos desde a largada
function C.progress(st, path)
	local last = path.cps[st.next - 1]
	local extra = math.clamp(TrackMath.wrap(path, st.s - last), -200, path.cps[1])
	return (st.lap - 1) * path.L + last + extra
end

-- ordena: quem terminou (pela ordem de chegada), depois pelo progresso. Sem empates: desempata pelo id.
function C.rank(entries, path)
	local order = table.clone(entries)
	for _, e in order do
		e.progress = C.progress(e.st, path)
	end
	table.sort(order, function(a, b)
		if a.place or b.place then
			return (a.place or math.huge) < (b.place or math.huge)
		end
		if a.progress ~= b.progress then
			return a.progress > b.progress
		end
		return a.id < b.id
	end)
	for i, e in order do
		e.pos = i
	end
	return order
end

return C
