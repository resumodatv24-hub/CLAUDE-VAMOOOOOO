-- Roteiro do TAS Teste: o /tas espera o Mario ganhar controle e depois poe
-- no controle, quadro a quadro, os botoes e o direcional do .m64.
-- uso: lua testar.lua ../tas-teste cenarios/tas-teste.lua [-v]
-- Os valores esperados vem do proprio .m64 (quadros 1642 e 1647/1648).
return function(sim, Sim)
    local m = sim.marios[0]
    local c = m.controller
    local tas = sim.chat_commands and sim.chat_commands.tas
    sim:check(tas ~= nil, "o comando /tas existe")
    if not tas then return end
    local function clear() c.buttonDown, c.buttonPressed, c.rawStickX, c.rawStickY, c.stickX, c.stickY = 0, 0, 0, 0, 0, 0 end

    -- in the intro: waits
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_INTRO_CUTSCENE })
    tas("")
    clear()
    sim:run(5)
    sim:check(c.rawStickX == 0 and c.buttonDown == 0, "durante a introducao o controle fica como esta")

    -- Mario free: frame 1637 on the 1st free frame, so 1642 is the 6th
    m.action = ACT_IDLE
    sim:run(6)
    sim:check(c.rawStickX == 127 and c.rawStickY == -21, "quadro 1642: direcional bruto igual ao do TAS (127, -21)")
    local len = math.sqrt(121 * 121 + 15 * 15)   -- (127, -21) minus 6 is (121, -15); longer than 64, so scaled to 64
    sim:check(math.abs(c.stickX - 121 * 64 / len) < 0.01 and math.abs(c.stickY + 15 * 64 / len) < 0.01 and c.stickMag == 64,
        "quadro 1642: direcional ajustado como o jogo (zona morta de 8, menos 6, no maximo 64)")
    sim:run(5)   -- 1647: A pressed
    sim:check((c.buttonDown & A_BUTTON) ~= 0 and (c.buttonPressed & A_BUTTON) ~= 0, "quadro 1647: A apertado")
    sim:run(1)   -- 1648: A still down
    sim:check((c.buttonDown & A_BUTTON) ~= 0 and (c.buttonPressed & A_BUTTON) == 0, "quadro 1648: A segurado, nao apertado de novo")
    local mag = c.stickMag
    sim:check(mag <= 64, "o direcional nunca passa de 64")

    -- stop
    tas("parar")
    clear()
    sim:run(3)
    sim:check(c.rawStickX == 0 and c.buttonDown == 0, "/tas parar devolve o controle")

    -- out of range
    tas("10")
    clear()
    sim:run(3)
    sim:check(c.rawStickX == 0, "quadro fora do trecho: nao comeca")

    -- start from another frame: /tas 1642 plays 1642 at once
    tas("1642")
    sim:run(1)
    sim:check(c.rawStickX == 127 and c.rawStickY == -21, "/tas 1642 comeca direto no quadro 1642")

    -- end of the slice: stops by itself
    sim:run(3700)
    clear()
    sim:run(2)
    sim:check(c.rawStickX == 0 and c.buttonDown == 0, "no fim do trecho para sozinho")

    -- another player's Mario: untouched
    tas("")
    local m1 = sim.marios[1]
    if m1 then
        m1.controller.rawStickX = 0
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m1)
        sim:check(m1.controller.rawStickX == 0, "outro jogador: nao mexe")
    end
end
