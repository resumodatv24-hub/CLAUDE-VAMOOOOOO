-- Roteiro da Estrela Veloz: cada estrela deixa o passo de fisica 10% mais longo, sem limite.
-- uso: lua testar.lua ../estrela-veloz cenarios/estrela-veloz.lua [-v]
return function(sim, Sim)
    local m = sim.marios[0]
    local function near(a, b) return math.abs(a - b) < 0.01 end
    -- devolve a velocidade durante o passo e depois do quadro
    local function step(stars, action, stepType)
        sim:warp(LEVEL_BOB, { action = ACT_IDLE })
        m.numStars, m.action = stars, action
        m.vel.x, m.vel.y, m.vel.z = 10, 5, -20
        sim:_fire(HOOK_BEFORE_PHYS_STEP, m, stepType or STEP_TYPE_GROUND, 0)
        local during = { x = m.vel.x, y = m.vel.y, z = m.vel.z }
        sim:_fire(HOOK_BEFORE_PHYS_STEP, m, stepType or STEP_TYPE_GROUND, 0)   -- 2o passo no mesmo quadro
        local twice = { x = m.vel.x, z = m.vel.z }
        sim:_fire(HOOK_MARIO_UPDATE, m)
        return during, { x = m.vel.x, z = m.vel.z }, twice
    end

    local d, after = step(0, ACT_WALKING)
    sim:check(near(d.x, 10) and near(d.z, -20), "0 estrelas: velocidade normal")
    d, after = step(10, ACT_WALKING)
    sim:check(near(d.x, 20) and near(d.z, -40), "10 estrelas andando: x2.00")
    sim:check(near(d.y, 5), "altura do pulo nao muda (so a velocidade para os lados)")
    sim:check(near(after.x, 10) and near(after.z, -20), "depois do quadro a velocidade volta (nao acumula)")
    local _, _, twice = step(10, ACT_WALKING)
    sim:check(near(twice.x, 20), "dois passos no mesmo quadro: aumenta uma vez so")
    d = step(120, ACT_JUMP, STEP_TYPE_AIR)
    sim:check(near(d.x, 130), "120 estrelas no ar: x13.00")
    d = step(500, ACT_BREASTSTROKE, STEP_TYPE_WATER)
    sim:check(near(d.x, 510), "500 estrelas nadando: x51 (sem limite)")
    d = step(50, ACT_STAR_DANCE_EXIT)
    sim:check(near(d.x, 10), "cutscene (danca da estrela) nao mexe")

    -- bateu na parede: o jogo trocou a velocidade no meio, fica a do jogo
    sim:warp(LEVEL_BOB, { action = ACT_IDLE })
    m.numStars, m.action, m.vel.x, m.vel.z = 10, ACT_JUMP, 10, -20
    sim:_fire(HOOK_BEFORE_PHYS_STEP, m, STEP_TYPE_AIR, 0)
    m.vel.x, m.vel.z = -4, 8
    sim:_fire(HOOK_MARIO_UPDATE, m)
    sim:check(near(m.vel.x, -4) and near(m.vel.z, 8), "velocidade trocada pelo jogo fica como o jogo deixou")

    -- pegou estrela: mensagem no chat
    local n = #sim.log
    m.numStars = 11
    sim:_fire(HOOK_MARIO_UPDATE, m)
    local said = false
    for i = n + 1, #sim.log do if sim.log[i]:find("x2.10", 1, true) then said = true end end
    sim:check(said, "pegou estrela: chat mostra a nova velocidade (x2.10)")

    local m1 = sim.marios[1]
    if m1 then
        m1.numStars, m1.action, m1.vel.x = 50, ACT_WALKING, 10
        sim:_fire(HOOK_BEFORE_PHYS_STEP, m1, STEP_TYPE_GROUND, 0)
        sim:check(near(m1.vel.x, 10), "outro jogador: nao mexe")
    end
end
