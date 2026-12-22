// Same frames as the game's sparkles_animation_geo (bhvSparkle counts oAnimState 0..8)
const GeoLayout brilliant_sparkle_blue_geo[] = {
    GEO_SWITCH_CASE(9, geo_switch_anim_state),
    GEO_OPEN_NODE(),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_0),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_1),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_2),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_3),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_4),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_3),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_2),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_1),
        GEO_DISPLAY_LIST(LAYER_TRANSPARENT, brilliant_sparkle_blue_dl_0),
    GEO_CLOSE_NODE(),
    GEO_END(),
};
