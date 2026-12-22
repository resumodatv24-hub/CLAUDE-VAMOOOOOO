-- Roteiro do Better Life: sair da fase, nado, entrada na agua e voo.
-- uso: lua testar.lua ../better-life cenarios/better-life.lua [-v]
-- O simulador nao tem a fisica do jogo, entao aqui ficam copias em Lua das
-- funcoes de src/game (nado, mergulho, voo), chamando os hooks do mod nos
-- mesmos pontos que o jogo chama.
return function(sim, Sim)
    local b = sim.base
    local sins, coss = b.sins, b.coss
    local function s16(x) x = math.floor(x) & 0xFFFF; return x >= 0x8000 and x - 0x10000 or x end
    local function approach_f32(cur, target, inc, dec)
        if cur < target then return math.min(cur + inc, target) end
        return math.max(cur - dec, target)
    end
    local function approach_s32(cur, target, inc, dec)
        if cur < target then return math.min(cur + inc, target) end
        return math.max(cur - dec, target)
    end

    print("-- 0) a estrela tira da fase como no jogo")
    sim:check(b.gServerSettings.stayInLevelAfterStar == STAR_LEAVE_LEVEL, "o mod nao liga a opcao de ficar na fase")

    local BUOYANCY = -2   -- get_buoyancy longe da superficie, sem casco/metal

    sim:warp(LEVEL_JRB, { action = ACT_IDLE, pos = { x = 0, y = 0, z = 0 } })
    local m = sim.marios[0]
    local function reset(action, fv, vy, stickX)
        b.set_mario_action(m, ACT_IDLE, 0)   -- fora da agua: zera o que o mod trouxe
        m.pos.x, m.pos.y, m.pos.z = 0, 0, 0
        m.faceAngle.x, m.faceAngle.y, m.faceAngle.z = 0, 0, 0
        m.angleVel.x, m.angleVel.y = 0, 0
        m.forwardVel, m.vel.y = fv or 0, vy or 0
        m.controller.stickX, m.controller.stickY = stickX or 0, 0
        m.flags = 0
        if action then b.set_mario_action(m, action, 0) end
    end
    local function step(type, mod)
        if mod then sim:_fire(HOOK_BEFORE_PHYS_STEP, m, type, 0) end
        m.pos.x, m.pos.y, m.pos.z = m.pos.x + m.vel.x, m.pos.y + m.vel.y, m.pos.z + m.vel.z
    end

    -- mario_actions_submerged.c
    local function update_swimming_yaw()
        local target = -math.floor(10 * m.controller.stickX)
        local v = m.angleVel.y
        if target > 0 then
            if v < 0 then v = math.min(v + 0x40, 0x10) else v = approach_s32(v, target, 0x10, 0x20) end
        elseif target < 0 then
            if v > 0 then v = math.max(v - 0x40, -0x10) else v = approach_s32(v, target, 0x20, 0x10) end
        else v = approach_s32(v, 0, 0x40, 0x40) end
        m.angleVel.y = v
        m.faceAngle.y = s16(m.faceAngle.y + v)
    end
    local function update_swimming_speed(threshold)
        if m.forwardVel < 0 then m.forwardVel = 0 end
        if m.forwardVel > 28 then m.forwardVel = 28 end
        if m.forwardVel > threshold then m.forwardVel = m.forwardVel - 0.5 end
        local p, y = m.faceAngle.x, m.faceAngle.y
        m.vel.x = m.forwardVel * coss(p) * sins(y)
        m.vel.y = m.forwardVel * sins(p) + BUOYANCY
        m.vel.z = m.forwardVel * coss(p) * coss(y)
    end
    local function flutter_kick(mod)   -- act_flutter_kick com A apertado
        if mod then sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m) end
        m.forwardVel = approach_f32(m.forwardVel, 12, 0.1, 0.15)
        update_swimming_yaw()
        update_swimming_speed(16)
        step(STEP_TYPE_WATER, mod)
    end
    local function set_water_plunge_action()   -- mario.c
        m.forwardVel = m.forwardVel / 4
        m.vel.y = m.vel.y / 2
        m.angleVel.x, m.angleVel.y = 0, 0
        if (m.action & ACT_FLAG_DIVING) == 0 then m.faceAngle.x = 0 end
        b.set_mario_action(m, ACT_WATER_PLUNGE, 0)
    end
    local function water_plunge(mod)   -- act_water_plunge: stationary_slow_down + passo
        if mod then sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m) end
        m.forwardVel = approach_f32(m.forwardVel, 0, 1, 1)
        m.vel.y = approach_f32(m.vel.y, BUOYANCY, 2, 1)
        m.faceAngle.x = approach_s32(m.faceAngle.x, 0, 0x200, 0x200)
        m.vel.x = m.forwardVel * coss(m.faceAngle.x) * sins(m.faceAngle.y)
        m.vel.z = m.forwardVel * coss(m.faceAngle.x) * coss(m.faceAngle.y)
        step(STEP_TYPE_WATER, mod)
    end
    local function dist() return math.sqrt(m.pos.x ^ 2 + m.pos.z ^ 2) end

    print("-- 1) nado 50% mais rapido")
    local d = {}
    for _, mod in ipairs({ false, true }) do
        reset(ACT_FLUTTER_KICK, 12)
        for _ = 1, 120 do flutter_kick(mod) end
        d[mod] = dist()
    end
    print(("   120 quadros de pernada: jogo %.0f, mod %.0f"):format(d[false], d[true]))
    sim:check(math.abs(d[true] / d[false] - 1.5) < 0.01, "nada 1.5x mais longe no mesmo tempo")

    print("-- 2) curvas mais faceis")
    local turn = {}
    for _, mod in ipairs({ false, true }) do
        reset(ACT_FLUTTER_KICK, 12, 0, 64)
        for _ = 1, 20 do flutter_kick(mod) end
        turn[mod] = -m.faceAngle.y
    end
    print(("   20 quadros com o analogico todo para o lado: jogo %d, mod %d"):format(turn[false], turn[true]))
    sim:check(turn[true] >= turn[false] * 2, "vira pelo menos o dobro nos primeiros 20 quadros")
    sim:check(turn[true] > 0, "vira para o lado certo")

    print("-- 3) entrar na agua sem perder a velocidade")
    reset(ACT_WALKING, 32)
    set_water_plunge_action()
    sim:check(m.forwardVel == 32, "correndo a 32: continua 32 (o jogo deixaria 8)")
    local x0 = dist()
    for _ = 1, 20 do water_plunge(true) end
    print(("   20 quadros de mergulho: andou %.0f (o jogo andaria ~%.0f)"):format(dist() - x0, 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1))
    sim:check(dist() - x0 >= 32 * 20 * 0.99, "no mergulho segue a 32 por quadro")
    b.set_mario_action(m, ACT_FLUTTER_KICK, 0)
    x0 = dist()
    flutter_kick(true)
    sim:check(dist() - x0 >= 31, "ao comecar a nadar ainda vai a ~32")
    for _ = 1, 400 do flutter_kick(true) end
    x0 = dist()
    flutter_kick(true)
    sim:check(math.abs(dist() - x0 - 18) < 0.5, "depois de um tempo volta a velocidade do nado (12 x 1.5)")

    reset(ACT_FREEFALL, 0, -75)
    set_water_plunge_action()
    sim:check(m.vel.y == -75, "caindo a -75: continua -75 (o jogo deixaria -37.5)")

    reset(ACT_FLYING, 60)
    m.faceAngle.x = -0x1000
    set_water_plunge_action()
    sim:check(m.forwardVel == 60 and m.faceAngle.x == -0x1000, "voando a 60 de bico: continua 60 e inclinado")

    reset(ACT_FREEFALL, 0, 0)
    set_water_plunge_action()
    water_plunge(true)
    sim:check(dist() == 0, "sem velocidade ao entrar: nao sai andando sozinho")

    reset(ACT_FLUTTER_KICK, 12)
    m.flags = MARIO_METAL_CAP
    flutter_kick(true)
    sim:check(math.abs(dist() - m.forwardVel) < 0.01, "com o bone de metal nada muda")

    print("-- 4) voo sem subir sozinho")
    -- mario_actions_airborne.c: update_flying (sem o analogico)
    local function fly(mod)
        if mod then sim:_fire(HOOK_BEFORE_MARIO_UPDATE, m) end
        m.angleVel.x = approach_s32(m.angleVel.x, 0, 0x40, 0x40)
        m.angleVel.y = approach_s32(m.angleVel.y, 0, 0x40, 0x40)
        m.forwardVel = m.forwardVel - (2 * (m.faceAngle.x / 0x4000) + 0.1)
        m.forwardVel = m.forwardVel - 0.5 * (1 - coss(m.angleVel.y))
        if m.forwardVel < 0 then m.forwardVel = 0 end
        if m.forwardVel > 16 then m.faceAngle.x = m.faceAngle.x + math.floor((m.forwardVel - 32) * 6)
        elseif m.forwardVel > 4 then m.faceAngle.x = m.faceAngle.x + math.floor((m.forwardVel - 32) * 10)
        else m.faceAngle.x = m.faceAngle.x - 0x400 end
        m.faceAngle.x = m.faceAngle.x + m.angleVel.x
        if m.faceAngle.x > 0x2AAA then m.faceAngle.x = 0x2AAA end
        if m.faceAngle.x < -0x2AAA then m.faceAngle.x = -0x2AAA end
        local p, y = m.faceAngle.x, m.faceAngle.y
        m.vel.x = m.forwardVel * coss(p) * sins(y)
        m.vel.y = m.forwardVel * sins(p)
        m.vel.z = m.forwardVel * coss(p) * coss(y)
        step(STEP_TYPE_AIR, mod)
    end
    local climb, pitch = {}, {}
    for _, mod in ipairs({ false, true }) do
        reset(ACT_FLYING, 80)
        for _ = 1, 30 do fly(mod) end
        climb[mod], pitch[mod] = m.pos.y, m.faceAngle.x
    end
    print(("   30 quadros a 80: o jogo subiu %.0f (nariz %d), o mod %.0f (nariz %d)"):format(climb[false], pitch[false], climb[true], pitch[true]))
    sim:check(climb[false] > 300, "(confere a copia) no jogo o Mario sobe sozinho")
    sim:check(pitch[true] == 0 and math.abs(climb[true]) < 1, "com o mod o nariz fica reto e ele nao sobe")

    local slow = {}
    for _, mod in ipairs({ false, true }) do
        reset(ACT_FLYING, 20)
        for _ = 1, 10 do fly(mod) end
        slow[mod] = m.faceAngle.x
    end
    sim:check(slow[true] == slow[false] and slow[true] < 0, "devagar ele ainda abaixa o bico como no jogo")
end
