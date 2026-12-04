package com.chartmaker.mobile.ui;

import android.graphics.Color;

/** App palette. Values are swapped when the user changes the theme; screens are rebuilt afterwards. */
public final class Theme {
    private Theme() {}

    public static String name = "dark";
    public static int bg, surface, surface2, line, text, textDim, accent, accentText, danger, warn, ok;
    public static int gridA, gridB, gridFocus, beatLine, sectionLine, stepLine;
    public static boolean light;

    /** LEFT, DOWN, UP, RIGHT. */
    public static final int[] NOTE = {0xFFC24B99, 0xFF2EC8F4, 0xFF35D45A, 0xFFF2514E};

    static { apply("dark"); }

    public static void apply(String n) {
        name = n == null ? "dark" : n;
        if (name.equals("light")) {
            light = true;
            bg = 0xFFF2F4F8; surface = 0xFFFFFFFF; surface2 = 0xFFE6E9F0; line = 0xFFD2D7E1;
            text = 0xFF141821; textDim = 0xFF5A6377; accent = 0xFF0E9C88; accentText = 0xFFFFFFFF;
            danger = 0xFFD33F49; warn = 0xFFB7791F; ok = 0xFF1E9E5A;
            gridA = 0xFFFFFFFF; gridB = 0xFFF0F2F6; gridFocus = 0x1A0E9C88;
            stepLine = 0x14000000; beatLine = 0x33000000; sectionLine = 0xAA0E9C88;
        } else {
            light = false;
            boolean amoled = name.equals("amoled");
            bg = amoled ? 0xFF000000 : 0xFF0F1117;
            surface = amoled ? 0xFF0B0B0D : 0xFF181B24;
            surface2 = amoled ? 0xFF16161A : 0xFF232734;
            line = amoled ? 0xFF26262C : 0xFF2E3343;
            text = 0xFFECEFF6; textDim = 0xFF9AA3B5; accent = 0xFF3DDCC4; accentText = 0xFF06231F;
            danger = 0xFFFF5D68; warn = 0xFFFFB347; ok = 0xFF4ADE80;
            gridA = amoled ? 0xFF050506 : 0xFF141720; gridB = amoled ? 0xFF0C0C0F : 0xFF1A1E29;
            gridFocus = 0x163DDCC4;
            stepLine = 0x12FFFFFF; beatLine = 0x30FFFFFF; sectionLine = 0xCC3DDCC4;
        }
    }

    public static int alpha(int color, float a) {
        return Color.argb(Math.round(Color.alpha(color) * a), Color.red(color), Color.green(color), Color.blue(color));
    }
}
