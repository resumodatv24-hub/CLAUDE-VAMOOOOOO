-- Roteiro do Bloppers Studio: painel, cubos, HUD, expressoes e as 209 animacoes nos 3 modos.
-- uso: lua testar.lua ../bloppers-studio cenarios/bloppers-studio.lua [-v]
local here = debug.getinfo(1, "S").source:match("^@(.*[/\\])") or "./"

return function(sim, Sim)
    local b, m, m1 = sim.base, sim.marios[0], sim.marios[1]
    local c, info = m.controller, m.marioObj.header.gfx.animInfo
    local ANIMS = dofile(here .. "../anims_v1.5.1.lua")

    ------------------------------------------------------------------ o jogo, so nas partes que o mod usa
    -- texturas: os .tex da pasta do mod, no formato do DynOS (tipo 2, nome, tamanho, PNG)
    local bad_tex = {}
    b.get_texture_info = function(name)
        local f = io.open(sim.mod_folder .. "/textures/" .. name .. ".tex", "rb")
        if not f then return nil end
        local d = f:read("a") f:close()
        local len = d:byte(2)
        local size, at = string.unpack("<i4", d, 3 + len)
        local png = d:sub(at)
        local w, h = string.unpack(">I4I4", png, 17)
        if d:byte(1) ~= 2 or d:sub(3, 2 + len) ~= name or #png ~= size or png:sub(1, 8) ~= "\137PNG\r\n\26\n"
            or w & (w - 1) ~= 0 or h & (h - 1) ~= 0 or w ~= h then bad_tex[#bad_tex + 1] = name end
        return { name = name, width = w, height = h, texture = name, format = 0, size = 3 }
    end
    local over = {}
    b.texture_override_set = function(slot, t) over[slot] = t.name end
    b.texture_override_reset = function(slot) over[slot] = nil end
    -- animacao: mario_set_animation_internal, set_anim_to_frame e geo_update_animation_frame
    local cobj = {}
    for id, a in pairs(ANIMS) do
        cobj[id] = sim.new_cobject("LOT_ANIMATION", { flags = a[1], startFrame = a[2], loopStart = a[3], loopEnd = a[4] })
    end
    local function backward() return ANIMS[info.animID][1] & ANIM_FLAG_BACKWARD ~= 0 end
    b.set_character_animation = function(mm, id)
        if info.animID ~= id then
            info.animID, info.curAnim = id, cobj[id]
            info.animFrameAccelAssist = (ANIMS[id][2] << 16) + (backward() and 0x10000 or -0x10000)
            info.animFrame = info.animFrameAccelAssist // 0x10000
        end
        info.animAccel = 0x10000
        return info.animFrame
    end
    b.set_anim_to_frame = function(mm, f) info.animFrameAccelAssist = (f << 16) + (backward() and 0x10000 or -0x10000) end
    local function geo()
        local a = ANIMS[info.animID]
        if not a then return end
        local flags, _, lo, hi = table.unpack(a)
        local v
        if backward() then
            v = info.animFrameAccelAssist - info.animAccel
            if v // 0x10000 < lo then v = (flags & ANIM_FLAG_NOLOOP ~= 0 and lo or hi - 1) << 16 end
        else
            v = info.animFrameAccelAssist + info.animAccel
            if v // 0x10000 >= hi then v = (flags & ANIM_FLAG_NOLOOP ~= 0 and hi - 1 or lo) << 16 end
        end
        info.animFrameAccelAssist, info.animFrame = v, v // 0x10000
    end
    -- texto: guarda o que foi escrito e se passou da borda do painel
    local shown, overflow = {}, {}
    b.djui_hud_measure_text = function(s) return #s * 14, 32 end
    b.djui_hud_print_text = function(s, x, y, sx) shown[#shown + 1] = s if x + #s * 14 * sx > 8 + 190 + 0.01 then overflow[#overflow + 1] = s end end
    local node
    local warp = b.warp_to_warpnode
    b.warp_to_warpnode = function(l, a, act, n) node = n return warp(l, a, act, n) end

    ------------------------------------------------------------------ o jogador
    local seen   -- o que o Mario recebeu do controle depois do mod
    local function frame(buttons, sx, sy)
        c.buttonDown, c.buttonPressed = buttons or 0, buttons or 0
        c.stickX, c.stickY, c.stickMag = sx or 0, sy or 0, (sx or sy) and 64 or 0
        sim:frame()
        seen = { down = c.buttonDown, pressed = c.buttonPressed, mag = c.stickMag }
        geo()
        shown = {}
        sim:_fire(HOOK_ON_HUD_RENDER)
    end
    local tab, row, ROWS = 1, 0, { 4, 2, 3, 7 }   -- onde o cursor do painel deve estar
    local function tap(btn, times)
        for _ = 1, times or 1 do
            frame(btn) frame()
            if btn == U_JPAD then row = (row - 1) % (ROWS[tab] + 1) elseif btn == D_JPAD then row = (row + 1) % (ROWS[tab] + 1) end
        end
    end
    local function has(s) for _, t in ipairs(shown) do if t:find(s, 1, true) then return true end end return false end
    local function slash(msg) sim.chat_commands.menu(msg or "") frame() end
    local function open_at(t, r)
        if not has("BLOPPERS STUDIO") then slash() end
        tap(U_JPAD, row)
        tap(R_JPAD, (t - tab) % 4)
        tab = t
        tap(D_JPAD, r)
    end
    local function close() if has("BLOPPERS STUDIO") then slash() end end
    local function settle() sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE }) m.waterLevel, m.health = -11000, 0x880 frame() end

    settle()
    ------------------------------------------------------------------ 1. painel
    sim:check(not has("BLOPPERS"), "painel comeca fechado")
    slash()
    sim:check(has("BLOPPERS STUDIO"), "/menu abre o painel")
    local n = 0
    for _, t in ipairs(shown) do if t == "BLOPPERS STUDIO" then n = n + 1 end end
    sim:check(n == 1, "um painel so")
    slash()
    sim:check(not has("BLOPPERS"), "/menu de novo fecha")
    slash()
    frame(A_BUTTON | Z_TRIG | L_CBUTTONS, 64, 0)
    sim:check(seen.down == L_CBUTTONS and seen.pressed == L_CBUTTONS and seen.mag == 0, "aberto: o Mario nao recebe A, Z nem direcional; a camera (C) continua")
    frame()
    tab = 2     -- o direcional para o lado trocou de aba
    tap(B_BUTTON)
    sim:check(not has("BLOPPERS"), "B fecha")
    frame(A_BUTTON, 64, 0)
    sim:check(seen.down == A_BUTTON and seen.mag == 64, "fechado: o controle volta ao Mario")
    c.buttonDown = 0
    sim.chat_commands.menu("")
    frame(B_BUTTON)
    sim:check(has("BLOPPERS STUDIO"), "botao que ja estava apertado ao abrir nao conta")
    frame()
    tap(B_BUTTON)

    ------------------------------------------------------------------ 2. cubos 
    for i, want in ipairs({ 0x0A, 0x0B, 0x0C }) do
        node = nil
        open_at(1, i)
        tap(A_BUTTON)
        frame()
        local lv = sim.custom_levels[sim.netplayers[0].currLevelNum]
        sim:check(node == want and lv and lv.scriptEntryName == "level_bloppers_studio_entry", ("cubo %d: vai para a fase do estudio, ponto 0x%02X"):format(i, want))
        close()
    end
    sim:check(io.open(sim.mod_folder .. "/levels/level_bloppers_studio_entry.lvl", "rb") ~= nil, "a fase compilada esta na pasta levels com o nome registrado")
    sim:check(m.marioObj.header.gfx.shadowInvisible == true, "no estudio a sombra comeca escondida (nao suja o chroma)")

    ------------------------------------------------------------------ 3. HUD e sombra
    open_at(2, 1)
    tap(A_BUTTON)
    sim:check(b.hud_is_hidden() and has("BLOPPERS STUDIO"), "HUD do jogo some e o painel continua")
    tap(A_BUTTON)
    sim:check(not b.hud_is_hidden(), "HUD do jogo volta")
    tap(A_BUTTON)
    tap(D_JPAD)
    tap(A_BUTTON)
    sim:check(m.marioObj.header.gfx.shadowInvisible == false, "sombra pode ser mostrada")
    close()
    open_at(1, 4)
    tap(A_BUTTON)   -- sair do estudio
    close()
    sim:warp(LEVEL_CASTLE_GROUNDS, { action = ACT_IDLE })
    frame()
    sim:check(not b.hud_is_hidden(), "saiu do estudio: o HUD volta sozinho")

    ------------------------------------------------------------------ 4. expressoes
    settle()
    open_at(3, 1)
    local names, blinkers, wrong = {}, 0, 0
    for _ = 1, 21 do
        tap(R_JPAD)
        for _, t in ipairs(shown) do local e = t:match("^< (.+) %(%d+/22%) >$") if e then names[#names + 1] = e end end
        local states = {}
        for f = 0, 63 do b.get_global_timer = function() return f end m1.marioBodyState.eyeState = 0 m.marioBodyState.eyeState = 0
            sim:_fire(HOOK_MARIO_UPDATE, m) sim:_fire(HOOK_MARIO_UPDATE, m1)
            states[m.marioBodyState.eyeState] = true
            if m1.marioBodyState.eyeState ~= 0 then wrong = wrong + 1 end
        end
        if not states[MARIO_EYES_LOOK_UP] then wrong = wrong + 1 end
        if states[MARIO_EYES_LOOK_DOWN] and states[MARIO_EYES_LOOK_LEFT] then blinkers = blinkers + 1 end
    end
    sim:check(#names == 21 and names[1] == "Happy" and names[21] == "No Eyes", "21 expressoes na lista")
    sim:check(blinkers == 4, "as 4 que tem olho fechado diferente piscam (" .. blinkers .. ")")
    sim:check(wrong == 0, "aplicada no seu Mario, e nunca no do outro jogador")
    sim:check(over.mario_texture_eyes_up == "bs_eye_none" and not over.mario_texture_eyes_front and not over.mario_texture_eyes_dead, "so troca texturas de olho que o jogo nao usa")
    tap(R_JPAD)
    m.marioBodyState.eyeState = 0
    sim:_fire(HOOK_MARIO_UPDATE, m)
    sim:check(has("Default (1/22)") and m.marioBodyState.eyeState == 0, "Default: olhos normais do jogo")
    tap(D_JPAD)
    tap(R_JPAD)
    sim:check(over.mario_texture_mustache == "bs_mouth_line", "boca: linha")
    tap(R_JPAD)
    sim:check(over.mario_texture_mustache == "bs_no_stache", "boca: sem bigode")
    tap(R_JPAD)
    sim:check(over.mario_texture_mustache == nil, "boca: bigode normal de volta")
    sim:check(#bad_tex == 0, "todas as texturas usadas sao validas para o jogo " .. table.concat(bad_tex, " "))
    tap(U_JPAD)
    -- imagem que falta: avisa e fica no olho normal
    local real = b.get_texture_info
    b.get_texture_info = function() return nil end
    tap(R_JPAD)
    m.marioBodyState.eyeState = 0
    sim:_fire(HOOK_MARIO_UPDATE, m)
    sim:check(has("Image missing: Happy") and m.marioBodyState.eyeState == 0, "imagem faltando: avisa e usa o olho normal")
    b.get_texture_info = real
    tap(R_JPAD)     -- Sad
    m.character = sim.new_cobject("LOT_CHARACTER", { type = CT_WARIO })
    m.marioBodyState.eyeState = 0
    sim:_fire(HOOK_MARIO_UPDATE, m)
    sim:check(m.marioBodyState.eyeState == 0, "Wario: olhos normais (as texturas dele sao outras)")
    m.character = sim.new_cobject("LOT_CHARACTER", { type = CT_MARIO })
    close()

    ------------------------------------------------------------------ 5. animacoes: as 209, nos 3 modos
    local groups = sim.mod_env.require("scripts/anim_list")
    local ids, dup = {}, 0
    for _, g in ipairs(groups) do for _, a in ipairs(g.anims) do if ids[a[1]] then dup = dup + 1 end ids[a[1]] = a[2] end end
    local count = 0
    for id = 0, CHAR_ANIM_MAX - 1 do if ids[id] then count = count + 1 end end
    sim:check(count == 209 and dup == 0, "a lista tem as 209 animacoes, sem repetir")

    local poses = sim.mod_env.require("scripts/poses")
    local POSE = sim.mod_env.ACT_BLOPPERS_POSE
    local function ends(id)
        local fl, st, lo, hi = table.unpack(ANIMS[id])
        if fl & ANIM_FLAG_BACKWARD ~= 0 then return st, lo end
        if st >= hi - 1 then st = lo end
        return st, hi - 1
    end
    local fail = { once = {}, loop = {}, hold = {} }
    for id = 0, 208 do
        local first, last = ends(id)
        local len = math.abs(last - first) + 1
        -- uma vez: do primeiro ao ultimo quadro, sem pular, e volta a ficar parado
        settle()
        poses.play(id, poses.ONCE)
        local frames = {}
        for _ = 1, len + 5 do
            frame()
            if m.action ~= POSE then break end
            frames[#frames + 1] = info.animFrame
        end
        if m.action ~= ACT_IDLE or #frames ~= len or frames[1] ~= first or frames[#frames] ~= last then fail.once[#fail.once + 1] = id end
        -- repetindo: passa pelo fim 3 vezes e nunca sai
        settle()
        poses.play(id, poses.LOOP)
        local laps, stuck = 0, 0
        local before
        for _ = 1, len * 3 + ANIMS[id][4] * 3 + 3 do
            frame()
            if info.animFrame == last then laps = laps + 1 end
            stuck = before == info.animFrame and stuck + 1 or 0
            before = info.animFrame
        end
        if m.action ~= POSE or laps < 3 or (len > 1 and stuck > 0) then fail.loop[#fail.loop + 1] = id end
        -- parada no fim: chega ao ultimo quadro e nao sai mais dele
        settle()
        poses.play(id, poses.HOLD)
        for _ = 1, len do frame() end
        local ok = info.animFrame == last
        for _ = 1, 100 do frame() ok = ok and info.animFrame == last end
        if not ok or m.action ~= POSE then fail.hold[#fail.hold + 1] = id end
    end
    sim:check(#fail.once == 0, "Play once: as 209 tocam inteiras uma vez e o Mario volta a ficar parado " .. table.concat(fail.once, " "))
    sim:check(#fail.loop == 0, "Loop: as 209 repetem sem parar nem travar quadro " .. table.concat(fail.loop, " "))
    sim:check(#fail.hold == 0, "Hold: as 209 param no ultimo quadro exato e ficam 100 quadros nele " .. table.concat(fail.hold, " "))

    ------------------------------------------------------------------ 6. animacoes pelo painel
    settle()
    open_at(4, 4)                    -- Loop forever
    tap(A_BUTTON)
    sim:check(poses.mode() == poses.LOOP and has("Now: Loop"), "painel: Loop toca e o estado aparece")
    local id = m.actionArg & 0xFFFF
    tap(U_JPAD, 2)                   -- Animation
    tap(R_JPAD)
    sim:check(poses.mode() == poses.LOOP and (m.actionArg & 0xFFFF) ~= id, "escolher outra durante o Loop ja mostra a nova")
    -- segurar para o lado corre a lista
    tap(U_JPAD) tap(R_JPAD) tap(D_JPAD)     -- grupo 2, animacao 1
    for _ = 1, 40 do frame(R_JPAD) end
    frame()
    sim:check((m.actionArg & 0xFFFF) == groups[2].anims[(1 + 9) % #groups[2].anims + 1][1], "segurar para o lado corre a lista")
    close()
    local x = m.pos.x
    for _ = 1, 20 do frame(A_BUTTON, 64, 0) end
    sim:check(poses.mode() == poses.LOOP and m.pos.x == x and m.vel.y == 0, "painel fechado: a animacao continua e o controle nao mexe o Mario")
    slash("stop")
    sim:check(m.action == ACT_IDLE and not has("BLOPPERS"), "/menu stop: solta o Mario sem abrir o painel")
    open_at(4, 7)
    tap(A_BUTTON)                    -- Close menu on play: Yes
    tap(U_JPAD, 2)                   -- Hold last frame
    tap(A_BUTTON)
    sim:check(poses.mode() == poses.HOLD and not has("BLOPPERS"), "Close menu on play: toca e fecha para gravar")
    m.marioBodyState.eyeState = 0
    frame()
    sim:check(m.marioBodyState.eyeState == MARIO_EYES_LOOK_UP, "a expressao continua durante a animacao")
    sim:warp(LEVEL_BOB, { action = ACT_IDLE })
    frame()
    sim:check(poses.mode() == nil and m.action == ACT_IDLE, "trocar de fase solta a animacao")
    m.action = ACT_JUMP
    sim:check(poses.play(CHAR_ANIM_RUNNING, poses.LOOP) == false, "no ar: nao toca (avisa)")
    m.action = ACT_STANDING_DEATH
    sim:check(poses.play(CHAR_ANIM_RUNNING, poses.LOOP) == false, "morrendo: nao toca")
    m.action, m.health = ACT_IDLE, 0x880
    m.waterLevel, m.pos.y = 1000, 500
    poses.play(CHAR_ANIM_SWIM_PART1, poses.LOOP)
    frame()
    sim:check(m.pos.y == 500, "na agua: fica na altura em que estava")
    poses.stop()
    sim:check(m.action == ACT_WATER_IDLE, "na agua: Stop volta a boiar")

    ------------------------------------------------------------------ 7. todas as animacoes cabem no painel
    settle()
    open_at(4, 1)
    for g = 1, #groups do
        tap(D_JPAD)
        for _ = 1, #groups[g].anims do tap(R_JPAD) end
        tap(U_JPAD)
        tap(R_JPAD)
    end
    sim:check(#overflow == 0, "nenhum texto passa da borda do painel " .. (overflow[1] or ""))
end
