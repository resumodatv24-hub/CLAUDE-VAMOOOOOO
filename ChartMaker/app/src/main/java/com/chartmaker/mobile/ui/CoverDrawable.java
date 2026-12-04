package com.chartmaker.mobile.ui;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;

/** Generated cover for projects/charts without an image: a gradient picked from the name plus a few arrows. */
public final class CoverDrawable extends Drawable {
    private final int seed;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path arrow = new Path();
    private static final int[][] PALETTES = {
            {0xFF7B2FF7, 0xFFF107A3}, {0xFF0EA5E9, 0xFF6366F1}, {0xFF10B981, 0xFF0E7490}, {0xFFF97316, 0xFFDB2777},
            {0xFF8B5CF6, 0xFF06B6D4}, {0xFFEF4444, 0xFFF59E0B}, {0xFF14B8A6, 0xFF84CC16}, {0xFFEC4899, 0xFF8B5CF6},
    };

    public CoverDrawable(String name) { seed = name == null ? 0 : name.hashCode(); }

    @Override
    public void draw(Canvas c) {
        Rect b = getBounds();
        int[] pal = PALETTES[Math.abs(seed % PALETTES.length)];
        p.setShader(new LinearGradient(b.left, b.top, b.right, b.bottom, pal[0], pal[1], Shader.TileMode.CLAMP));
        c.drawRect(b, p);
        p.setShader(null);
        // a diagonal row of arrows, like notes flying by
        float s = Math.min(b.height() * 0.32f, b.width() * 0.16f);
        java.util.Random r = new java.util.Random(seed);
        for (int i = 0; i < 4; i++) {
            float cx = b.left + b.width() * (0.2f + i * 0.2f);
            float cy = b.top + b.height() * (0.62f - i * 0.08f) + (r.nextFloat() - 0.5f) * s * 0.4f;
            p.setColor(0x33FFFFFF);
            c.drawRoundRect(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, s * 0.28f, s * 0.28f, p);
            drawArrow(c, cx, cy, s * 0.56f, i, 0xE6FFFFFF);
        }
    }

    private void drawArrow(Canvas c, float cx, float cy, float size, int dir, int color) {
        float s = size / 2f;
        arrow.reset();
        arrow.moveTo(0, -s); arrow.lineTo(s, 0); arrow.lineTo(s * 0.38f, 0); arrow.lineTo(s * 0.38f, s);
        arrow.lineTo(-s * 0.38f, s); arrow.lineTo(-s * 0.38f, 0); arrow.lineTo(-s, 0); arrow.close();
        float rot = dir == 0 ? -90 : (dir == 1 ? 180 : (dir == 2 ? 0 : 90));
        p.setColor(color);
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.drawPath(arrow, p);
        c.restore();
    }

    @Override public void setAlpha(int a) { }
    @Override public void setColorFilter(ColorFilter f) { }
    @Override public int getOpacity() { return PixelFormat.OPAQUE; }
}
