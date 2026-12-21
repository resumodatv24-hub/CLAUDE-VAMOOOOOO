-- O painel do /menu: abas, linhas e a leitura do controle.
local DIRS = U_JPAD | D_JPAD | L_JPAD | R_JPAD
local KEEP = U_CBUTTONS | D_CBUTTONS | L_CBUTTONS | R_CBUTTONS | R_TRIG | START_BUTTON   -- camera e pausa seguem livres
local X, Y, W, ROW_H, TEXT = 8, 24, 190, 13, 0.3

return function(scene, faces, poses, groups)
    local menu = { is_open = false }
    local tab, row = 1, 0          -- linha 0 = as abas
    local prev, held = 0, 0
    local group, anim = 1, 1
    local close_on_play = false
    local note, note_time = "", 0

    local function say(text) note, note_time = text, 90 end
    local function step(i, dir, n) return (i - 1 + dir) % n + 1 end

    function menu.set_open(open)
        menu.is_open = open
        prev, held = 0xFFFF, 0     -- o que ja estava apertado nao conta
    end

    local function play(mode)
        if not poses.play(groups[group].anims[anim][1], mode) then return say("Mario is busy: wait until he stands still") end
        if close_on_play then menu.set_open(false) end
    end

    -- escolheu outra enquanto uma repete ou esta parada no fim: ja mostra a nova
    local function preview()
        local mode = poses.mode()
        if mode == poses.LOOP or mode == poses.HOLD then poses.play(groups[group].anims[anim][1], mode) end
    end

    local function pick_eye(dir)
        local i = step(faces.eye, dir, #faces.eyes)
        if not faces.set_eye(i) then say("Image missing: " .. faces.eyes[i].name)
        elseif not faces.supported(gMarioStates[0]) then say("Eyes only show on Mario and Luigi") end
    end

    local function pick_mouth(dir)
        local i = step(faces.mouth, dir, #faces.mouths)
        if not faces.set_mouth(i) then say("Image missing: " .. faces.mouths[i].name) end
    end

    local studio = {}
    for i, cube in ipairs(scene.cubes) do
        studio[i] = { label = "Go to " .. cube.name, press = function() if not scene.enter(i) then say("The studio level did not load") end end }
    end
    studio[#studio + 1] = { label = "Leave studio", press = function() if not scene.leave() then say("You are not in the studio") end end }

    -- change(dir): esquerda/direita (e A, se nao houver press)
    local TABS = {
        { name = "Studio", rows = studio },
        { name = "HUD", rows = {
            { label = "Game HUD", value = function() return hud_is_hidden() and "Hidden" or "Shown" end, change = scene.toggle_hud },
            { label = "Shadow", value = function() return scene.shadow and "Shown" or "Hidden in studio" end, change = scene.toggle_shadow },
        } },
        { name = "Expressions", rows = {
            { label = "Eyes", value = function() return ("%s (%d/%d)"):format(faces.eyes[faces.eye].name, faces.eye, #faces.eyes) end, change = pick_eye },
            { label = "Mouth", value = function() return faces.mouths[faces.mouth].name end, change = pick_mouth },
            { label = "Back to default", press = function() faces.set_eye(1) faces.set_mouth(1) end },
        } },
        { name = "Animations", rows = {
            { label = "Group", value = function() return groups[group].name end,
              change = function(dir) group, anim = step(group, dir, #groups), 1 preview() end },
            { label = "Animation", value = function() return ("%s (%d/%d)"):format(groups[group].anims[anim][2], anim, #groups[group].anims) end,
              change = function(dir) anim = step(anim, dir, #groups[group].anims) preview() end },
            { label = "Play once", press = function() play(poses.ONCE) end },
            { label = "Loop forever", press = function() play(poses.LOOP) end },
            { label = "Hold last frame", press = function() play(poses.HOLD) end },
            { label = "Stop / reset", press = poses.stop },
            { label = "Close menu on play", value = function() return close_on_play and "Yes" or "No" end, change = function() close_on_play = not close_on_play end },
        } },
    }

    local function act(pressed)
        local rows = TABS[tab].rows
        if (pressed & B_BUTTON) ~= 0 then return menu.set_open(false) end
        if (pressed & U_JPAD) ~= 0 then row = (row - 1) % (#rows + 1) end
        if (pressed & D_JPAD) ~= 0 then row = (row + 1) % (#rows + 1) end
        local dir = ((pressed & R_JPAD) ~= 0 and 1 or 0) - ((pressed & L_JPAD) ~= 0 and 1 or 0)
        local a = (pressed & A_BUTTON) ~= 0
        local r = rows[row]
        if r == nil then
            if dir ~= 0 then tab = step(tab, dir, #TABS) elseif a then row = 1 end
        elseif r.change then
            if dir ~= 0 then r.change(dir) elseif a then r.change(1) end
        elseif a then
            r.press()
        end
    end

    hook_event(HOOK_BEFORE_MARIO_UPDATE, function(m)
        if m.playerIndex ~= 0 or not menu.is_open then return end
        local c = m.controller
        local down = c.buttonDown & (DIRS | A_BUTTON | B_BUTTON)
        if math.max(math.abs(c.stickX), math.abs(c.stickY)) > 40 then
            if math.abs(c.stickX) > math.abs(c.stickY) then down = down | (c.stickX > 0 and R_JPAD or L_JPAD)
            else down = down | (c.stickY > 0 and U_JPAD or D_JPAD) end
        end
        local pressed = down & ~prev
        local dirs = down & DIRS
        held = (dirs ~= 0 and dirs == prev & DIRS) and held + 1 or 0
        if held > 12 and held % 3 == 0 then pressed = pressed | dirs end   -- segurar repete
        prev = down
        -- o Mario nao recebe nada enquanto o painel esta aberto
        c.buttonPressed, c.buttonDown = c.buttonPressed & KEEP, c.buttonDown & KEEP
        c.rawStickX, c.rawStickY, c.stickX, c.stickY, c.stickMag = 0, 0, 0, 0, 0
        if pressed ~= 0 then act(pressed) end
    end)

    -- texto que encolhe para caber na largura
    local function text(s, x, y, width)
        local w = djui_hud_measure_text(s)
        djui_hud_print_text(s, x, y, w * TEXT > width and width / w or TEXT, TEXT)
    end

    local function status()
        if note_time > 0 then return note end
        local mode = poses.mode()
        return mode and "Now: " .. poses.mode_names[mode] or "Up/Down choose, Left/Right change, A ok, B close"
    end

    hook_event(HOOK_ON_HUD_RENDER, function()
        if note_time > 0 then note_time = note_time - 1 end
        if not menu.is_open or is_game_paused() then return end
        djui_hud_set_resolution(RESOLUTION_N64)
        djui_hud_set_font(FONT_NORMAL)
        local rows = TABS[tab].rows
        local preview_h = tab == 3 and faces.preview and 40 or 0
        djui_hud_set_color(16, 16, 24, 230)
        djui_hud_render_rect(X, Y, W, ROW_H * (#rows + 3) + 8 + preview_h)
        djui_hud_set_color(255, 210, 60, 255)
        text("BLOPPERS STUDIO", X + 6, Y + 2, W - 12)
        local y = Y + ROW_H + 3
        local tab_w = (W - 8) / #TABS
        for i, t in ipairs(TABS) do
            local tx = X + 4 + (i - 1) * tab_w
            if i == tab then
                djui_hud_set_color(row == 0 and 230 or 70, row == 0 and 60 or 70, row == 0 and 60 or 95, 255)
                djui_hud_render_rect(tx, y, tab_w - 2, ROW_H - 1)
            end
            djui_hud_set_color(255, 255, 255, 255)
            text(t.name, tx + 2, y + 1, tab_w - 6)
        end
        for i, r in ipairs(rows) do
            y = y + ROW_H
            if i == row then
                djui_hud_set_color(230, 60, 60, 255)
                djui_hud_render_rect(X + 4, y, W - 10, ROW_H - 1)
            end
            djui_hud_set_color(255, 255, 255, 255)
            text(r.label, X + 8, y + 1, r.value and 58 or W - 20)
            if r.value then text("< " .. r.value() .. " >", X + 70, y + 1, W - 80) end
        end
        y = y + ROW_H + 3
        if preview_h > 0 then
            local size = 36 / faces.preview.width
            djui_hud_set_color(254, 193, 121, 255)     -- cor da pele, para ver a parte transparente
            djui_hud_render_rect(X + 70, y, 36, 36)
            djui_hud_set_color(255, 255, 255, 255)
            djui_hud_render_texture(faces.preview, X + 70, y, size, size)
            y = y + preview_h
        end
        djui_hud_set_color(170, 200, 255, 255)
        text(status(), X + 6, y, W - 12)
    end)

    return menu
end
