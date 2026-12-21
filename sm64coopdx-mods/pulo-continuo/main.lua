-- name: Pulo Continuo
-- description: Segure A e o Mario fica pulando sozinho ate voce soltar.\n\nCada vez que ele toca o chao com o A segurado, pula de novo, como se voce tivesse apertado: pulo, pulo duplo, pulo triplo, e assim por diante.

-- The game only jumps on the frame A is pressed (buttonPressed). While A is
-- held and Mario stands or moves on the ground, this marks A as pressed again,
-- before the game reads the controller for Mario (HOOK_BEFORE_MARIO_UPDATE runs
-- before update_mario_inputs), so the jump itself is the game's own: landing
-- turns into a double and a triple jump, Z held gives backflip or long jump.
-- Only the stationary and moving groups: poles, ledges, doors, water, text
-- boxes and cutscenes keep A as it is.
hook_event(HOOK_BEFORE_MARIO_UPDATE, function(m)
    if m.playerIndex ~= 0 then return end
    local c = m.controller
    if (c.buttonDown & A_BUTTON) == 0 then return end
    local group = m.action & ACT_GROUP_MASK
    if group ~= ACT_GROUP_STATIONARY and group ~= ACT_GROUP_MOVING then return end
    if (m.action & (ACT_FLAG_AIR | ACT_FLAG_SWIMMING)) ~= 0 then return end
    if is_game_paused() or get_dialog_id() ~= DIALOG_NONE then return end
    c.buttonPressed = c.buttonPressed | A_BUTTON
end)
