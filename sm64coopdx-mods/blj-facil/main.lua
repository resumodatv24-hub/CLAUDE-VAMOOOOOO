-- name: BLJ Facil
-- description: Deixa o BLJ (pulo longo de costas) facil de fazer.\n\nNo jogo, o A tem que ser apertado no quadro exato em que o Mario toca o chao, com Z segurado. Com este mod, o A apertado ate 6 quadros antes do chao (ou segurado) ja vale, e o Z e segurado para voce nessa hora.\n\nComo fazer: pulo longo, puxe o direcional para tras no ar e va apertando A (ou segure A). A fisica e a do jogo: a velocidade cresce em escadas e rampas, como no BLJ normal.

-- The game long-jumps again from ACT_LONG_JUMP_LAND only on the frame A is
-- pressed and only with Z down (act_long_jump_land clears A otherwise). This
-- remembers an A press for a few frames, and on the landing frame of a
-- backwards long jump presses A and holds Z for that frame, before the game
-- reads the controller for Mario (HOOK_BEFORE_MARIO_UPDATE). Speed, the 1.5x
-- per long jump and everything else stay the game's own.
local BUFFER = 6   -- frames an early A press still counts
local aBuffer = 0

hook_event(HOOK_BEFORE_MARIO_UPDATE, function(m)
    if m.playerIndex ~= 0 then return end
    local c = m.controller
    if (c.buttonPressed & A_BUTTON) ~= 0 then aBuffer = BUFFER
    elseif aBuffer > 0 then aBuffer = aBuffer - 1 end
    if m.action ~= ACT_LONG_JUMP_LAND or m.forwardVel >= 0 then return end   -- only going backwards
    if aBuffer == 0 and (c.buttonDown & A_BUTTON) == 0 then return end
    c.buttonPressed = c.buttonPressed | A_BUTTON
    c.buttonDown = c.buttonDown | Z_TRIG | A_BUTTON
    aBuffer = 0
end)
