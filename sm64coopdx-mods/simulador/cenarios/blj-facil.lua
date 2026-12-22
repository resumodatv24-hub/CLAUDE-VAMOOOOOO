-- Roteiro do BLJ Facil: na aterrissagem de um pulo longo para tras, um A
-- apertado ate 6 quadros antes (ou segurado) vira A apertado com Z segurado.
-- uso: lua testar.lua ../blj-facil cenarios/blj-facil.lua [-v]
return function(sim, Sim)
    local m = sim.marios[0]
    local c = m.controller
    sim:warp(LEVEL_BOB, { action = ACT_IDLE })
    local function frame(action, vel, pressed, down)
        m.action, m.forwardVel = action, vel
        c.buttonPressed, c.buttonDown = pressed or 0, down or 0
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m)
        return (c.buttonPressed & A_BUTTON) ~= 0, (c.buttonDown & Z_TRIG) ~= 0
    end
    local function air(n) for _ = 1, n do frame(ACT_LONG_JUMP, -30) end end

    -- A pressed 4 frames before landing
    frame(ACT_LONG_JUMP, -30, A_BUTTON, A_BUTTON)
    air(3)
    local a, z = frame(ACT_LONG_JUMP_LAND, -45)
    sim:check(a and z, "A apertado 4 quadros antes: na aterrissagem vira A com Z segurado")

    -- too early: 10 frames before
    frame(ACT_LONG_JUMP, -30, A_BUTTON, A_BUTTON)
    air(9)
    a = frame(ACT_LONG_JUMP_LAND, -45)
    sim:check(not a, "A apertado cedo demais (10 quadros antes): nao vale")

    -- held A
    air(10)
    a, z = frame(ACT_LONG_JUMP_LAND, -45, 0, A_BUTTON)
    sim:check(a and z, "A segurado: vale na aterrissagem")

    -- going forward: the normal game
    frame(ACT_LONG_JUMP, 30, A_BUTTON, A_BUTTON)
    a, z = frame(ACT_LONG_JUMP_LAND, 45)
    sim:check(not a and not z, "pulo longo para frente: nada muda")

    -- other landings and no A
    air(10)
    a = frame(ACT_LONG_JUMP_LAND, -45)
    sim:check(not a, "sem A: nada muda")
    frame(ACT_JUMP, -30, A_BUTTON, A_BUTTON)
    a = frame(ACT_JUMP_LAND, -30)
    sim:check(not a, "outras aterrissagens: nada muda")

    -- the buffer is used once
    frame(ACT_LONG_JUMP, -30, A_BUTTON, A_BUTTON)
    frame(ACT_LONG_JUMP_LAND, -45)
    a = frame(ACT_LONG_JUMP_LAND, -45)
    sim:check(not a, "o A guardado vale uma vez so")

    -- the start: Z and A on the same frame while running
    local function start(action, vel, pressed, down)
        m.action, m.forwardVel = action, vel
        c.buttonPressed, c.buttonDown = pressed, down
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m)
        return m.action == ACT_LONG_JUMP, (c.buttonPressed & A_BUTTON) ~= 0
    end
    local lj, a2 = start(ACT_WALKING, 25, A_BUTTON | Z_TRIG, A_BUTTON | Z_TRIG)
    sim:check(lj and not a2, "correndo, Z e A juntos: pulo longo (e nao o pulo normal)")
    lj = start(ACT_WALKING, 25, A_BUTTON, A_BUTTON | Z_TRIG)
    sim:check(lj, "correndo com Z segurado e A apertado: pulo longo")
    lj, a2 = start(ACT_WALKING, 25, A_BUTTON, A_BUTTON)
    sim:check(not lj and a2, "correndo so com A: pulo normal, como no jogo")
    lj = start(ACT_WALKING, 5, A_BUTTON | Z_TRIG, A_BUTTON | Z_TRIG)
    sim:check(not lj, "devagar (velocidade ate 10): nada muda, como no jogo")
    lj = start(ACT_IDLE, 0, A_BUTTON | Z_TRIG, A_BUTTON | Z_TRIG)
    sim:check(not lj, "parado: nada muda (agachado com A e o mortal para tras do jogo)")

    local m1 = sim.marios[1]
    if m1 then
        m1.action, m1.forwardVel, m1.controller.buttonPressed, m1.controller.buttonDown = ACT_LONG_JUMP_LAND, -45, 0, A_BUTTON
        sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m1)
        sim:check((m1.controller.buttonPressed & A_BUTTON) == 0, "outro jogador: nao mexe")
    end
end
