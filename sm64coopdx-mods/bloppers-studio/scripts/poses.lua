-- Animacoes forcadas. Uma acao propria do Mario toca a animacao, entao o jogo nao
-- troca por outra e o controle nao o move. O que toca fica em actionArg
-- (animacao | modo << 16) e a etapa em actionState: sem estado solto para limpar
-- quando ele morre, troca de fase ou de personagem, e os amigos online veem igual.
ACT_BLOPPERS_POSE = allocate_mario_action(ACT_GROUP_CUTSCENE | ACT_FLAG_STATIONARY | ACT_FLAG_INTANGIBLE)

local STARTING, PLAYING, HOLDING = 0, 1, 2

local poses = { ONCE = 1, LOOP = 2, HOLD = 3, mode_names = { "Play once", "Loop", "Hold last frame" } }

local function in_water(m)
    return m.pos.y <= m.waterLevel
end

local function release(m)
    return set_mario_action(m, in_water(m) and ACT_WATER_IDLE or ACT_IDLE, 0)
end

local function stay(m)
    if in_water(m) then
        m.forwardVel = 0
        vec3f_set(m.vel, 0, 0, 0)
        vec3f_copy(m.marioObj.header.gfx.pos, m.pos)
        vec3s_set(m.marioObj.header.gfx.angle, 0, m.faceAngle.y, 0)
    else
        stop_and_set_height_to_floor(m)
    end
end

hook_mario_action(ACT_BLOPPERS_POSE, function(m)
    local mode = m.actionArg >> 16
    local info = m.marioObj.header.gfx.animInfo
    stay(m)
    if m.actionState == STARTING then info.animID = -1 end   -- comeca do zero mesmo se ja era a animacao atual
    set_character_animation(m, m.actionArg & 0xFFFF)
    local anim = info.curAnim
    if anim == nil then return release(m) end

    local backward = (anim.flags & ANIM_FLAG_BACKWARD) ~= 0
    local first, last = anim.startFrame, anim.loopStart
    if not backward then
        last = anim.loopEnd - 1
        if first >= last then first = anim.loopStart end   -- algumas comecam no ultimo quadro
    end

    -- set_anim_to_frame escolhe o PROXIMO quadro desenhado
    if m.actionState == STARTING then
        m.actionState = PLAYING
        set_anim_to_frame(m, first)
    elseif m.actionState == HOLDING then
        set_anim_to_frame(m, last)
    elseif (backward and info.animFrame <= last) or (not backward and info.animFrame >= last) then
        if mode == poses.LOOP then
            -- as outras animacoes o jogo ja repete sozinho
            if (anim.flags & ANIM_FLAG_NOLOOP) ~= 0 then set_anim_to_frame(m, first) end
        elseif mode == poses.ONCE and m.playerIndex == 0 then
            return release(m)
        else
            m.actionState = HOLDING
            set_anim_to_frame(m, last)
        end
    end
    return 0
end)

-- modo que toca agora no Mario deste jogador, ou nil
function poses.mode()
    local m = gMarioStates[0]
    return m.action == ACT_BLOPPERS_POSE and m.actionArg >> 16 or nil
end

-- false se o Mario esta no ar, numa cena do jogo ou morrendo
function poses.play(anim, mode)
    local m = gMarioStates[0]
    if m.action ~= ACT_BLOPPERS_POSE then
        if (m.action & ACT_FLAG_AIR) ~= 0 or (m.action & ACT_GROUP_MASK) == ACT_GROUP_CUTSCENE or m.health < 0x100 then return false end
        mario_stop_riding_and_holding(m)
    end
    set_mario_action(m, ACT_BLOPPERS_POSE, anim | (mode << 16))
    return true
end

function poses.stop()
    if poses.mode() then release(gMarioStates[0]) end
end

return poses
