package com.chartmaker.mobile.ui;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

/** Small vector icon set drawn with Canvas (no image resources, crisp at any density). */
public final class Icons {
    private Icons() {}

    public static final int BACK = 1, PLUS = 2, MINUS = 3, PLAY = 4, PAUSE = 5, UNDO = 6, REDO = 7, MENU = 8,
            PENCIL = 9, SELECT = 10, HAND = 11, TRASH = 12, COPY = 13, PASTE = 14, CUT = 15, SETTINGS = 16,
            EXPORT = 17, IMPORT = 18, CHECK = 19, CLOSE = 20, MUSIC = 21, TEST = 22, PREV = 23, NEXT = 24,
            ZOOM_IN = 25, ZOOM_OUT = 26, HOLD_PLUS = 27, HOLD_MINUS = 28, MIRROR = 29, SWAP = 30, TAG = 31,
            WARN = 32, HELP = 33, RESTART = 34, FOLDER = 35, IMAGE = 36, CLOCK = 37, SECTION = 38, GRID = 39,
            SPEED = 40, SELECT_ALL = 41, DUPLICATE = 42, ZIP = 43, DESELECT = 44, SIDE_LEFT = 45, SIDE_RIGHT = 46,
            MAGNET = 47, METRONOME = 48, TICK = 49, SECTION_COPY = 50, CALIBRATE = 51, WAVE = 52, TAP = 53, SAVE = 54,
            STAR = 55, SPARK = 56, CHEVRON = 57;

    private static final Paint P = new Paint(Paint.ANTI_ALIAS_FLAG);
    private static final Path PATH = new Path();
    private static final RectF R = new RectF();

    /** Draws icon {@code id} centered at (cx, cy) inside a square of {@code size} px. */
    public static void draw(Canvas c, int id, float cx, float cy, float size, int color) {
        float u = size / 24f; // design grid 24x24
        float ox = cx - 12 * u, oy = cy - 12 * u;
        P.setColor(color);
        P.setStyle(Paint.Style.STROKE);
        P.setStrokeWidth(2f * u);
        P.setStrokeCap(Paint.Cap.ROUND);
        P.setStrokeJoin(Paint.Join.ROUND);
        c.save();
        c.translate(ox, oy);
        c.scale(u, u);
        P.setStrokeWidth(2f);
        switch (id) {
            case BACK: line(c, 20, 12, 5, 12); poly(c, false, 11, 6, 5, 12, 11, 18); break;
            case PLUS: line(c, 12, 5, 12, 19); line(c, 5, 12, 19, 12); break;
            case MINUS: line(c, 5, 12, 19, 12); break;
            case PLAY: fill(); poly(c, true, 7, 5, 19, 12, 7, 19); break;
            case PAUSE: fill(); rect(c, 6, 5, 10, 19); rect(c, 14, 5, 18, 19); break;
            case UNDO: arc(c, 6, 7, 20, 19, 180, 200); poly(c, false, 4, 8, 6, 13, 11, 11); break;
            case REDO: arc(c, 4, 7, 18, 19, 160, 200); poly(c, false, 20, 8, 18, 13, 13, 11); break;
            case MENU: fill(); circle(c, 12, 5, 2); circle(c, 12, 12, 2); circle(c, 12, 19, 2); break;
            case PENCIL: poly(c, true, 15, 4, 20, 9, 9, 20, 4, 20, 4, 15); line(c, 13, 6, 18, 11); break;
            case SELECT: dashed(c); break;
            case HAND: line(c, 12, 3, 12, 21); line(c, 3, 12, 21, 12); poly(c, false, 9, 6, 12, 3, 15, 6); poly(c, false, 9, 18, 12, 21, 15, 18);
                poly(c, false, 6, 9, 3, 12, 6, 15); poly(c, false, 18, 9, 21, 12, 18, 15); break;
            case TRASH: line(c, 4, 6, 20, 6); poly(c, false, 9, 6, 9, 3, 15, 3, 15, 6); poly(c, true, 6, 6, 7, 21, 17, 21, 18, 6); line(c, 10, 10, 10, 17); line(c, 14, 10, 14, 17); break;
            case COPY: case DUPLICATE: rrect(c, 8, 8, 20, 20); poly(c, false, 16, 8, 16, 4, 4, 4, 4, 16, 8, 16);
                if (id == DUPLICATE) { line(c, 14, 11, 14, 17); line(c, 11, 14, 17, 14); } break;
            case PASTE: rrect(c, 5, 5, 19, 21); rect(c, 9, 3, 15, 7); line(c, 9, 12, 15, 12); line(c, 9, 16, 15, 16); break;
            case CUT: circle(c, 7, 18, 3); circle(c, 17, 18, 3); line(c, 9, 16, 17, 4); line(c, 15, 16, 7, 4); break;
            case SETTINGS: circle(c, 12, 12, 3.5f);
                for (int i = 0; i < 8; i++) { double a = i * Math.PI / 4; line(c, 12 + (float) Math.cos(a) * 6.5f, 12 + (float) Math.sin(a) * 6.5f, 12 + (float) Math.cos(a) * 9.5f, 12 + (float) Math.sin(a) * 9.5f); }
                circle(c, 12, 12, 7); break;
            case EXPORT: line(c, 12, 15, 12, 3); poly(c, false, 7, 8, 12, 3, 17, 8); poly(c, false, 4, 14, 4, 20, 20, 20, 20, 14); break;
            case IMPORT: line(c, 12, 3, 12, 15); poly(c, false, 7, 10, 12, 15, 17, 10); poly(c, false, 4, 14, 4, 20, 20, 20, 20, 14); break;
            case CHECK: poly(c, false, 4, 12, 10, 18, 20, 6); break;
            case CLOSE: line(c, 6, 6, 18, 18); line(c, 18, 6, 6, 18); break;
            case MUSIC: line(c, 9, 18, 9, 5); line(c, 9, 5, 19, 3); line(c, 19, 3, 19, 16); fill(); circle(c, 6.5f, 18, 3); circle(c, 16.5f, 16, 3); break;
            case TEST: circle(c, 12, 12, 9); fill(); poly(c, true, 10, 8, 16, 12, 10, 16); break;
            case PREV: fill(); poly(c, true, 18, 5, 8, 12, 18, 19); rect(c, 5, 5, 7.5f, 19); break;
            case NEXT: fill(); poly(c, true, 6, 5, 16, 12, 6, 19); rect(c, 16.5f, 5, 19, 19); break;
            case ZOOM_IN: case ZOOM_OUT: circle(c, 10, 10, 6.5f); line(c, 15, 15, 21, 21); line(c, 7, 10, 13, 10); if (id == ZOOM_IN) line(c, 10, 7, 10, 13); break;
            case HOLD_PLUS: case HOLD_MINUS: fill(); rect(c, 4, 3, 12, 8); stroke(); line(c, 8, 9, 8, 21);
                line(c, 14, 15, 21, 15); if (id == HOLD_PLUS) line(c, 17.5f, 11.5f, 17.5f, 18.5f); break;
            case MIRROR: line(c, 12, 3, 12, 21); poly(c, true, 9, 7, 3, 12, 9, 17); poly(c, true, 15, 7, 21, 12, 15, 17); break;
            case SWAP: line(c, 4, 8, 19, 8); poly(c, false, 15, 4, 19, 8, 15, 12); line(c, 20, 16, 5, 16); poly(c, false, 9, 12, 5, 16, 9, 20); break;
            case TAG: poly(c, true, 3, 12, 12, 3, 21, 3, 21, 12, 12, 21); fill(); circle(c, 16.5f, 7.5f, 1.6f); break;
            case WARN: poly(c, true, 12, 3, 22, 20, 2, 20); line(c, 12, 9, 12, 14); fill(); circle(c, 12, 17, 1.2f); break;
            case HELP: circle(c, 12, 12, 9); arc(c, 9, 6, 15, 12, 190, 250); line(c, 12, 12, 12, 14); fill(); circle(c, 12, 17, 1.2f); break;
            case RESTART: arc(c, 4, 4, 20, 20, 300, 300); poly(c, false, 20, 3, 20, 9, 14, 9); break;
            case FOLDER: poly(c, true, 3, 6, 9, 6, 11, 8, 21, 8, 21, 19, 3, 19); break;
            case IMAGE: rrect(c, 3, 4, 21, 20); poly(c, false, 3, 17, 9, 11, 14, 16, 17, 13, 21, 17); circle(c, 16, 8.5f, 1.7f); break;
            case CLOCK: circle(c, 12, 12, 9); poly(c, false, 12, 7, 12, 12, 16, 14); break;
            case SECTION: line(c, 4, 6, 20, 6); line(c, 4, 12, 20, 12); line(c, 4, 18, 14, 18); break;
            case GRID: rrect(c, 4, 4, 20, 20); line(c, 9.3f, 4, 9.3f, 20); line(c, 14.7f, 4, 14.7f, 20); line(c, 4, 9.3f, 20, 9.3f); line(c, 4, 14.7f, 20, 14.7f); break;
            case SPEED: arc(c, 3, 5, 21, 23, 180, 180); line(c, 12, 14, 17, 8); break;
            case SELECT_ALL: dashed(c); fill(); rect(c, 8, 8, 16, 16); break;
            case DESELECT: dashed(c); line(c, 8, 8, 16, 16); line(c, 16, 8, 8, 16); break;
            case ZIP: rrect(c, 5, 3, 19, 21); line(c, 12, 3, 12, 6); line(c, 10, 7, 14, 7); line(c, 12, 8, 12, 10); line(c, 10, 11, 14, 11); rect(c, 10, 13, 14, 17); break;
            case SIDE_LEFT: case SIDE_RIGHT: rrect(c, 3, 5, 21, 19); line(c, 12, 5, 12, 19);
                fill(); if (id == SIDE_LEFT) rect(c, 5, 7, 10.5f, 17); else rect(c, 13.5f, 7, 19, 17); break;
            case MAGNET: poly(c, false, 6, 4, 6, 12); arc(c, 6, 6, 18, 18, 0, 180); poly(c, false, 18, 12, 18, 4);
                line(c, 4, 7, 8, 7); line(c, 16, 7, 20, 7); break;
            case METRONOME: poly(c, true, 9, 3, 15, 3, 19, 21, 5, 21); line(c, 12, 17, 17, 6); line(c, 7, 16, 17, 16); break;
            case TICK: circle(c, 12, 12, 4); line(c, 12, 3, 12, 5); line(c, 12, 19, 12, 21); line(c, 3, 12, 5, 12); line(c, 19, 12, 21, 12);
                line(c, 5.5f, 5.5f, 7, 7); line(c, 17, 17, 18.5f, 18.5f); line(c, 18.5f, 5.5f, 17, 7); line(c, 7, 17, 5.5f, 18.5f); break;
            case SECTION_COPY: rrect(c, 4, 3, 20, 10); rrect(c, 4, 14, 20, 21); poly(c, false, 9, 11, 12, 13.5f, 15, 11); break;
            case CALIBRATE: circle(c, 12, 12, 8.5f); circle(c, 12, 12, 4.5f); fill(); circle(c, 12, 12, 1.6f); stroke();
                line(c, 12, 1.5f, 12, 4); line(c, 12, 20, 12, 22.5f); line(c, 1.5f, 12, 4, 12); line(c, 20, 12, 22.5f, 12); break;
            case WAVE: line(c, 3, 12, 3, 12); line(c, 6, 9, 6, 15); line(c, 9, 5, 9, 19); line(c, 12, 8, 12, 16); line(c, 15, 3, 15, 21);
                line(c, 18, 9, 18, 15); line(c, 21, 11, 21, 13); break;
            case TAP: circle(c, 12, 10, 3); arc(c, 5, 3, 19, 17, 200, 140); poly(c, false, 10, 13, 10, 21); poly(c, false, 14, 13, 14, 21); break;
            case SAVE: poly(c, true, 4, 4, 17, 4, 20, 7, 20, 20, 4, 20); rect(c, 8, 4, 15, 9); rrect(c, 7, 13, 17, 20); break;
            case CHEVRON: poly(c, false, 9, 5, 16, 12, 9, 19); break;
            case STAR: poly(c, true, 12, 3, 14.6f, 9, 21, 9.5f, 16, 13.8f, 17.6f, 20.5f, 12, 17, 6.4f, 20.5f, 8, 13.8f, 3, 9.5f, 9.4f, 9); break;
            case SPARK: line(c, 12, 3, 12, 8); line(c, 12, 16, 12, 21); line(c, 3, 12, 8, 12); line(c, 16, 12, 21, 12);
                line(c, 6, 6, 8.5f, 8.5f); line(c, 15.5f, 15.5f, 18, 18); line(c, 18, 6, 15.5f, 8.5f); line(c, 8.5f, 15.5f, 6, 18); break;
            default: circle(c, 12, 12, 6);
        }
        c.restore();
    }

    private static void fill() { P.setStyle(Paint.Style.FILL); }
    private static void stroke() { P.setStyle(Paint.Style.STROKE); }

    private static void line(Canvas c, float x1, float y1, float x2, float y2) {
        Paint.Style s = P.getStyle(); P.setStyle(Paint.Style.STROKE);
        c.drawLine(x1, y1, x2, y2, P); P.setStyle(s);
    }

    private static void poly(Canvas c, boolean close, float... xy) {
        PATH.reset();
        PATH.moveTo(xy[0], xy[1]);
        for (int i = 2; i + 1 < xy.length; i += 2) PATH.lineTo(xy[i], xy[i + 1]);
        if (close) PATH.close();
        c.drawPath(PATH, P);
    }

    private static void rect(Canvas c, float l, float t, float r, float b) { c.drawRect(l, t, r, b, P); }
    private static void rrect(Canvas c, float l, float t, float r, float b) { R.set(l, t, r, b); c.drawRoundRect(R, 2, 2, P); }
    private static void circle(Canvas c, float x, float y, float r) { c.drawCircle(x, y, r, P); }
    private static void arc(Canvas c, float l, float t, float r, float b, float start, float sweep) {
        R.set(l, t, r, b); Paint.Style s = P.getStyle(); P.setStyle(Paint.Style.STROKE); c.drawArc(R, start, sweep, false, P); P.setStyle(s);
    }
    private static void dashed(Canvas c) {
        Paint.Style s = P.getStyle(); P.setStyle(Paint.Style.STROKE);
        float[][] seg = {{4, 4, 8, 4}, {11, 4, 13, 4}, {16, 4, 20, 4}, {20, 4, 20, 8}, {20, 11, 20, 13}, {20, 16, 20, 20},
                {20, 20, 16, 20}, {13, 20, 11, 20}, {8, 20, 4, 20}, {4, 20, 4, 16}, {4, 13, 4, 11}, {4, 8, 4, 4}};
        for (float[] q : seg) c.drawLine(q[0], q[1], q[2], q[3], P);
        P.setStyle(s);
    }
}
