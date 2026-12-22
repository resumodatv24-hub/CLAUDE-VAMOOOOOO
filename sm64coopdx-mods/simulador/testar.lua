-- uso: lua testar.lua <pasta do mod> [cenario.lua] [-v]
--
-- Sem cenario: carrega o mod e joga ~20 segundos no patio do castelo,
-- passando as caixas de texto, e mostra todo erro da API ou de Lua.
-- Com cenario: roda o roteiro do arquivo (veja cenarios/).
-- -v mostra a linha do tempo: acoes do Mario, textos, objetos, camera, sons.
local here = debug.getinfo(1, "S").source:match("^@(.*[/\\])") or "./"
package.path = here .. "?.lua;" .. package.path
local Sim = require("sim")

local folder, scenario, verbose = nil, nil, false
for _, a in ipairs(arg) do
    if a == "-v" then verbose = true
    elseif not folder then folder = a
    else scenario = a end
end
if not folder then
    print("uso: lua testar.lua <pasta do mod> [cenario.lua] [-v]")
    os.exit(2)
end

local sim = Sim.new({ verbose = verbose })
sim.auto_a = 20   -- the player closes each text box after 20 frames
print("== carregando " .. folder)
local loaded = sim:load_mod(folder)
sim:check(loaded, "o mod carrega sem erro")

if scenario then
    print("== cenario " .. scenario)
    local run = dofile(scenario)
    local ok, err = xpcall(run, debug.traceback, sim, Sim)
    if not ok then
        print("  o proprio cenario quebrou: " .. tostring(err))
        sim.failed = (sim.failed or 0) + 1
    end
else
    print("== teste rapido: patio do castelo, 600 quadros")
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE, pos = { x = -1328, y = 260, z = 4664 } })
    sim:run(600)
end

local good = sim:summary()
os.exit(good and 0 or 1)
