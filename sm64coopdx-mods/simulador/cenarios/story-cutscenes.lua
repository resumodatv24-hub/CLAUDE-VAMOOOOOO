-- Roteiro do Story Cutscenes: o caminho de um save novo pelas tres cenas, que
-- repetem ate o save ter uma estrela de Bob-omb Battlefield.
-- uso: lua testar.lua ../story-cutscenes cenarios/story-cutscenes.lua [-v]
return function(sim, Sim)
    local b = sim.base
    local m = sim.marios[0]

    -- runs until the scene has handed control back (camera, HUD, Mario idle)
    local function until_free(max)
        local started = false
        local n = sim:run(max, function(s)
            if s.cam_frozen then started = true end
            return started and not s.cam_frozen and s.hud and m.action == ACT_IDLE
        end)
        return started, n
    end

    -- after the mod each frame: when a scene first shows (HUD hidden) and the
    -- biggest one-frame move of the camera (a cut would be one huge step)
    local L = sim.globals.gLakituState
    local rec = {}
    local function rec_reset() rec.scene_at, rec.maxStep, rec.prev = nil, 0, nil end
    rec_reset()
    table.insert(sim.hooks[HOOK_MARIO_UPDATE], function()
        if rec.scene_at == nil and not sim.hud then rec.scene_at = sim.frame_n end
        local p = L.pos
        if rec.prev and sim.cam_frozen then
            rec.maxStep = math.max(rec.maxStep, math.sqrt((p.x - rec.prev.x) ^ 2 + (p.y - rec.prev.y) ^ 2 + (p.z - rec.prev.z) ^ 2))
        end
        rec.prev = { x = p.x, y = p.y, z = p.z }
    end)
    -- the game sets its camera up behind Mario when he arrives
    local function game_cam(pos, yaw)
        L.pos.x, L.pos.y, L.pos.z = pos.x - b.sins(yaw) * 800, pos.y + 300, pos.z - b.coss(yaw) * 800
        L.focus.x, L.focus.y, L.focus.z = pos.x, pos.y + 100, pos.z
    end
    local function glides(label)
        sim:check(rec.maxStep > 0 and rec.maxStep < 250, label .. ": a camera desliza, sem corte (maior passo " .. math.floor(rec.maxStep) .. ")")
    end

    print("-- 1) primeiro inicio no patio do castelo")
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE, pos = { x = -1328, y = 260, z = 4664 }, yaw = 0x8000 })
    local started, n = until_free(2000)
    sim:check(started, "cena do Lakitu comecou")
    sim:check(n ~= nil, "cena do Lakitu terminou e devolveu o controle" .. (n and (" (" .. n .. " quadros)") or ""))

    print("-- 2) porta da frente do castelo")
    sim.never_entered_castle = true   -- save novo: o jogo mostra o texto do Bowser sozinho
    local f0 = sim.frame_n
    game_cam({ x = -1024, y = 0, z = 1300 }, 0x8000)
    rec_reset()
    sim:warp(LEVEL_CASTLE, { action = ACT_WARP_DOOR_SPAWN, pos = { x = -1024, y = 0, z = 1300 }, yaw = 0x8000 })
    sim:check(rec.scene_at == f0, "a cena do Bowser comeca no mesmo quadro em que o Mario entra (quadro " .. tostring(rec.scene_at and rec.scene_at - f0 + 1) .. ")")
    sim:check(sim.cam_frozen and sim.froze_at - f0 <= 1, "a camera da cena assume no quadro seguinte, depois que o jogo a prepara")
    started, n = until_free(2000)
    sim:check(started, "cena do Bowser comecou")
    glides("Bowser")
    sim:check(n ~= nil, "cena do Bowser terminou e devolveu o controle" .. (n and (" (" .. n .. " quadros)") or ""))

    local function bob_scene(label, level, pos, objects)
        print("-- " .. label)
        local f0 = sim.frame_n
        game_cam(pos, 0x6000)
        rec_reset()
        sim:warp(level, { action = ACT_SPAWN_SPIN_AIRBORNE, pos = pos, yaw = 0x6000, objects = objects })
        sim:check(rec.scene_at == f0, "a cena comeca no mesmo quadro em que o Mario entra (quadro " .. tostring(rec.scene_at and rec.scene_at - f0 + 1) .. ")")
        sim:check(sim.cam_frozen and sim.froze_at - f0 <= 1, "a camera da cena assume no quadro seguinte")
        local sawSky, sparkBefore, hops, up, talked, talkDist = false, nil, 0, false, false, nil
        local buddy
        local done = sim:run(3000, function(s)
            if s.cam_frozen and not s:mario_visible() then sawSky = true end
            if sparkBefore == nil and s:mario_visible() and sawSky then sparkBefore = s:count_objects(E_MODEL_SPARKLES_ANIMATION) end
            -- the pink Bob-omb is the one that leaves the floor
            if not buddy then
                for _, o in ipairs(s.objects) do
                    if s.meta[o].model == E_MODEL_BOBOMB_BUDDY and o.oPosY > s.floor(o.oPosX, o.oPosZ) + 1 then buddy = o end
                end
            end
            if buddy then
                if buddy.oPosY > s.floor(buddy.oPosX, buddy.oPosZ) + 1 then up = true elseif up then up = false; hops = hops + 1 end
            end
            if s.dialog and s.dialog_texts[s.dialog.id] and not talked then
                talked = true
                if buddy then talkDist = math.sqrt((buddy.oPosX - m.pos.x) ^ 2 + (buddy.oPosZ - m.pos.z) ^ 2) end
            end
            return talked and not s.cam_frozen and m.action == ACT_IDLE
        end)
        glides(label)
        sim:check(sawSky, "a camera olha o ceu com o Mario escondido la em cima")
        sim:check((sparkBefore or 0) > 0, "o brilho aparece antes do Mario")
        sim:check(math.abs(m.pos.y - sim.floor(m.pos.x, m.pos.z)) < 1, "o Mario termina no chao")
        sim:check(hops == 2, "o Bob-omb rosa da exatamente dois pulos (deu " .. hops .. ")")
        sim:check(talked, "o Bob-omb fala o texto da cena")
        sim:check(talkDist ~= nil and talkDist <= 230, "ele para perto do Mario para falar (" .. tostring(talkDist and math.floor(talkDist)) .. ")")
        sim:check(done ~= nil, "a cena termina e devolve o controle")
    end

    bob_scene("3) Bob-omb Battlefield pelo quadro", LEVEL_BOB, { x = -6558, y = 1000, z = 6464 }, {
        { bhv = b.id_bhvBobombBuddy, model = E_MODEL_BOBOMB_BUDDY, x = -5723, y = 140, z = 6017 },
        { bhv = b.id_bhvBobombBuddy, model = E_MODEL_BOBOMB_BUDDY, x = -6250, y = 0, z = 6680 },
    })

    -- the Lakitu scene plays when the game starts: a fresh game for it
    local function fresh_game(with_star)
        local g = Sim.new()
        g.auto_a = 20
        g:load_mod(sim.mod_folder)
        if with_star then g:give_star(COURSE_BOB) end
        g:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE, pos = { x = -1328, y = 260, z = 4664 } })
        return g
    end
    local function enter_bob()
        sim:warp(LEVEL_CASTLE, { action = ACT_IDLE })
        sim:warp(LEVEL_BOB, { action = ACT_SPAWN_SPIN_AIRBORNE, pos = { x = -6558, y = 1000, z = 6464 }, yaw = 0x6000, objects = {
            { bhv = b.id_bhvBobombBuddy, model = E_MODEL_BOBOMB_BUDDY, x = -6250, y = 0, z = 6680 } } })
    end
    local function enter_castle()
        sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE })
        sim:warp(LEVEL_CASTLE, { action = ACT_WARP_DOOR_SPAWN, pos = { x = -1024, y = 0, z = 1300 }, yaw = 0x8000 })
    end

    print("-- 4) sem estrela de Bob-omb Battlefield: as tres cenas repetem")
    enter_bob()
    sim:check((until_free(3000)), "a cena do Bob-omb repete ao entrar de novo")
    enter_castle()
    sim:check((until_free(2000)), "a cena do Bowser repete ao entrar de novo")
    local g = fresh_game(false)
    g:run(60)
    sim:check(g.cam_frozen, "a cena do Lakitu repete ao abrir o jogo de novo")

    print("-- 4b) Bob-omb Battlefield vindo de outra fase (nao do castelo)")
    sim:warp(LEVEL_WF, { action = ACT_IDLE })
    sim:warp(LEVEL_BOB, { action = ACT_SPAWN_SPIN_AIRBORNE, pos = { x = -6558, y = 1000, z = 6464 }, yaw = 0x6000, objects = {
        { bhv = b.id_bhvBobombBuddy, model = E_MODEL_BOBOMB_BUDDY, x = -6250, y = 0, z = 6680 } } })
    sim:check((until_free(3000)), "a cena do Bob-omb tambem acontece")
    sim:warp(LEVEL_BOB, { action = ACT_IDLE, act = 2 })   -- the same level again (new act)
    sim:run(60)
    sim:check(not sim.cam_frozen, "recarregar a mesma fase (outra missao) nao repete a cena")

    print("-- 5) com o PersonalizedCopy: a porta leva a BOB-OMB MEADOW (sem Bob-omb rosa)")
    local meadow = b.level_register("level_pc_meadow_entry", COURSE_NONE, "BOB-OMB MEADOW", "meadow", 28000, 0x28, 0x28, 0x28)
    sim:warp(LEVEL_CASTLE, { action = ACT_IDLE })
    bob_scene("5) BOB-OMB MEADOW", meadow, { x = -3000, y = 500, z = 3000 }, {
        { bhv = b.id_bhvBobomb, model = E_MODEL_BLACK_BOBOMB, x = -1200, y = 69, z = 2600 },
    })

    print("-- 5b) depois de pegar uma estrela de Bob-omb Battlefield: nenhuma cena")
    sim:give_star(COURSE_BOB)
    enter_bob()
    sim:run(120)
    sim:check(not sim.cam_frozen and m.action == ACT_IDLE, "a cena do Bob-omb nao acontece mais")
    enter_castle()
    sim:run(120)
    sim:check(not sim.cam_frozen and m.action == ACT_IDLE, "a cena do Bowser nao acontece mais")
    g = fresh_game(true)
    g:run(120)
    sim:check(not g.cam_frozen, "a cena do Lakitu nao acontece mais")
    sim:warp(LEVEL_CASTLE, { action = ACT_IDLE })
    sim:warp(meadow, { action = ACT_SPAWN_SPIN_AIRBORNE, pos = { x = -3000, y = 500, z = 3000 } })
    sim:run(120)
    sim:check(not sim.cam_frozen, "nem na BOB-OMB MEADOW")

    print("-- 6) sair no meio de cada cena (morte / troca de fase), em outro save")
    sim.save_slot = 2
    local function interrupted(label, frames, s)
        s = s or sim
        local mm = s.marios[0]
        s:run(frames)
        local mid = s.cam_frozen
        local errors = #s.errors
        s:warp(LEVEL_WF, { action = ACT_IDLE })   -- anywhere unrelated
        s:run(5)
        sim:check(mid, label .. ": estava no meio da cena")
        sim:check(not s.cam_frozen and s.hud and mm.action ~= s.mod_env.ACT_PC_STORY, label .. ": camera, HUD e controle voltam")
        sim:check(#s.errors == errors, label .. ": nenhum erro ao desfazer a cena")
    end
    interrupted("Lakitu", 330, fresh_game(false))
    sim.never_entered_castle = true
    enter_castle()   -- the scene is "courtyard -> castle"
    interrupted("Bowser", 130)
    enter_bob()
    interrupted("Bob-omb", 300)

    print("-- 7) soltar o Chain Chomp: o Mario da tchau junto com a cena original")
    local chomp
    sim:give_star(COURSE_BOB)   -- the arrival scene is over by the time the Chain Chomp is freed
    local function chomp_level()
        sim:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = 1000, y = 0, z = 1000 }, objects = {
            { bhv = b.id_bhvChainChomp, model = E_MODEL_CHAIN_CHOMP, x = 1300, y = 0, z = 1300, ref = function(o) chomp = o end } } })
    end
    chomp_level()
    -- the game's own release scene: Mario in its NPC-dialog action (state 8 once
    -- turned to it), the camera in its cutscene
    b.set_mario_action(m, ACT_READING_NPC_DIALOG, 2)
    m.area.camera.cutscene = CUTSCENE_STAR_SPAWN
    chomp.oChainChompReleaseStatus = CHAIN_CHOMP_RELEASED_LUNGE_AROUND
    sim.meta[m].anim = CHAR_ANIM_FIRST_PERSON
    sim:run(3)
    sim:check(sim.meta[m].anim == CHAR_ANIM_FIRST_PERSON, "enquanto ele vira para o Chain Chomp, a animacao e a do jogo")
    m.actionState = 8
    local waving, frames, facing = true, 0, true
    -- it lunges about and jumps away: each status puts it somewhere else
    local spots = { { 1300, 1300 }, { 600, 1400 }, { 1500, 400 }, { 200, 200 } }
    for i, st in ipairs({ CHAIN_CHOMP_RELEASED_LUNGE_AROUND, CHAIN_CHOMP_RELEASED_BREAK_GATE, CHAIN_CHOMP_RELEASED_JUMP_AWAY,
                          CHAIN_CHOMP_RELEASED_END_CUTSCENE }) do
        chomp.oChainChompReleaseStatus = st
        chomp.oPosX, chomp.oPosZ = spots[i][1], spots[i][2]
        for _ = 1, 20 do
            sim:run(1)
            frames = frames + 1
            if sim.meta[m].anim ~= CHAR_ANIM_CREDITS_WAVING or m.action ~= ACT_READING_NPC_DIALOG or sim.cam_frozen then waving = false end
        end
        local want = b.atan2s(chomp.oPosZ - m.pos.z, chomp.oPosX - m.pos.x)
        local off = math.abs((m.faceAngle.y - want + 0x8000) % 0x10000 - 0x8000)
        if off > 0x100 or m.marioObj.header.gfx.angle.y ~= m.faceAngle.y then facing = false end
    end
    sim:check(facing, "o Mario fica virado para o Chain Chomp enquanto ele pula e vai embora")
    sim:check(waving, "da tchau durante toda a cena original (" .. frames .. " quadros), sem mexer na camera nem no controle")
    b.set_mario_action(m, ACT_IDLE, 0)
    m.area.camera.cutscene = 0
    sim.meta[m].anim = CHAR_ANIM_IDLE_HEAD_LEFT
    sim:run(30)
    sim:check(sim.meta[m].anim == CHAR_ANIM_IDLE_HEAD_LEFT and not sim.cam_frozen and m.action == ACT_IDLE,
        "quando a cena do jogo acaba, o jogo volta ao normal (sem cena extra)")
    -- released without the game's scene (another player, or on joining): no wave
    chomp_level()
    chomp.oChainChompReleaseStatus = CHAIN_CHOMP_RELEASED_END_CUTSCENE
    sim.meta[m].anim = CHAR_ANIM_IDLE_HEAD_LEFT
    sim:run(60)
    sim:check(sim.meta[m].anim ~= CHAR_ANIM_CREDITS_WAVING and not sim.cam_frozen, "sem a cena original (outro jogador soltou), nada de tchau")

    print("-- 8) /teste: comeca o final do proprio jogo, sem mexer no save")
    local teste = sim.chat_commands and sim.chat_commands.teste
    sim:check(teste ~= nil, "o comando /teste existe")
    local function warps() return #(sim.trigger_warps or {}) end
    local function stars() local n = 0; for _, v in pairs(sim.stars or {}) do n = n + v end; return n end
    local stars0 = stars()
    sim:warp(LEVEL_WF, { action = ACT_IDLE })
    local w0 = warps()
    teste("")
    teste("")   -- typed twice before it starts
    sim:run(2)
    sim:check(warps() == w0 + 1 and sim.trigger_warps[warps()] == WARP_OP_CREDITS_START,
        "pede o mesmo warp do final que a Grande Estrela pede, uma vez so")
    -- the game then lands Mario in castle grounds, falling in its ending action
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_END_PEACH_CUTSCENE, act = 99, pos = { x = -128, y = 8000, z = 0 } })
    local w1 = warps()
    teste("")
    sim:run(5)
    sim:check(warps() == w1, "durante o final, /teste nao comeca outro")
    sim:check(not sim.cam_frozen and sim.hud, "nenhuma cena do mod entra no final")
    sim.save_slot = 3   -- a save with no Bob-omb Battlefield star: the arrival scene would play
    sim:warp(LEVEL_BOB, { action = ACT_CREDITS_CUTSCENE, act = 99 })   -- the credits fly over Bob-omb Battlefield
    sim:run(30)
    sim:check(not sim.cam_frozen, "nos creditos a cena da Bob-omb nao toca")
    -- dead: waits until Mario is back
    sim:warp(LEVEL_WF, { action = ACT_IDLE })
    w1 = warps()
    m.health = 0xFF
    teste("")
    sim:run(5)
    sim:check(warps() == w1, "com o Mario morto, espera")
    m.health = 0x880
    sim:run(2)
    sim:check(warps() == w1 + 1, "quando ele volta, o final comeca")
    sim:check(stars() == stars0, "nenhuma estrela ou progresso no save")
    -- lvl_set_current_level asks HOOK_USE_ACT_SELECT before each level of the credits
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_END_PEACH_CUTSCENE, act = 99 })
    local r = sim:_fire(HOOK_USE_ACT_SELECT, LEVEL_BOB)
    sim:check(r[1] == false, "nos creditos o jogo nao para na tela de missoes da Bob-omb")
    sim:warp(LEVEL_CASTLE, { action = ACT_IDLE })
    r = sim:_fire(HOOK_USE_ACT_SELECT, LEVEL_BOB)
    sim:check(r[1] == nil, "fora do final a tela de missoes fica como no jogo")

    -- 9: final, parte 2: o Mario chega voando. O simulador nao tem a acao do
    -- final; aqui fica uma copia da queda e da aterrissagem do jogo
    -- (end_peach_cutscene_mario_falling/_landing em mario_actions_cutscene.c,
    -- perform_air_step e apply_gravity em mario_step.c), com o hook antes do passo.
    local land, endStar
    sim.actions[ACT_END_PEACH_CUTSCENE] = function(m)
        m.floorHeight = sim.floor(m.pos.x, m.pos.z, m.pos.y)
        if m.actionArg == 1 then   -- _mario_landing: at the animation's end, the big star in front of the window
            b.set_character_animation(m, CHAR_ANIM_GENERAL_LAND)
            if b.is_anim_at_end(m) ~= 0 then
                m.capTimer = 60
                endStar = sim.new_object(id_bhvStaticObject, E_MODEL_STAR)
                endStar.oPosX, endStar.oPosY, endStar.oPosZ = 0, 2528, -1800
                b.obj_scale(endStar, 3.0)
                sim.objects[#sim.objects + 1] = endStar
                m.actionArg, m.actionState, m.actionTimer = 2, 0, 0   -- advance_cutscene_step
            end
            return
        elseif m.actionArg == 2 then   -- _summon_jumbo_star: hand up, the star spins, 255 frames
            b.set_character_animation(m, m.actionState == 0 and CHAR_ANIM_CREDITS_RAISE_HAND or CHAR_ANIM_CREDITS_LOWER_HAND)
            if endStar then endStar.oFaceAngleYaw = endStar.oFaceAngleYaw + 0x400 end
            if m.actionTimer == 255 then m.actionArg, m.actionState, m.actionTimer = 3, 0, 0 end
            return
        elseif m.actionArg == 3 then   -- _spawn_peach: flash, the star goes at 40 (Peach comes)
            if m.actionTimer == 40 and endStar then endStar.activeFlags = ACTIVE_FLAG_DEACTIVATED end
            return
        elseif m.actionArg ~= 0 then
            return
        end
        m.flags = m.flags | MARIO_WING_CAP | MARIO_CAP_ON_HEAD
        b.set_character_animation(m, CHAR_ANIM_GENERAL_FALL)
        m.forwardVel, m.vel.x, m.vel.z = 0, 0, 0
        local r = sim:_fire(HOOK_BEFORE_PHYS_STEP, m, STEP_TYPE_AIR, 0)
        local res = type(r[1]) == "number" and r[1] or nil
        if res == nil then
            m.pos.x, m.pos.y, m.pos.z = m.pos.x + m.vel.x, m.pos.y + m.vel.y, m.pos.z + m.vel.z
            local fy = sim.floor(m.pos.x, m.pos.z, m.pos.y)
            res = AIR_STEP_NONE
            if m.pos.y <= fy then m.pos.y, res = fy, AIR_STEP_LANDED end
            local g = m.marioObj.header.gfx.pos   -- perform_air_step ends moving the model to Mario
            g.x, g.y, g.z = m.pos.x, m.pos.y, m.pos.z
            if m.vel.y < 0 then   -- asa e A apertado: plana a -37.5
                m.vel.y = m.vel.y - 2
                if m.vel.y < -37.5 then m.vel.y = math.min(m.vel.y + 4, -37.5) end
            else
                m.vel.y = m.vel.y - 4
            end
        end
        if res == AIR_STEP_LANDED then
            land = { frame = sim.frame_n, x = m.pos.x, z = m.pos.z }
            m.actionArg = 1
        end
    end
    local YAW = -0x8000   -- level_update.c: 0x100 * marioAngle (-128) da entrada dos creditos: de frente para o castelo
    local function ending(f)
        land = nil
        local f0 = sim.frame_n
        sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_END_PEACH_CUTSCENE, act = 99, yaw = YAW,
            pos = { x = 0, y = 8000, z = 0 }, sync_delay = 0 })   -- every frame of the fall counted here
        local n = 0
        while land == nil and n < 600 do
            sim:run(1)
            n = n + 1
            if f then f(n) end
        end
        return land and land.frame - f0
    end
    -- the game's own fall, without the mod's step
    local saved = sim.hooks[HOOK_BEFORE_PHYS_STEP]
    sim.hooks[HOOK_BEFORE_PHYS_STEP] = {}
    local nativeFrames = ending()
    sim.hooks[HOOK_BEFORE_PHYS_STEP] = saved
    -- with the mod
    local first, cont, closer, nose, facing, lastD, lastP = nil, true, true, true, true, nil, nil
    local flewFrames, seen = 0, true
    local modFrames = ending(function(n)
        local p = m.pos
        local d = math.sqrt(p.x * p.x + p.z * p.z)
        local gfx = m.marioObj.header.gfx.angle
        if n == 1 then
            first = { d = d, h = p.y - m.floorHeight, anim = sim.meta[m].anim, wings = (m.flags & MARIO_WING_CAP) ~= 0 }
        elseif lastP then
            if math.abs(p.x - lastP.x) + math.abs(p.y - lastP.y) + math.abs(p.z - lastP.z) > 150 then cont = false end
        end
        if sim.meta[m].anim == CHAR_ANIM_WING_CAP_FLY then
            flewFrames = flewFrames + 1
            if lastD and d > lastD + 0.01 then closer = false end
            if gfx.x < 0 or gfx.x > 0x1C00 then nose = false end
            local g = m.marioObj.header.gfx.pos
            if math.abs(g.x - p.x) + math.abs(g.y - p.y) + math.abs(g.z - p.z) > 0.01 then seen = false end
            if m.faceAngle.y ~= YAW then facing = false end
        elseif m.actionArg == 0 and n > 1 and gfx.x ~= 0 then
            nose = false   -- after the glide, upright again
        end
        lastD, lastP = d, { x = p.x, y = p.y, z = p.z }
    end)
    sim:check(first and first.d > 3000 and first.h > 2000 and first.anim == CHAR_ANIM_WING_CAP_FLY and first.wings,
        "o final comeca com o Mario voando de longe, com a asa, no ceu")
    sim:check(cont, "o voo e continuo: nada de teleporte durante a chegada")
    sim:check(seen, "o modelo do Mario acompanha o voo (a camera mostra ele, nao um ponto vazio)")
    sim:check(closer and facing and flewFrames > 60, "ele chega cada vez mais perto do castelo, de frente para onde vai")
    sim:check(nose, "corpo inclinado no voo (bico para baixo) e reto depois")
    sim:check(land and math.abs(land.x) < 1 and math.abs(land.z) < 1, "aterrissa no mesmo lugar que o jogo")
    sim:check(nativeFrames and modFrames and math.abs(modFrames - nativeFrames) <= 3,
        string.format("aterrissa no mesmo tempo que o jogo (as cameras do final contam quadros): %s x %s",
            tostring(modFrames), tostring(nativeFrames)))
    -- no floor under the path: the game's own fall (no floor kills Mario)
    local floor0 = sim.floor
    sim.floor = function(x, z, y) if x * x + z * z > 1000 * 1000 then return -11000 end return floor0(x, z, y) end
    local flew = false
    ending(function() if sim.meta[m].anim == CHAR_ANIM_WING_CAP_FLY or m.pos.x ~= 0 then flew = true end end)
    sim.floor = floor0
    sim:check(not flew and land ~= nil, "sem chao no caminho, cai reto como no jogo")

    -- 10: final, parte 3: a estrela sai da mao do Mario e voa ate o vitral
    endStar = nil
    ending()
    local DEST = { x = 0, y = 2528, z = -1800 }
    local first, smooth, arrivedAt, arrivedScale, stays, lastS, gone = nil, true, nil, nil, true, nil, false
    local yaw = {}
    for _ = 1, 700 do
        sim:run(1)
        local o = endStar
        if m.actionArg == 2 and o then
            local d = math.sqrt((o.oPosX - DEST.x) ^ 2 + (o.oPosY - DEST.y) ^ 2 + (o.oPosZ - DEST.z) ^ 2)
            if first == nil then
                first = { d = math.sqrt((o.oPosX - m.pos.x) ^ 2 + (o.oPosZ - m.pos.z) ^ 2), h = o.oPosY - m.pos.y,
                          s = o.header.gfx.scale.x }
            end
            if lastS and math.abs(o.oPosX - lastS.x) + math.abs(o.oPosY - lastS.y) + math.abs(o.oPosZ - lastS.z) > 120 then smooth = false end
            if arrivedAt == nil and d < 1 then arrivedAt, arrivedScale = m.actionTimer, o.header.gfx.scale.x end
            if arrivedAt and d >= 1 then stays = false end
            yaw[m.actionTimer] = o.oFaceAngleYaw
            lastS = { x = o.oPosX, y = o.oPosY, z = o.oPosZ }
        end
        if m.actionArg == 3 and m.actionTimer > 41 then gone = o ~= nil and sim.meta[o].freed == true break end   -- the sim frees it at the frame's end
    end
    sim:check(first and first.d < 100 and first.h > 100 and first.h < 300 and first.s < 0.2,
        "a estrela nasce pequena na mao levantada do Mario (nunca aparece antes no vitral)")
    sim:check(smooth, "ela voa sem pulos ate o vitral")
    sim:check(arrivedAt and arrivedAt <= 200 and stays and math.abs(arrivedScale - 3) < 0.01,
        "chega ao lugar do jogo em frente ao vitral, no tamanho do jogo, antes do clarao, e fica la")
    local function spin(t) return yaw[t] and yaw[t - 1] and yaw[t] - yaw[t - 1] end
    sim:check(spin(190) and spin(250) and spin(190) >= 0x400 and spin(250) > spin(190),
        string.format("no vitral gira cada vez mais rapido ate o clarao (%s -> %s por quadro)", tostring(spin(190)), tostring(spin(250))))
    sim:check(gone, "no clarao o jogo tira a estrela e poe a Peach, como antes")
    sim.actions[ACT_END_PEACH_CUTSCENE] = nil
end
