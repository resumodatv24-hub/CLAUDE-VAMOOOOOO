package com.chartmaker.mobile.ui;

import android.graphics.Color;

/**
 * Visual system: palette (swapped when the user changes the theme; screens are rebuilt afterwards) plus the fixed
 * design tokens every screen uses — spacing, corner radii, text sizes and touch sizes. Use these instead of literal
 * numbers so all screens look alike.
 */
public final class Theme {
    private Theme() {}

    // ---------------------------------------------------------------- tokens (dp / sp)

    /** Spacing scale (dp). */
    public static final int SP_XS = 4, SP_S = 8, SP_M = 12, SP_L = 16, SP_XL = 24, SP_XXL = 32;
    /** Corner radii (dp). */
    public static final float R_S = 8, R_M = 12, R_L = 16, R_XL = 24;
    /** Text sizes (sp). */
    public static final float TS_CAPTION = 12, TS_SMALL = 13.5f, TS_BODY = 15, TS_LARGE = 16.5f, TS_TITLE = 19, TS_HEADLINE = 24, TS_DISPLAY = 32;
    /** Minimum touch target (dp). */
    public static final int TOUCH = 48;
    /** Standard animation durations (ms). */
    public static final int ANIM_FAST = 140, ANIM = 200;

    // ---------------------------------------------------------------- palette

    public static String name = "dark";
    /** Surfaces, from back to front: bg < surface (bars, cards) < surface2 (inputs, buttons) < surface3 (dialogs). */
    public static int bg, surface, surface2, surface3, line, text, textDim, textFaint, accent, accentText, accentSoft,
            danger, warn, ok, scrim;
    /** Editor grid. */
    public static int gridA, gridB, gridFocus, beatLine, sectionLine, stepLine, playLine, selection;
    public static boolean light;

    /** LEFT, DOWN, UP, RIGHT (the classic FNF arrow colors). */
    public static final int[] NOTE = {0xFFC24B99, 0xFF00C8F4, 0xFF12D85A, 0xFFF9393F};

    static { apply("dark"); }

    public static void apply(String n) {
        name = n == null ? "dark" : n;
        if (name.equals("light")) {
            light = true;
            bg = 0xFFF1F3F8; surface = 0xFFFFFFFF; surface2 = 0xFFE8EBF2; surface3 = 0xFFFFFFFF; line = 0xFFD5DAE4;
            text = 0xFF131722; textDim = 0xFF566076; textFaint = 0xFF8A93A6;
            accent = 0xFF0B8F7D; accentText = 0xFFFFFFFF;
            danger = 0xFFD0353F; warn = 0xFFB26A00; ok = 0xFF168A4E;
            gridA = 0xFFFFFFFF; gridB = 0xFFF2F4F8; gridFocus = 0x1F0B8F7D;
            stepLine = 0x12000000; beatLine = 0x30000000; sectionLine = 0xCC0B8F7D;
            playLine = 0xFFE5487A; selection = 0xFF2F6BFF;
            scrim = 0x66000000;
        } else {
            light = false;
            boolean amoled = name.equals("amoled");
            bg = amoled ? 0xFF000000 : 0xFF0E1016;
            surface = amoled ? 0xFF0A0A0C : 0xFF161922;
            surface2 = amoled ? 0xFF17171B : 0xFF212532;
            surface3 = amoled ? 0xFF141417 : 0xFF1C202B;
            line = amoled ? 0xFF25252B : 0xFF2C3242;
            text = 0xFFEEF1F7; textDim = 0xFF9CA5B7; textFaint = 0xFF687084;
            accent = 0xFF3DDCC4; accentText = 0xFF04221E;
            danger = 0xFFFF5D68; warn = 0xFFFFB347; ok = 0xFF4ADE80;
            gridA = amoled ? 0xFF040405 : 0xFF131620; gridB = amoled ? 0xFF0B0B0E : 0xFF191D28;
            gridFocus = amoled ? 0x1A3DDCC4 : 0x163DDCC4;
            stepLine = 0x10FFFFFF; beatLine = 0x2EFFFFFF; sectionLine = 0xCC3DDCC4;
            playLine = 0xFFFF5C8A; selection = 0xFF6EA8FF;
            scrim = amoled ? 0xB3000000 : 0x99000000;
        }
        accentSoft = alpha(accent, light ? 0.14f : 0.18f);
    }

    public static int alpha(int color, float a) {
        return Color.argb(Math.round(Color.alpha(color) * a), Color.red(color), Color.green(color), Color.blue(color));
    }

    /** Darker/lighter shade of a color (t in -1..1). */
    public static int shade(int color, float t) {
        return t >= 0 ? U.blend(color, 0xFFFFFFFF, t) : U.blend(color, 0xFF000000, -t);
    }
}
