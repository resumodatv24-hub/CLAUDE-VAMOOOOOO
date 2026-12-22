-- Roteiro do Pulo Continuo: com A segurado no chao, o A conta como apertado.
-- uso: lua testar.lua ../pulo-continuo cenarios/pulo-continuo.lua [-v]
return function(sim, Sim)
    local m = sim.marios[0]
    local c = m.controller
    local function pressed_after(action, held)
        sim:warp(LEVEL_BOB, { action = ACT_IDLE })
        m.action = action
        c.buttonDown, c.buttonPressed = held and A_BUTTON or 0, 0
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m)
        return (c.buttonPressed & A_BUTTON) ~= 0
    end

    sim:check(pressed_after(ACT_IDLE, true), "parado com A segurado: pula de novo")
    sim:check(pressed_after(ACT_JUMP_LAND, true), "aterrissando com A segurado: pula de novo (pulo duplo)")
    sim:check(pressed_after(ACT_LONG_JUMP_LAND, true), "aterrissando do pulo longo: pula de novo")
    sim:check(not pressed_after(ACT_IDLE, false), "soltou o A: para de pular")
    sim:check(not pressed_after(ACT_JUMP, true), "no ar nada muda")
    sim:check(not pressed_after(ACT_BREASTSTROKE, true), "na agua o A fica como e")
    sim:check(not pressed_after(ACT_HOLDING_POLE, true), "no poste nao pula sozinho")
    sim:check(not pressed_after(ACT_READING_NPC_DIALOG, true), "conversando nao passa o texto")
    local m1 = sim.marios[1]
    if m1 then
        m1.action, m1.controller.buttonDown, m1.controller.buttonPressed = ACT_IDLE, A_BUTTON, 0
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m1)
        sim:check((m1.controller.buttonPressed & A_BUTTON) == 0, "outro jogador: nao mexe")
    end
end
