-- Expressoes. O jogo tem olhos que nenhuma acao usa (olhar para cima, baixo e
-- lado): as imagens entram neles, e so o Mario deste jogador e posto nesses
-- olhos. Assim os outros jogadores continuam com os olhos normais.
local OPEN   = { slot = "mario_texture_eyes_up",    state = MARIO_EYES_LOOK_UP }
local HALF   = { slot = "mario_texture_eyes_down",  state = MARIO_EYES_LOOK_DOWN }
local CLOSED = { slot = "mario_texture_eyes_right", state = MARIO_EYES_LOOK_LEFT }   -- geo.inc.c: esse caso desenha eyes_right
local BLINK = { HALF, CLOSED, HALF, OPEN, HALF, CLOSED, HALF }   -- gMarioBlinkAnimation
local MUSTACHE = "mario_texture_mustache"

return function(list)
    local faces = { eyes = list.eyes, mouths = list.mouths, eye = 1, mouth = 1, preview = nil }
    table.insert(faces.eyes, 1, { id = "default", name = "Default" })
    table.insert(faces.mouths, 1, { id = "default", name = "Mustache" })

    -- false se a imagem nao existe na pasta textures
    local function put(slot, texture)
        local info = get_texture_info(texture)
        if info then texture_override_set(slot, info) end
        return info ~= nil
    end

    -- os olhos do Luigi usam as mesmas texturas; os do Toad, Wario e Waluigi, nao
    function faces.supported(m)
        return m.character.type == CT_MARIO or m.character.type == CT_LUIGI
    end

    function faces.set_eye(i)
        local e = faces.eyes[i]
        local ok = not e.open or (put(OPEN.slot, e.open)
            and (not e.half or (put(HALF.slot, e.half) and put(CLOSED.slot, e.closed))))
        faces.eye = i
        faces.preview = ok and e.open and get_texture_info(e.open) or nil   -- nil: olhos normais do jogo
        return ok
    end

    -- o bigode e uma textura usada por todos os Marios da tela
    function faces.set_mouth(i)
        local e = faces.mouths[i]
        local ok = not e.texture or put(MUSTACHE, e.texture)
        faces.mouth = i
        if not ok or not e.texture then texture_override_reset(MUSTACHE) end
        return ok
    end

    hook_event(HOOK_MARIO_UPDATE, function(m)
        local e = faces.eyes[faces.eye]
        if m.playerIndex ~= 0 or not faces.preview or not faces.supported(m) then return end
        local eye = OPEN
        if e.half then eye = BLINK[((get_global_timer() >> 1) & 0x1F) + 1] or OPEN end
        m.marioBodyState.eyeState = eye.state
    end)

    return faces
end
