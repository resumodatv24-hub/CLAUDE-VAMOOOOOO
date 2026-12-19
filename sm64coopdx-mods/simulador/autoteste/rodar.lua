-- uso: lua autoteste/rodar.lua  (de dentro da pasta simulador)
-- Confere que o simulador acha cada tipo de erro do mod-com-erros.
local here = debug.getinfo(1, "S").source:match("^@(.*[/\\])") or "./"
package.path = here .. "../?.lua;" .. package.path
local Sim = require("sim")
local sim = Sim.new()
sim:load_mod(here .. "mod-com-erros")
sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE })
sim:run(20)
local function found(pattern)
    for _, e in ipairs(sim.errors) do if e.msg:find(pattern) then return true end end
    return false
end
local ok = true
for _, c in ipairs({
    { "Improper param count for 'set_mario_action'", "argumentos a menos" },
    { "invalid key 'oPosXX'", "campo que nao existe" },
    { "immutable key 'playerIndex'", "campo so de leitura" },
    { "parameter 2 for function 'hud_set_value'", "tipo de argumento errado" },
    { "freed object", "objeto ja apagado" },
    { "undefined_function", "funcao que nao existe" },
}) do
    local hit = found(c[1])
    print((hit and "  ok   " or "  FALHOU ") .. "acha: " .. c[2])
    ok = ok and hit
end
os.exit(ok and 0 or 1)
