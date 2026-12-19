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

    print("-- 1) primeiro inicio no patio do castelo")
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE, pos = { x = -1328, y = 260, z = 4664 }, yaw = 0x8000 })
    local started, n = until_free(2000)
    sim:check(started, "cena do Lakitu comecou")
    sim:check(n ~= nil, "cena do Lakitu terminou e devolveu o controle" .. (n and (" (" .. n .. " quadros)") or ""))

    print("-- 2) porta da frente do castelo")
    sim.never_entered_castle = true   -- save novo: o jogo mostra o texto do Bowser sozinho
    local f0 = sim.frame_n
    sim:warp(LEVEL_CASTLE, { action = ACT_WARP_DOOR_SPAWN, pos = { x = -1024, y = 0, z = 1300 }, yaw = 0x8000 })
    sim:check(sim.cam_frozen and sim.froze_at - f0 <= 1, "a cena do Bowser comeca assim que o Mario entra (quadro " .. tostring(sim.froze_at and sim.froze_at - f0 + 1) .. ")")
    started, n = until_free(2000)
    sim:check(started, "cena do Bowser comecou")
    sim:check(n ~= nil, "cena do Bowser terminou e devolveu o controle" .. (n and (" (" .. n .. " quadros)") or ""))

    local function bob_scene(label, level, pos, objects)
        print("-- " .. label)
        local f0 = sim.frame_n
        sim:warp(level, { action = ACT_SPAWN_SPIN_AIRBORNE, pos = pos, yaw = 0x6000, objects = objects })
        sim:check(sim.cam_frozen and sim.froze_at - f0 <= 1, "a cena comeca assim que o Mario entra (quadro " .. tostring(sim.froze_at and sim.froze_at - f0 + 1) .. ")")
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

    print("-- 7) soltar o Chain Chomp: depois da cena original, o Mario da tchau")
    local chomp
    sim:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = 1000, y = 0, z = 1000 }, objects = {
        { bhv = b.id_bhvChainChomp, model = E_MODEL_CHAIN_CHOMP, x = 1300, y = 0, z = 1300, ref = function(o) chomp = o end } } })
    -- the game's own release scene: Mario in its NPC-dialog action, the camera in its cutscene
    m.action = ACT_READING_NPC_DIALOG
    m.area.camera.cutscene = CUTSCENE_STAR_SPAWN
    for _, s in ipairs({ CHAIN_CHOMP_RELEASED_LUNGE_AROUND, CHAIN_CHOMP_RELEASED_BREAK_GATE, CHAIN_CHOMP_RELEASED_JUMP_AWAY,
                         CHAIN_CHOMP_RELEASED_END_CUTSCENE }) do
        chomp.oChainChompReleaseStatus = s
        sim:run(20)
    end
    sim:check(not sim.cam_frozen, "espera o Mario sair da cena original")
    m.action = ACT_IDLE
    sim:run(5)
    sim:check(not sim.cam_frozen, "espera a camera da cena original voltar")
    m.area.camera.cutscene = 0
    local waved = false
    local done = sim:run(300, function(s)
        if s.meta[m].anim == CHAR_ANIM_CREDITS_WAVING then waved = true end
        return waved and not s.cam_frozen and m.action == ACT_IDLE
    end)
    sim:check(waved, "a camera vira para o Mario e ele da tchau")
    sim:check(done ~= nil, "a cena termina e devolve o controle")
    -- released without the game's scene (another player, or on joining): no wave
    sim:warp(LEVEL_BOB, { action = ACT_IDLE, pos = { x = 1000, y = 0, z = 1000 }, objects = {
        { bhv = b.id_bhvChainChomp, model = E_MODEL_CHAIN_CHOMP, x = 1300, y = 0, z = 1300, ref = function(o) chomp = o end } } })
    chomp.oChainChompReleaseStatus = CHAIN_CHOMP_RELEASED_END_CUTSCENE
    sim:run(60)
    sim:check(not sim.cam_frozen, "sem a cena original (outro jogador soltou), nada de tchau")
end
