-- name: Brilliant Sparkles
-- description: Brilho nas moedas e estrelas:\n\n- Moedas amarelas e estrelas: brilho amarelo\n- Moedas vermelhas: brilho vermelho\n- Moedas azuis: brilho azul\n\nOs brilhos do proprio jogo (ao sair de uma fase, ao pegar uma estrela, ao pegar uma moeda) ficam amarelos.

------------------------------------------------------------------------
-- Every coin and star near the player gives off the game's own star-sparkle
-- (bhvSparkle: 9 frames, then gone) in its colour. Red and blue are copies of
-- that sparkle in actors/ (the game compiles them when it starts); yellow is the
-- game's sparkle itself, which, like the game's other sparkle, is recoloured to
-- a strong yellow below. Only drawn on your screen (nothing goes over the network).
------------------------------------------------------------------------

local YELLOW = { 255, 215, 0 }

local MODEL_RED  = smlua_model_util_get_id("brilliant_sparkle_red_geo")
local MODEL_BLUE = smlua_model_util_get_id("brilliant_sparkle_blue_geo")

-- what glows, in which colour; size: how far from its centre the sparkles appear.
-- Few-of-a-kind first: with many yellow coins the per-frame cap is reached last.
local GLOWS = {
    { model = E_MODEL_SPARKLES_ANIMATION, size = 130, ids = {  -- stars
        id_bhvStar, id_bhvStarSpawnCoordinates, id_bhvSpawnedStar, id_bhvSpawnedStarNoLevelExit,
        id_bhvGrandStar } },
    { model = MODEL_RED, size = 70, ids = { id_bhvRedCoin } },
    { model = MODEL_BLUE, size = 70, ids = {
        id_bhvBlueCoinJumping, id_bhvBlueCoinSliding, id_bhvHiddenBlueCoin, id_bhvMovingBlueCoin } },
    { model = E_MODEL_SPARKLES_ANIMATION, size = 70, ids = {   -- yellow coins
        id_bhvYellowCoin, id_bhvOneCoin, id_bhvMovingYellowCoin, id_bhvSingleCoinGetsSpawned,
        id_bhvCoinFormationSpawn } },
}

local RANGE = 3000          -- only objects this close to Mario sparkle
local EVERY = 12            -- each object sparkles about once in this many frames
local MAX_PER_FRAME = 8     -- the object pool is shared with the game: never flood it

------------------------------------------------------------------------
-- The game's own sparkles, yellow
------------------------------------------------------------------------
local function recolor_game_sparkles()
    -- star sparkle (star appears, star grabbed): its colour is its env colour
    local dl = gfx_get_from_name("sparkles_animation_seg4_dl_04035288")
    if dl ~= nil then
        gfx_parse(dl, function(cmd, op)
            if op == G_SETENVCOLOR then
                gfx_set_command(cmd, "gsDPSetEnvColor(%i, %i, %i, 255)", YELLOW[1], YELLOW[2], YELLOW[3])
                return true   -- only the first one (the last one resets it to white)
            end
        end)
    end
    -- twinkle (level exit, star dance, coins taken): drawn with the texture's own
    -- colours; tint it: texture x primitive colour, set where the no-op load sync was
    dl = gfx_get_from_name("sparkles_seg4_dl_0402A490")
    if dl ~= nil then
        local combineDone = false
        gfx_parse(dl, function(cmd, op)
            if op == G_SETCOMBINE and not combineDone then
                gfx_set_command(cmd, "gsDPSetCombineMode(G_CC_MODULATERGBA_PRIM, G_CC_MODULATERGBA_PRIM)")
                combineDone = true
            elseif op == 0xE6 then   -- G_RDPLOADSYNC: does nothing on PC
                gfx_set_command(cmd, "gsDPSetPrimColor(0, 0, %i, %i, %i, 255)", YELLOW[1], YELLOW[2], YELLOW[3])
                return true
            end
        end)
    end
end
recolor_game_sparkles()

------------------------------------------------------------------------
-- Sparkles around coins and stars
------------------------------------------------------------------------
local function visible(o)
    local f = o.header.gfx.node.flags
    return (f & GRAPH_RENDER_ACTIVE) ~= 0 and (f & GRAPH_RENDER_INVISIBLE) == 0
end

local function sparkle_near(o, glow)
    local r = glow.size
    spawn_non_sync_object(id_bhvSparkle, glow.model,
        o.oPosX + (math.random() * 2 - 1) * r,
        o.oPosY + (math.random() * 2 - 1) * r * 0.8 + r * 0.4,   -- coins and stars sit above their spot
        o.oPosZ + (math.random() * 2 - 1) * r,
        function(s) obj_scale(s, 0.5 + math.random() * 0.5) end)
end

hook_event(HOOK_UPDATE, function()
    local m = gMarioStates[0]
    if m == nil or m.marioObj == nil or is_game_paused() then return end
    local spawned = 0
    for _, glow in ipairs(GLOWS) do
        for _, id in ipairs(glow.ids) do
            local o = obj_get_first_with_behavior_id(id)
            while o ~= nil do
                if spawned >= MAX_PER_FRAME then return end
                if math.random(EVERY) == 1 and visible(o)
                    and dist_between_objects(o, m.marioObj) < RANGE then
                    sparkle_near(o, glow)
                    spawned = spawned + 1
                end
                o = obj_get_next_with_same_behavior_id(o)
            end
        end
    end
end)
