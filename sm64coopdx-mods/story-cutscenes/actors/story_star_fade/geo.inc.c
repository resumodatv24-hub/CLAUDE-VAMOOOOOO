// The game's star, able to fade: oOpacity 0..254 (at 255 the env colour would go
// to another layer, so king_bobomb.lua swaps back to E_MODEL_STAR at the end)
const GeoLayout story_star_fade_geo[] = {
    GEO_SCALE(0x00, 16384),
    GEO_OPEN_NODE(),
        GEO_ASM(10, geo_update_layer_transparency),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, story_star_fade_body_dl),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, story_star_fade_eyes_dl),
    GEO_CLOSE_NODE(),
    GEO_END(),
};
