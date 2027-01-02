-- Testes sem física. Na Command Bar: print(require(game.ServerStorage.Tests.SelfTest)())
local Shared = game:GetService("ReplicatedStorage").Shared
local TrackMath = require(Shared.Modules.TrackMath)
local Tracks = require(Shared.Config.TrackConfig)
local C = require(game:GetService("ServerScriptService").Services.CheckpointService)

return function()
	for _, track in Tracks do
		local path = TrackMath.get(track)
		local K = #path.cps
		local now = 0
		-- anda de "from" até "to" em passos de 5 studs
		local function drive(st, from, to, lat)
			local events = {}
			local dir = from < to and 1 or -1
			for s = from, to, 5 * dir do
				now += 0.05
				local e = C.update(st, path, s % path.L, lat or 0, 23, 0.05, now, 2)
				if e then
					table.insert(events, e)
				end
			end
			return events
		end

		-- volta normal
		local st = C.new(path.L - 30)
		assert(#drive(st, -30, 10) == 0, "cruzar a largada no início não conta")
		local ev = drive(st, 10, path.L + 10)
		assert(#ev == K and ev[K] == "lap" and st.lap == 2, track.id .. ": volta completa")
		ev = drive(st, 10, path.L + 10)
		assert(ev[#ev] == "finish" and st.finished and #st.laps == 2, track.id .. ": chegada")

		-- ré e vai e volta na linha de chegada
		st = C.new(path.L - 30)
		for _ = 1, 4 do
			drive(st, 40, -40)
			drive(st, -40, 40)
		end
		assert(st.lap == 1 and st.next == 1, "vai e volta na linha não soma volta")
		drive(st, 0, -path.L)
		assert(st.lap == 1 and st.next == 1, "volta inteira de ré não conta")

		-- fora de ordem: pula direto para perto do checkpoint 5
		st = C.new(0)
		ev = drive(st, path.cps[5] - 50, path.cps[7] + 20)
		assert(#ev == 0 and st.next == 1, "checkpoint fora de ordem é ignorado")
		-- teleporte por cima do checkpoint 1
		st = C.new(path.cps[1] - 40)
		assert(not C.update(st, path, path.cps[1] + 200, 0, 23, 0.05, 0, 2), "salto de posição não conta")
		-- por fora da pista
		st = C.new(path.cps[1] - 40)
		assert(#drive(st, path.cps[1] - 40, path.cps[1] + 20, 60) == 0, "por fora da pista não conta")

		-- colocação sem empates
		local function entry(id, lap, nxt, s, place)
			return { id = id, place = place, st = { lap = lap, next = nxt, s = s, laps = {} } }
		end
		local order = C.rank({
			entry(1, 1, 3, path.cps[2] + 10), entry(2, 1, 3, path.cps[2] + 30), entry(3, 2, 1, 5), entry(4, 1, 3, path.cps[2] + 10), entry(5, 2, 12, 0, 1),
		}, path)
		local ids = {}
		for _, e in order do
			table.insert(ids, e.id)
		end
		assert(table.concat(ids, ",") == "5,3,2,1,4", "ordem errada: " .. table.concat(ids, ","))
	end
	return "SelfTest OK"
end
