package com.chartmaker.mobile.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;

/**
 * Small animated drawings (no image assets): empty states and the gesture illustrations of the tutorial.
 * Each loops every few seconds; the animation only runs while the view is on screen.
 */
public class Illustration extends View {
    public static final int WELCOME = 0, PROJECTS = 1, CHARTS = 2, TAP = 3, HOLD = 4, SCROLL = 5, PINCH = 6,
            SELECT = 7, PLAY = 8, TEST = 9, EXPORT = 10, AUDIO = 11, MUSIC = 12;

    private final int art;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final Path path = new Path();
    private boolean animate = true;
    /** Fixed phase (0..1) for screenshots / reduced motion; -1 = live. */
    private float fixedPhase = -1;

    public Illustration(Context c, int art) {
        super(c);
        this.art = art;
    }

    public void setAnimated(boolean a) { animate = a; invalidate(); }
    public void setPhase(float ph) { fixedPhase = ph; invalidate(); }

    private float period() {
        switch (art) {
            case HOLD: case SELECT: case PINCH: return 3200;
            case TEST: case PLAY: return 2600;
            default: return 2400;
        }
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        if (w == 0 || h == 0) return;
        float ph = fixedPhase >= 0 ? fixedPhase : (SystemClock.uptimeMillis() % (long) period()) / period();
        // soft backdrop
        p.setStyle(Paint.Style.FILL);
        p.setColor(Theme.surface);
        r.set(0, 0, w, h);
        c.drawRoundRect(r, U.dpf(Theme.R_L), U.dpf(Theme.R_L), p);
        p.setColor(Theme.alpha(Theme.accent, 0.06f));
        c.drawCircle(w * 0.82f, h * 0.18f, Math.min(w, h) * 0.45f, p);
        switch (art) {
            case WELCOME: arrows(c, w, h, ph); break;
            case PROJECTS: projects(c, w, h, ph); break;
            case CHARTS: charts(c, w, h, ph); break;
            case TAP: case HOLD: case SCROLL: case PINCH: case SELECT: case PLAY: gridGesture(c, w, h, ph); break;
            case TEST: test(c, w, h, ph); break;
            case EXPORT: export(c, w, h, ph); break;
            case AUDIO: audio(c, w, h, ph); break;
            case MUSIC: music(c, w, h, ph); break;
            default: arrows(c, w, h, ph);
        }
        if (animate && fixedPhase < 0 && isShown()) postInvalidateOnAnimation();
    }

    // ---------------------------------------------------------------- pieces

    private void note(Canvas c, int dir, float cx, float cy, float s, float alpha) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(Theme.alpha(Theme.NOTE[dir & 3], alpha));
        r.set(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2);
        c.drawRoundRect(r, s * 0.3f, s * 0.3f, p);
        arrow(c, cx, cy, s * 0.56f, dir & 3, Theme.alpha(0xFFFFFFFF, 0.92f * alpha));
    }

    private void arrow(Canvas c, float cx, float cy, float size, int dir, int color) {
        float s = size / 2f;
        path.reset();
        path.moveTo(0, -s); path.lineTo(s, 0); path.lineTo(s * 0.38f, 0); path.lineTo(s * 0.38f, s);
        path.lineTo(-s * 0.38f, s); path.lineTo(-s * 0.38f, 0); path.lineTo(-s, 0); path.close();
        float rot = dir == 0 ? -90 : (dir == 1 ? 180 : (dir == 2 ? 0 : 90));
        p.setColor(color);
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.drawPath(path, p);
        c.restore();
    }

    private void finger(Canvas c, float x, float y, boolean down) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(Theme.alpha(Theme.text, down ? 0.22f : 0.12f));
        c.drawCircle(x, y, U.dpf(down ? 20 : 16), p);
        p.setColor(Theme.alpha(Theme.text, down ? 0.85f : 0.55f));
        c.drawCircle(x, y, U.dpf(9), p);
    }

    private static float ease(float t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    private static float seg(float ph, float a, float b) { return Math.max(0, Math.min(1, (ph - a) / (b - a))); }

    private void arrows(Canvas c, int w, int h, float ph) {
        float s = Math.min(w / 6.2f, h * 0.36f);
        for (int i = 0; i < 4; i++) {
            float x = w / 2f + (i - 1.5f) * s * 1.28f;
            float bounce = (float) Math.sin((ph * 2 - i * 0.16f) * Math.PI * 2);
            float y = h / 2f - Math.max(0, bounce) * s * 0.28f;
            note(c, i, x, y, s, 1f);
        }
    }

    private void projects(Canvas c, int w, int h, float ph) {
        float cw = w * 0.5f, ch = h * 0.5f;
        for (int k = 2; k >= 0; k--) {
            float ox = w / 2f - cw / 2 + k * U.dpf(10), oy = h / 2f - ch / 2 - k * U.dpf(10) + (k == 0 ? (float) Math.sin(ph * Math.PI * 2) * U.dpf(3) : 0);
            p.setStyle(Paint.Style.FILL);
            p.setColor(k == 0 ? Theme.surface2 : U.blend(Theme.surface2, Theme.surface, 0.4f + k * 0.2f));
            r.set(ox, oy, ox + cw, oy + ch);
            c.drawRoundRect(r, U.dpf(12), U.dpf(12), p);
            if (k == 0) {
                p.setColor(Theme.alpha(Theme.accent, 0.85f));
                r.set(ox + U.dpf(10), oy + U.dpf(10), ox + ch * 0.62f, oy + ch * 0.62f);
                c.drawRoundRect(r, U.dpf(8), U.dpf(8), p);
                Icons.draw(c, Icons.MUSIC, (r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width() * 0.6f, Theme.accentText);
                p.setColor(Theme.alpha(Theme.text, 0.35f));
                r.set(ox + ch * 0.72f, oy + U.dpf(16), ox + cw - U.dpf(12), oy + U.dpf(24));
                c.drawRoundRect(r, U.dpf(4), U.dpf(4), p);
                p.setColor(Theme.alpha(Theme.text, 0.18f));
                r.set(ox + ch * 0.72f, oy + U.dpf(32), ox + cw - U.dpf(30), oy + U.dpf(38));
                c.drawRoundRect(r, U.dpf(3), U.dpf(3), p);
            }
        }
        // "+" badge
        float bx = w / 2f + cw / 2 + U.dpf(4), by = h / 2f + ch / 2 - U.dpf(4);
        float pulse = 1 + 0.08f * (float) Math.sin(ph * Math.PI * 2);
        p.setColor(Theme.accent);
        c.drawCircle(bx, by, U.dpf(17) * pulse, p);
        Icons.draw(c, Icons.PLUS, bx, by, U.dpf(22), Theme.accentText);
    }

    private void charts(Canvas c, int w, int h, float ph) {
        float gx = w * 0.2f, gw = w * 0.6f, col = gw / 8f, top = U.dpf(14), bot = h - U.dpf(14);
        lanes(c, gx, col, top, bot);
        int[][] notes = {{5, 0}, {1, 1}, {6, 2}, {3, 3}, {0, 4}};
        float span = bot - top;
        for (int[] n : notes) {
            float y = top + ((n[1] / 5f + ph) % 1f) * span;
            note(c, n[0], gx + (n[0] + 0.5f) * col + (n[0] >= 4 ? U.dpf(2) : 0), y, col * 0.8f, 1f);
        }
    }

    private void lanes(Canvas c, float gx, float col, float top, float bot) {
        p.setStyle(Paint.Style.FILL);
        for (int i = 0; i < 8; i++) {
            p.setColor(i % 2 == 0 ? Theme.gridA : Theme.gridB);
            float x = gx + i * col + (i >= 4 ? U.dpf(2) : 0);
            c.drawRect(x, top, x + col, bot, p);
        }
    }

    /** The editor grid with one gesture acted out on it. */
    private void gridGesture(Canvas c, int w, int h, float ph) {
        float gx = w * 0.16f, gw = w * 0.68f, top = U.dpf(10), bot = h - U.dpf(10);
        float col = gw / 8f;
        float step = (art == PINCH) ? col * (0.55f + 0.45f * ease(seg(ph, 0.25f, 0.65f)) - 0.45f * ease(seg(ph, 0.8f, 1f))) : col * 0.62f;
        float scroll = art == SCROLL ? (ease(seg(ph, 0.2f, 0.7f)) - ease(seg(ph, 0.85f, 1f))) * step * 4 : 0;
        lanes(c, gx, col, top, bot);
        // step / beat lines
        p.setStyle(Paint.Style.FILL);
        float first = top - ((scroll % step) + step) % step;
        int k = (int) Math.floor(scroll / step);
        for (float y = first; y < bot; y += step, k++) {
            if (y < top) continue;
            p.setColor(k % 4 == 0 ? Theme.beatLine : Theme.stepLine);
            c.drawRect(gx, y, gx + gw + U.dpf(2), y + U.dpf(k % 16 == 0 ? 2 : 1), p);
        }
        // play line
        p.setColor(Theme.playLine);
        c.drawRect(gx - U.dpf(4), top + step * 1.5f, gx + gw + U.dpf(6), top + step * 1.5f + U.dpf(2), p);
        int[][] base = {{1, 3}, {6, 5}, {2, 7}, {5, 9}};
        for (int[] n : base) {
            float x = gx + (n[0] + 0.5f) * col + (n[0] >= 4 ? U.dpf(2) : 0);
            float y = top + n[1] * step - scroll;
            if (y < top + col * 0.3f || y > bot - col * 0.3f) continue;
            float a = 1f;
            if (art == PLAY) {
                float line = top + step * 1.5f + (1 - ph) * 0;
                float playY = bot - (bot - top) * ph;
                if (playY < y) a = 0.45f;
                if (Math.abs(playY - y) < U.dpf(6)) { p.setColor(Theme.alpha(Theme.NOTE[n[0] & 3], 0.35f)); c.drawCircle(x, y, col * 0.75f, p); }
            }
            note(c, n[0], x, y, Math.min(col, step * 1.4f) * 0.8f, a);
            if (art == SELECT) {
                float t = ease(seg(ph, 0.15f, 0.55f));
                float bx0 = gx + col * 0.2f, by0 = top + step * 2.2f;
                float bx1 = bx0 + (gw * 0.75f) * t, by1 = by0 + step * 5.6f * t;
                boolean inside = x > bx0 && x < bx1 && y > by0 && y < by1;
                if (inside) {
                    p.setStyle(Paint.Style.STROKE);
                    p.setStrokeWidth(U.dpf(2));
                    p.setColor(Theme.selection);
                    float s = Math.min(col, step * 1.4f) * 0.8f + U.dpf(4);
                    r.set(x - s / 2, y - s / 2, x + s / 2, y + s / 2);
                    c.drawRoundRect(r, s * 0.3f, s * 0.3f, p);
                    p.setStyle(Paint.Style.FILL);
                }
            }
        }
        if (art == TAP) {
            // tap → note pops in, tap again → it disappears
            float x = gx + 3.5f * col, y = top + step * 5;
            float in = ease(seg(ph, 0.18f, 0.3f));
            boolean gone = ph > 0.68f;
            if (ph > 0.18f && !gone) note(c, 3, x, y, col * 0.8f * (0.6f + 0.4f * in + 0.1f * (float) Math.sin(in * Math.PI)), in);
            if (gone) { float f = 1 - seg(ph, 0.68f, 0.8f); if (f > 0) note(c, 3, x, y, col * 0.8f * (1 + (1 - f) * 0.4f), f * 0.6f); }
            boolean down = (ph > 0.1f && ph < 0.22f) || (ph > 0.6f && ph < 0.72f);
            finger(c, x + U.dpf(10), y + U.dpf(16), down);
        } else if (art == HOLD) {
            float x = gx + 6.5f * col + U.dpf(2), y = top + step * 2.5f;
            float len = ease(seg(ph, 0.2f, 0.7f)) * step * 6;
            if (ph > 0.12f) {
                p.setColor(Theme.alpha(Theme.NOTE[2], 0.6f));
                r.set(x - col * 0.14f, y, x + col * 0.14f, y + len);
                c.drawRoundRect(r, col * 0.14f, col * 0.14f, p);
                note(c, 2, x, y, col * 0.8f, 1f);
            }
            finger(c, x + U.dpf(10), y + len + U.dpf(14), ph > 0.1f && ph < 0.75f);
        } else if (art == SCROLL) {
            boolean down = ph > 0.15f && ph < 0.75f;
            float dy = -(ease(seg(ph, 0.2f, 0.7f))) * U.dpf(40);
            finger(c, gx + gw * 0.35f, h * 0.7f + dy, down);
            finger(c, gx + gw * 0.62f, h * 0.72f + dy, down);
        } else if (art == PINCH) {
            float spread = ease(seg(ph, 0.25f, 0.65f)) - ease(seg(ph, 0.8f, 1f));
            boolean down = ph > 0.18f && ph < 0.72f;
            finger(c, gx + gw * 0.5f, h * 0.5f - U.dpf(14) - spread * U.dpf(26), down);
            finger(c, gx + gw * 0.5f + U.dpf(8), h * 0.5f + U.dpf(14) + spread * U.dpf(26), down);
        } else if (art == SELECT) {
            float t = ease(seg(ph, 0.15f, 0.55f));
            float bx0 = gx + col * 0.2f, by0 = top + step * 2.2f;
            float bx1 = bx0 + (gw * 0.75f) * t, by1 = by0 + step * 5.6f * t;
            if (ph > 0.12f && ph < 0.92f) {
                p.setColor(Theme.alpha(Theme.selection, 0.12f));
                c.drawRect(bx0, by0, bx1, by1, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(U.dpf(1.5f));
                p.setColor(Theme.selection);
                c.drawRect(bx0, by0, bx1, by1, p);
                p.setStyle(Paint.Style.FILL);
            }
            finger(c, bx1, by1, ph > 0.12f && ph < 0.58f);
        } else if (art == PLAY) {
            float playY = bot - (bot - top) * ph;
            p.setColor(Theme.alpha(Theme.playLine, 0.25f));
            c.drawRect(gx - U.dpf(4), playY - U.dpf(4), gx + gw + U.dpf(6), playY + U.dpf(6), p);
            p.setColor(Theme.playLine);
            c.drawRect(gx - U.dpf(4), playY, gx + gw + U.dpf(6), playY + U.dpf(2), p);
            Icons.draw(c, Icons.PLAY, gx - U.dpf(18), playY + U.dpf(1), U.dpf(18), Theme.playLine);
        }
    }

    private void test(Canvas c, int w, int h, float ph) {
        float lw = Math.min(w * 0.17f, h * 0.3f), x0 = w / 2f - lw * 2, strum = h * 0.24f, s = lw * 0.8f;
        for (int l = 0; l < 4; l++) {
            float cx = x0 + (l + 0.5f) * lw;
            p.setStyle(Paint.Style.FILL);
            p.setColor(l % 2 == 0 ? Theme.gridA : Theme.gridB);
            c.drawRect(x0 + l * lw, U.dpf(8), x0 + (l + 1) * lw, h - U.dpf(8), p);
            // note rising to the receptor
            float t = (ph + l * 0.23f) % 1f;
            float y = h + s - t * (h + s - strum) * 1.25f;
            boolean hit = y < strum + s * 0.4f && y > strum - s * 1.2f;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(U.dpf(2));
            p.setColor(Theme.alpha(Theme.NOTE[l], hit ? 1f : 0.55f));
            r.set(cx - s / 2, strum - s / 2, cx + s / 2, strum + s / 2);
            c.drawRoundRect(r, s * 0.3f, s * 0.3f, p);
            if (hit) { p.setStyle(Paint.Style.FILL); p.setColor(Theme.alpha(Theme.NOTE[l], 0.35f)); c.drawRoundRect(r, s * 0.3f, s * 0.3f, p); }
            if (y > strum) note(c, l, cx, y, s, 1f);
        }
        p.setStyle(Paint.Style.FILL);
    }

    private void export(Canvas c, int w, int h, float ph) {
        float fw = Math.min(w * 0.22f, h * 0.5f), fh = fw * 1.25f;
        float fx = w * 0.18f, fy = h / 2f - fh / 2;
        p.setColor(Theme.surface2);
        r.set(fx, fy, fx + fw, fy + fh);
        c.drawRoundRect(r, U.dpf(8), U.dpf(8), p);
        p.setColor(Theme.accent);
        r.set(fx + fw * 0.18f, fy + fh * 0.2f, fx + fw * 0.82f, fy + fh * 0.32f);
        c.drawRoundRect(r, 4, 4, p);
        for (int i = 0; i < 3; i++) {
            p.setColor(Theme.alpha(Theme.text, 0.25f));
            r.set(fx + fw * 0.18f, fy + fh * (0.45f + i * 0.13f), fx + fw * (0.82f - i * 0.12f), fy + fh * (0.5f + i * 0.13f));
            c.drawRoundRect(r, 3, 3, p);
        }
        String[] eng = {"Psych", "Codename", "V-Slice"};
        p.setTextSize(U.sp(12));
        p.setTextAlign(Paint.Align.CENTER);
        for (int i = 0; i < 3; i++) {
            float ex = w * 0.74f, ey = h * (0.24f + i * 0.26f);
            float t = ease(seg(ph, i * 0.18f, i * 0.18f + 0.35f));
            p.setColor(Theme.alpha(Theme.accent, 0.12f + 0.2f * t));
            r.set(ex - w * 0.14f, ey - U.dpf(15), ex + w * 0.14f, ey + U.dpf(15));
            c.drawRoundRect(r, U.dpf(10), U.dpf(10), p);
            p.setColor(Theme.alpha(Theme.text, 0.5f + 0.5f * t));
            c.drawText(eng[i], ex, ey + U.sp(4), p);
            // flying dot
            float k = seg(ph, i * 0.18f, i * 0.18f + 0.35f);
            if (k > 0 && k < 1) {
                float sx = fx + fw, sy = h / 2f, tx = ex - w * 0.14f, ty = ey;
                p.setColor(Theme.accent);
                c.drawCircle(sx + (tx - sx) * ease(k), sy + (ty - sy) * ease(k), U.dpf(4), p);
            }
        }
        p.setTextAlign(Paint.Align.LEFT);
    }

    private void audio(Canvas c, int w, int h, float ph) {
        float mid = h / 2f, x0 = U.dpf(16), x1 = w - U.dpf(16);
        p.setStyle(Paint.Style.FILL);
        int bars = 48;
        float bw = (x1 - x0) / bars;
        for (int i = 0; i < bars; i++) {
            float beat = (i % 8 == 0) ? 1f : (i % 8 == 1 ? 0.6f : 0.15f + 0.12f * (float) Math.abs(Math.sin(i * 1.7)));
            float a = beat * h * 0.32f;
            p.setColor(Theme.alpha(Theme.accent, 0.25f + beat * 0.5f));
            r.set(x0 + i * bw + 1, mid - a, x0 + (i + 1) * bw - 1, mid + a);
            c.drawRoundRect(r, 2, 2, p);
        }
        float px = x0 + (x1 - x0) * ph;
        p.setColor(Theme.playLine);
        c.drawRect(px - 1, U.dpf(10), px + 1, h - U.dpf(10), p);
        float local = (ph * bars / 8f) % 1f;
        if (local < 0.15f) { p.setColor(Theme.alpha(Theme.playLine, 0.3f * (1 - local / 0.15f))); c.drawCircle(px, mid, U.dpf(26), p); }
    }

    private void music(Canvas c, int w, int h, float ph) {
        float bob = (float) Math.sin(ph * Math.PI * 2) * U.dpf(4);
        Icons.draw(c, Icons.MUSIC, w / 2f, h / 2f + bob, Math.min(w, h) * 0.5f, Theme.accent);
    }
}
