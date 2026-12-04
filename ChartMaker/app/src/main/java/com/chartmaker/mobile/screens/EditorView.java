package com.chartmaker.mobile.screens;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.VelocityTracker;
import android.view.View;

import com.chartmaker.core.edit.ChartEditor;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Section;
import com.chartmaker.mobile.audio.WaveformLoader;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;

/**
 * The chart grid. Time runs downward; the play head is a fixed line near the top.
 * Tools: NOTES (tap = add / tap note = delete / drag = hold length), SELECT (tap = toggle, drag empty = box
 * select, drag selection = move, drag hold end = resize), SCROLL. Pinch = zoom, two fingers or the left
 * time ruler = scroll in any tool.
 */
public class EditorView extends View {

    public interface Host {
        void onSelectionChanged();
        void onTimeChanged(boolean byUser);
        void onUserSeekStart();
        void onEdited(String what);
    }

    public static final int TOOL_NOTES = 0, TOOL_SELECT = 1, TOOL_SCROLL = 2;
    public static final int SIDE_BOTH = 0, SIDE_PLAYER = 1, SIDE_OPPONENT = 2;

    private ChartEditor ed;
    private Chart chart;
    private Host host;

    private double time = 0;
    private float stepPx;
    private int sideMode = SIDE_BOTH;
    private int tool = TOOL_NOTES;
    private int snapDiv = 4;
    private String noteType = "";
    private boolean playing;
    private byte[] wave;
    private double waveOffsetMs;

    private final IdentityHashMap<Note, Boolean> selection = new IdentityHashMap<Note, Boolean>();
    private int[] columns = {4, 5, 6, 7, 0, 1, 2, 3};

    // geometry
    private float gutter, colW, gridX0, sideGap, headH, playY;

    // paints & scratch objects (no allocation in onDraw)
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint textP = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rf = new RectF();
    private final Path arrow = new Path();
    private float arrowFor = -1;

    // touch state
    private static final int M_NONE = 0, M_SCROLL = 1, M_PENDING_ADD = 2, M_HOLD_DRAG = 3, M_PENDING_REMOVE = 4,
            M_PENDING_SELECT = 5, M_MOVE_PENDING = 6, M_MOVE = 7, M_RUBBER_PENDING = 8, M_RUBBER = 9, M_RESIZE = 10,
            M_TWO = 11, M_IGNORE = 12;
    private int mode = M_NONE;
    private float downX, downY, lastX, lastY, slop;
    private double downT;
    private boolean scrollStarted;
    private Note target, ghost;
    private double moveDt;
    private int moveDcol;
    private double rubberT0, rubberT1;
    private float rubberX0, rubberX1;
    private VelocityTracker vt;
    private final ScaleGestureDetector scaler;
    private float twoY;

    // fling / autoscroll
    private double flingVel; // chart ms per second
    private long lastFrameNanos;
    private float autoVel; // px per second
    private final long[] flashAt = new long[8];

    private int cachedRev = -1;
    private double maxHold = 0;
    private double[] starts = new double[]{0, 1};

    public EditorView(Context c) {
        super(c);
        stepPx = U.dpf(26);
        slop = U.dpf(9);
        textP.setTextSize(U.sp(10.5f));
        stroke.setStyle(Paint.Style.STROKE);
        scaler = new ScaleGestureDetector(c, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override public boolean onScale(ScaleGestureDetector d) {
                float f = d.getCurrentSpanY() > U.dpf(40) && d.getPreviousSpanY() > U.dpf(40) ? d.getCurrentSpanY() / d.getPreviousSpanY() : d.getScaleFactor();
                if (Float.isNaN(f) || Float.isInfinite(f) || f <= 0) return true;
                setStepPx(stepPx * f);
                return true;
            }
        });
        setFocusable(true);
    }

    // ------------------------------------------------------------------ configuration

    public void bind(ChartEditor e, Host h) { ed = e; chart = e.chart; host = h; cachedRev = -1; invalidate(); }

    public double getTime() { return time; }
    public void setTime(double t) { time = clampTime(t); invalidate(); }
    public void setPlaying(boolean p) { playing = p; if (p) { flingVel = 0; } invalidate(); }

    public float getStepPx() { return stepPx; }
    public void setStepPx(float px) {
        stepPx = Math.max(U.dpf(7), Math.min(U.dpf(140), px));
        invalidate();
    }

    public int getSideMode() { return sideMode; }
    public void setSideMode(int m) {
        sideMode = m;
        columns = m == SIDE_PLAYER ? new int[]{0, 1, 2, 3} : (m == SIDE_OPPONENT ? new int[]{4, 5, 6, 7} : new int[]{4, 5, 6, 7, 0, 1, 2, 3});
        requestLayout();
        invalidate();
    }

    public int getTool() { return tool; }
    public void setTool(int t) { tool = t; resetGesture(); invalidate(); }
    public int getSnap() { return snapDiv; }
    public void setSnap(int d) { snapDiv = Math.max(1, d); invalidate(); }
    public String getNoteType() { return noteType; }
    public void setNoteType(String t) { noteType = t == null ? "" : t; }
    public void setWaveform(byte[] w, double offsetMs) { wave = w; waveOffsetMs = offsetMs; invalidate(); }

    public List<Note> getSelection() {
        // keep chart order
        ArrayList<Note> l = new ArrayList<Note>();
        if (selection.isEmpty()) return l;
        for (Note n : chart.notes) if (selection.containsKey(n)) l.add(n);
        return l;
    }
    public int selectionSize() { return selection.size(); }
    public void setSelection(List<Note> notes) {
        selection.clear();
        if (notes != null) for (Note n : notes) selection.put(n, Boolean.TRUE);
        if (host != null) host.onSelectionChanged();
        invalidate();
    }
    public void clearSelection() { setSelection(null); }

    /** Removes notes no longer in the chart (after undo/redo or external edits). */
    public void pruneSelection() {
        if (selection.isEmpty()) return;
        IdentityHashMap<Note, Boolean> present = new IdentityHashMap<Note, Boolean>();
        for (Note n : chart.notes) present.put(n, Boolean.TRUE);
        ArrayList<Note> dead = new ArrayList<Note>();
        for (Note n : selection.keySet()) if (!present.containsKey(n)) dead.add(n);
        for (Note n : dead) selection.remove(n);
    }

    public void selectRange(double t0, double t1, boolean visibleOnly) {
        ArrayList<Note> l = new ArrayList<Note>();
        for (Note n : chart.notes) {
            if (n.time >= t0 && n.time < t1 && (!visibleOnly || colOf(n.data) >= 0)) l.add(n);
        }
        setSelection(l);
    }

    public void flash(int data) { if (data >= 0 && data < 8) flashAt[data] = System.nanoTime(); }

    // ------------------------------------------------------------------ math

    public double snapMs() { return chart.msPerBeat() / snapDiv; }
    private double pxPerMs() { return stepPx / (chart.msPerBeat() / 4.0); }
    private float yOf(double t) { return (float) (playY + (t - time) * pxPerMs()); }
    private double timeAt(float y) { return time + (y - playY) / pxPerMs(); }
    private double snapFloor(double t) { double s = snapMs(); return Math.floor(t / s + 1e-6) * s; }
    private double snapRound(double t) { double s = snapMs(); return Math.rint(t / s) * s; }

    public double maxTime() {
        double end = chart.durationMs();
        if (chart.audioLengthMs > 0) end = Math.max(end, chart.audioLengthMs + chart.audioOffsetMs);
        return end;
    }

    private double clampTime(double t) { return Math.max(0, Math.min(maxTime(), t)); }

    private int colOf(int data) {
        for (int i = 0; i < columns.length; i++) if (columns[i] == data) return i;
        return -1;
    }

    private float colX(int i) {
        float x = gridX0 + i * colW;
        if (columns.length == 8 && i >= 4) x += sideGap;
        return x;
    }

    private int colAt(float x) {
        for (int i = 0; i < columns.length; i++) {
            float cx = colX(i);
            if (x >= cx && x < cx + colW) return i;
        }
        if (x >= gridX0 && columns.length == 8 && x >= colX(3) + colW && x < colX(4)) return 4;
        return -1;
    }

    private void layoutGeometry() {
        int w = getWidth(), h = getHeight();
        gutter = U.dpf(50);
        sideGap = columns.length == 8 ? U.dpf(6) : 0;
        gridX0 = gutter;
        colW = (w - gutter - sideGap - U.dpf(4)) / columns.length;
        headH = Math.max(U.dpf(14), Math.min(colW * 0.62f, Math.max(stepPx * 0.92f, U.dpf(16))));
        headH = Math.min(headH, U.dpf(40));
        playY = Math.max(U.dpf(56), h * 0.2f);
        if (chart != null && cachedRev != chart.revision) {
            cachedRev = chart.revision;
            maxHold = 0;
            for (Note n : chart.notes) if (n.length > maxHold) maxHold = n.length;
        }
        starts = chart.sectionStarts();
    }

    // ------------------------------------------------------------------ drawing

    /** Short feedback animation for a placed / deleted note. */
    private static final class Fx {
        final int data; final double time, len; final long start; final boolean add;
        Fx(int d, double t, double l, boolean a) { data = d; time = t; len = l; add = a; start = System.nanoTime(); }
    }
    private final ArrayList<Fx> fx = new ArrayList<Fx>();
    private static final float FX_SECONDS = 0.22f;
    private android.graphics.LinearGradient glow;
    private float glowFor = -1;

    private void addFx(Note n, boolean add) {
        if (n == null) return;
        if (fx.size() > 16) fx.remove(0);
        fx.add(new Fx(n.data, n.time, n.length, add));
    }

    @Override
    protected void onDraw(Canvas c) {
        if (chart == null) return;
        layoutGeometry();
        int w = getWidth(), h = getHeight();
        c.drawColor(Theme.bg);
        double tTop = timeAt(0), tBot = timeAt(h);
        double mpb = chart.msPerBeat();
        long now = System.nanoTime();
        boolean animating = false;

        // ruler background
        fill.setColor(Theme.surface);
        c.drawRect(0, 0, gutter, h, fill);

        // columns background + focused side of each section
        float gridRight = colX(columns.length - 1) + colW;
        for (int i = 0; i < columns.length; i++) {
            fill.setColor((i % 2 == 0) ? Theme.gridA : Theme.gridB);
            c.drawRect(colX(i), 0, colX(i) + colW, h, fill);
        }
        int firstSec = Math.max(0, chart.sectionIndexAt(Math.max(0, tTop)));
        for (int s = firstSec; s < chart.sections.size(); s++) {
            float y0 = yOf(starts[s]), y1 = yOf(starts[s + 1]);
            if (y0 > h) break;
            Section sec = chart.sections.get(s);
            int focusSide = sec.mustHit ? 0 : 1; // 0 player, 1 opponent
            int sideColor = sec.mustHit ? Theme.accent : Theme.warn;
            float fy0 = Math.max(0, y0), fy1 = Math.min(h, y1);
            boolean any = false;
            float bx = 0;
            for (int i = 0; i < columns.length; i++) {
                if ((columns[i] >> 2) != focusSide) continue;
                fill.setColor(Theme.gridFocus);
                c.drawRect(colX(i), fy0, colX(i) + colW, fy1, fill);
                if (!any) { bx = colX(i); any = true; }
            }
            if (any) { // thin bar marking the side in focus (camera / who sings)
                fill.setColor(Theme.alpha(sideColor, 0.75f));
                c.drawRect(bx, fy0, bx + U.dpf(3), fy1, fill);
            }
        }
        // outside the chart (before 0 / after the end)
        fill.setColor(Theme.alpha(Theme.bg, 0.78f));
        float y0 = yOf(0);
        if (y0 > 0) c.drawRect(gridX0, 0, gridRight, y0, fill);
        float yEnd = yOf(chart.durationMs());
        if (yEnd < h) c.drawRect(gridX0, Math.max(0, yEnd), gridRight, h, fill);

        // waveform (aligned with the audio offset)
        if (wave != null) drawWave(c, h, gridRight);

        // grid lines: steps, beats (+ beat numbers on the ruler)
        double stepMs = mpb / 4;
        long firstStep = (long) Math.floor(Math.max(0, tTop) / stepMs);
        float minGap = U.dpf(5);
        boolean beatNums = stepPx * 4 > U.dpf(30);
        textP.setTextAlign(Paint.Align.RIGHT);
        for (long k = firstStep; ; k++) {
            double t = k * stepMs;
            if (t > tBot || t > chart.durationMs()) break;
            float y = yOf(t);
            if (k % 4 == 0) {
                stroke.setColor(Theme.beatLine);
                stroke.setStrokeWidth(U.dpf(1));
                if (beatNums) {
                    int si = chart.sectionIndexAt(t + 0.5);
                    long beatInSec = Math.round((t - starts[si]) / mpb);
                    if (beatInSec > 0) {
                        textP.setColor(Theme.textFaint);
                        textP.setTextSize(U.sp(10));
                        c.drawText(String.valueOf(beatInSec + 1), gutter - U.dpf(6), y + U.sp(4), textP);
                    }
                }
            } else {
                if (stepPx < minGap) continue;
                stroke.setColor(Theme.stepLine);
                stroke.setStrokeWidth(1);
            }
            c.drawLine(gridX0, y, gridRight, y, stroke);
        }
        textP.setTextAlign(Paint.Align.LEFT);
        // finer snap ticks (triplets etc.) when zoomed in
        double sm = snapMs();
        if (snapDiv > 4 && sm * pxPerMs() > U.dpf(6)) {
            stroke.setColor(Theme.alpha(Theme.stepLine, 0.9f));
            stroke.setStrokeWidth(1);
            long fk = (long) Math.floor(Math.max(0, tTop) / sm);
            for (long k = fk; ; k++) {
                double t = k * sm;
                if (t > tBot || t > chart.durationMs()) break;
                float y = yOf(t);
                for (int i = 0; i < columns.length; i++) c.drawLine(colX(i) + colW * 0.4f, y, colX(i) + colW * 0.6f, y, stroke);
            }
        }
        // section lines and badges
        for (int s = firstSec; s <= chart.sections.size(); s++) {
            float y = yOf(starts[s]);
            if (y > h) break;
            if (y < -U.dpf(48)) continue;
            stroke.setColor(Theme.sectionLine);
            stroke.setStrokeWidth(U.dpf(2));
            c.drawLine(0, y, gridRight, y, stroke);
            if (s < chart.sections.size()) {
                boolean must = chart.sections.get(s).mustHit;
                textP.setTextSize(U.sp(11));
                textP.setFakeBoldText(true);
                String lbl = "S" + (s + 1);
                float tw = textP.measureText(lbl);
                rf.set(U.dpf(4), y + U.dpf(4), U.dpf(4) + tw + U.dpf(10), y + U.dpf(4) + U.sp(17));
                fill.setColor(Theme.alpha(Theme.accent, 0.2f));
                c.drawRoundRect(rf, U.dpf(6), U.dpf(6), fill);
                textP.setColor(Theme.accent);
                c.drawText(lbl, rf.left + U.dpf(5), rf.bottom - U.sp(4.5f), textP);
                textP.setFakeBoldText(false);
                textP.setColor(Theme.textDim);
                textP.setTextSize(U.sp(9.5f));
                c.drawText(fmt(starts[s]), U.dpf(5), rf.bottom + U.sp(12), textP);
                textP.setColor(must ? Theme.accent : Theme.warn);
                textP.setFakeBoldText(true);
                c.drawText(must ? "JOG" : "OPO", U.dpf(5), rf.bottom + U.sp(24), textP);
                textP.setFakeBoldText(false);
            }
        }
        // ruler separator and the gap between the two sides
        stroke.setColor(Theme.line);
        stroke.setStrokeWidth(1);
        c.drawLine(gutter - 0.5f, 0, gutter - 0.5f, h, stroke);
        if (columns.length == 8) {
            fill.setColor(Theme.line);
            c.drawRect(colX(3) + colW, 0, colX(4), h, fill);
        }

        // notes
        double from = tTop - maxHold - 1, to = tBot + 1;
        int startIdx = lowerBound(from);
        boolean moving = mode == M_MOVE;
        for (int i = startIdx; i < chart.notes.size(); i++) {
            Note n = chart.notes.get(i);
            if (n.time > to) break;
            int col = colOf(n.data);
            if (col < 0) continue;
            if (n.end() < tTop - 1) continue;
            boolean sel = selection.containsKey(n);
            double len = n.length;
            if (mode == M_RESIZE && n == target && ghost != null) len = ghost.length;
            float scale = 1f;
            for (int k = fx.size() - 1; k >= 0; k--) {
                Fx f = fx.get(k);
                if (f.add && f.data == n.data && Math.abs(f.time - n.time) < 0.5) {
                    float age = (now - f.start) / 1e9f / FX_SECONDS;
                    if (age < 1) scale = 0.55f + 0.45f * overshoot(age);
                }
            }
            drawNote(c, col, n.data, n.time, len, n.type, sel, moving && sel ? 0.35f : 1f, scale);
        }
        // place / delete feedback
        for (int k = fx.size() - 1; k >= 0; k--) {
            Fx f = fx.get(k);
            float age = (now - f.start) / 1e9f / FX_SECONDS;
            if (age >= 1) { fx.remove(k); continue; }
            animating = true;
            int col = colOf(f.data);
            if (col < 0) continue;
            float cx = colX(col) + colW / 2f, cy = yOf(f.time) + headH / 2f;
            if (f.add) { // ring
                stroke.setColor(Theme.alpha(Theme.NOTE[f.data & 3], 0.7f * (1 - age)));
                stroke.setStrokeWidth(U.dpf(2.5f) * (1 - age) + 1);
                c.drawCircle(cx, cy, colW * (0.35f + 0.45f * age), stroke);
            } else { // the deleted note grows and fades out
                drawNote(c, col, f.data, f.time, 0, "", false, 0.6f * (1 - age), 1f + 0.35f * age);
            }
        }
        // move preview
        if (moving) {
            for (Note n : selection.keySet()) {
                int col = colOf(n.data);
                if (col < 0) continue;
                int nc = Math.max(0, Math.min(columns.length - 1, col + moveDcol));
                drawNote(c, nc, columns[nc], Math.max(0, n.time + moveDt), n.length, n.type, true, 0.9f, 1f);
            }
        }
        // ghost of the note being placed
        if (ghost != null && (mode == M_PENDING_ADD || mode == M_HOLD_DRAG)) {
            int col = colOf(ghost.data);
            if (col >= 0) drawNote(c, col, ghost.data, ghost.time, ghost.length, ghost.type, false, 0.55f, 1f);
        }
        // rubber band
        if (mode == M_RUBBER) {
            float ra = yOf(Math.min(rubberT0, rubberT1)), rb = yOf(Math.max(rubberT0, rubberT1));
            rf.set(Math.min(rubberX0, rubberX1), ra, Math.max(rubberX0, rubberX1), rb);
            fill.setColor(Theme.alpha(Theme.selection, 0.14f));
            c.drawRoundRect(rf, U.dpf(4), U.dpf(4), fill);
            stroke.setColor(Theme.selection);
            stroke.setStrokeWidth(U.dpf(1.5f));
            c.drawRoundRect(rf, U.dpf(4), U.dpf(4), stroke);
        }

        // play line with glow and receptors
        float gh = U.dpf(18);
        if (glowFor != playY) {
            glowFor = playY;
            glow = new android.graphics.LinearGradient(0, playY - gh, 0, playY + gh,
                    new int[]{0, Theme.alpha(Theme.playLine, playing ? 0.3f : 0.18f), 0}, null, android.graphics.Shader.TileMode.CLAMP);
        }
        fill.setShader(glow);
        c.drawRect(gutter, playY - gh, w, playY + gh, fill);
        fill.setShader(null);
        boolean anyFlash = false;
        for (int i = 0; i < columns.length; i++) {
            int d = columns[i];
            float age = (now - flashAt[d]) / 1e9f;
            float a = age < 0.15f ? 1f - age / 0.15f : 0f;
            if (a > 0) anyFlash = true;
            float cx = colX(i) + colW / 2f;
            float sz = Math.min(colW * 0.78f, headH) * (1f + 0.12f * a);
            rf.set(cx - sz / 2, playY - sz / 2, cx + sz / 2, playY + sz / 2);
            fill.setColor(Theme.alpha(Theme.NOTE[d & 3], 0.12f + 0.65f * a));
            c.drawRoundRect(rf, sz * 0.3f, sz * 0.3f, fill);
            stroke.setColor(Theme.alpha(Theme.NOTE[d & 3], 0.55f + 0.45f * a));
            stroke.setStrokeWidth(U.dpf(1.5f));
            c.drawRoundRect(rf, sz * 0.3f, sz * 0.3f, stroke);
            drawArrow(c, cx, playY, sz * 0.6f, d & 3, Theme.alpha(Theme.text, 0.5f + 0.5f * a));
        }
        stroke.setColor(Theme.playLine);
        stroke.setStrokeWidth(U.dpf(2));
        c.drawLine(gutter, playY, w, playY, stroke);
        // time pill on the ruler
        textP.setTextSize(U.sp(10));
        textP.setFakeBoldText(true);
        String ts = fmt(time);
        float tw = textP.measureText(ts);
        rf.set(U.dpf(2), playY - U.sp(8), Math.max(gutter - U.dpf(2), U.dpf(2) + tw + U.dpf(8)), playY + U.sp(8));
        fill.setColor(Theme.playLine);
        c.drawRoundRect(rf, U.dpf(8), U.dpf(8), fill);
        textP.setColor(0xFFFFFFFF);
        textP.setTextAlign(Paint.Align.CENTER);
        c.drawText(ts, (rf.left + rf.right) / 2, playY + U.sp(3.5f), textP);
        textP.setTextAlign(Paint.Align.LEFT);
        textP.setFakeBoldText(false);

        if (chart.notes.isEmpty() && !playing) drawEmptyHint(c, gridRight, h);

        if ((anyFlash || animating) && !playing) postInvalidateOnAnimation();
    }

    private static float overshoot(float t) {
        t = Math.max(0, Math.min(1, t)) - 1;
        float s = 2.2f;
        return t * t * ((s + 1) * t + s) + 1;
    }

    private void drawEmptyHint(Canvas c, float gridRight, int h) {
        String l1 = tool == TOOL_NOTES ? "Toque na grade para colocar uma nota" : "Escolha a ferramenta Notas para colocar notas";
        String l2 = "Arraste para baixo = nota longa (hold)";
        String l3 = "Régua à esquerda ou 2 dedos = rolar · pinça = zoom";
        float cx = (gridX0 + gridRight) / 2;
        float bw = Math.min(gridRight - gridX0 - U.dpf(16), U.dpf(340));
        float top = h * 0.5f;
        rf.set(cx - bw / 2, top, cx + bw / 2, top + U.sp(76));
        fill.setColor(Theme.alpha(Theme.surface3, 0.94f));
        c.drawRoundRect(rf, U.dpf(Theme.R_L), U.dpf(Theme.R_L), fill);
        stroke.setColor(Theme.alpha(Theme.accent, 0.5f));
        stroke.setStrokeWidth(U.dpf(1));
        c.drawRoundRect(rf, U.dpf(Theme.R_L), U.dpf(Theme.R_L), stroke);
        textP.setTextAlign(Paint.Align.CENTER);
        textP.setColor(Theme.text);
        textP.setTextSize(U.sp(14));
        textP.setFakeBoldText(true);
        drawFit(c, l1, cx, top + U.sp(26), bw - U.dpf(16));
        textP.setFakeBoldText(false);
        textP.setColor(Theme.textDim);
        textP.setTextSize(U.sp(12));
        drawFit(c, l2, cx, top + U.sp(46), bw - U.dpf(16));
        drawFit(c, l3, cx, top + U.sp(64), bw - U.dpf(16));
        textP.setTextAlign(Paint.Align.LEFT);
    }

    /** Draws text shrinking it to fit maxW. */
    private void drawFit(Canvas c, String s, float x, float y, float maxW) {
        float size = textP.getTextSize();
        float w = textP.measureText(s);
        if (w > maxW) textP.setTextSize(size * maxW / w);
        c.drawText(s, x, y, textP);
        textP.setTextSize(size);
    }

    private void drawWave(Canvas c, int h, float gridRight) {
        float cx = (gridX0 + gridRight) / 2f;
        float half = (gridRight - gridX0) * 0.44f;
        fill.setColor(Theme.alpha(Theme.accent, Theme.light ? 0.15f : 0.12f));
        int step = Math.max(2, U.dp(1.5f));
        for (int y = 0; y < h; y += step) {
            double a = timeAt(y) - waveOffsetMs, b = timeAt(y + step) - waveOffsetMs;
            int i0 = (int) Math.floor(a * WaveformLoader.RATE / 1000.0), i1 = (int) Math.ceil(b * WaveformLoader.RATE / 1000.0);
            if (i1 < 0 || i0 >= wave.length) continue;
            i0 = Math.max(0, i0); i1 = Math.min(wave.length - 1, Math.max(i0, i1));
            int m = 0;
            for (int i = i0; i <= i1; i++) { int v = wave[i] & 255; if (v > m) m = v; }
            if (m == 0) continue;
            float hw = half * m / 255f;
            c.drawRect(cx - hw, y, cx + hw, y + step, fill);
        }
    }

    private void drawNote(Canvas c, int col, int data, double t, double len, String type, boolean selected, float alpha, float scale) {
        float x = colX(col), y = yOf(t);
        float pad = Math.max(U.dpf(2), colW * 0.08f);
        int color = Theme.NOTE[data & 3];
        float cx = x + colW / 2f;
        if (len > 0) {
            float ye = yOf(t + len);
            float tw = Math.max(U.dpf(7), colW * 0.28f);
            rf.set(cx - tw / 2, y + headH / 2, cx + tw / 2, Math.max(ye, y + headH / 2 + 1));
            fill.setColor(Theme.alpha(color, 0.5f * alpha));
            c.drawRoundRect(rf, tw / 2, tw / 2, fill);
            // brighter core and a darker end cap
            float core = tw * 0.3f;
            rf.set(cx - core / 2, y + headH / 2, cx + core / 2, Math.max(ye - tw / 2, y + headH / 2 + 1));
            fill.setColor(Theme.alpha(Theme.shade(color, 0.35f), 0.55f * alpha));
            c.drawRect(rf, fill);
            if (ye > y + headH) {
                fill.setColor(Theme.alpha(Theme.shade(color, -0.25f), 0.9f * alpha));
                c.drawCircle(cx, ye - tw / 2, tw / 2, fill);
            }
            if (selected) { // resize handle
                fill.setColor(Theme.alpha(Theme.selection, alpha));
                c.drawCircle(cx, ye, U.dpf(7), fill);
                fill.setColor(Theme.alpha(0xFFFFFFFF, alpha));
                c.drawCircle(cx, ye, U.dpf(3), fill);
            }
        }
        float hw = (colW - 2 * pad) * scale / 2f, hh = headH * scale / 2f;
        float cy = y + headH / 2f;
        rf.set(cx - hw, cy - hh, cx + hw, cy + hh);
        boolean typed = type != null && !type.isEmpty();
        float r = Math.min(U.dpf(10), hh * 0.7f);
        int body = typed ? U.blend(color, 0xFF000000, 0.45f) : color;
        // base (gives the note some depth)
        float depth = Math.min(U.dpf(2.5f), hh * 0.18f);
        rf.offset(0, depth);
        fill.setColor(Theme.alpha(Theme.shade(body, -0.45f), alpha));
        c.drawRoundRect(rf, r, r, fill);
        rf.offset(0, -depth);
        fill.setColor(Theme.alpha(body, alpha));
        c.drawRoundRect(rf, r, r, fill);
        // soft top highlight
        float bottom = rf.bottom;
        rf.bottom = rf.top + (rf.bottom - rf.top) * 0.48f;
        fill.setColor(Theme.alpha(0xFFFFFFFF, 0.14f * alpha));
        c.drawRoundRect(rf, r, r, fill);
        rf.bottom = bottom;
        stroke.setColor(Theme.alpha(typed ? color : Theme.shade(color, -0.4f), alpha));
        stroke.setStrokeWidth(typed ? U.dpf(2) : U.dpf(1));
        c.drawRoundRect(rf, r, r, stroke);
        drawArrow(c, cx, cy, Math.min(hh * 2, hw * 2) * 0.62f, data & 3, Theme.alpha(0xFFFFFFFF, 0.95f * alpha));
        if (typed && headH > U.dpf(14)) {
            textP.setColor(Theme.alpha(0xFFFFFFFF, alpha));
            textP.setTextSize(U.sp(9));
            textP.setFakeBoldText(true);
            c.drawText(type.substring(0, 1).toUpperCase(), rf.left + U.dpf(3), rf.top + U.sp(9), textP);
            textP.setFakeBoldText(false);
        }
        if (selected) {
            rf.inset(-U.dpf(2.5f), -U.dpf(2.5f));
            stroke.setColor(Theme.alpha(Theme.selection, 0.35f * alpha));
            stroke.setStrokeWidth(U.dpf(5));
            c.drawRoundRect(rf, r + U.dpf(2), r + U.dpf(2), stroke);
            stroke.setColor(Theme.alpha(Theme.selection, alpha));
            stroke.setStrokeWidth(U.dpf(2));
            c.drawRoundRect(rf, r + U.dpf(2), r + U.dpf(2), stroke);
        }
    }

    /** Arrow glyph pointing LEFT/DOWN/UP/RIGHT (dir 0..3). */
    private void drawArrow(Canvas c, float cx, float cy, float size, int dir, int color) {
        if (size != arrowFor) {
            arrowFor = size;
            float s = size / 2f;
            arrow.reset();
            arrow.moveTo(0, -s);
            arrow.lineTo(s, 0);
            arrow.lineTo(s * 0.38f, 0);
            arrow.lineTo(s * 0.38f, s);
            arrow.lineTo(-s * 0.38f, s);
            arrow.lineTo(-s * 0.38f, 0);
            arrow.lineTo(-s, 0);
            arrow.close();
        }
        float rot = dir == 0 ? -90 : (dir == 1 ? 180 : (dir == 2 ? 0 : 90));
        fill.setColor(color);
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.drawPath(arrow, fill);
        c.restore();
    }

    private int lowerBound(double t) {
        int lo = 0, hi = chart.notes.size();
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (chart.notes.get(mid).time < t) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    static String fmt(double ms) {
        if (ms < 0) ms = 0;
        long t = Math.round(ms);
        long m = t / 60000, s = (t / 1000) % 60, r = (t % 1000) / 10;
        return m + ":" + (s < 10 ? "0" : "") + s + "." + (r < 10 ? "0" : "") + r;
    }

    // ------------------------------------------------------------------ hit testing

    private Note hitNote(float x, float y) {
        int col = colAt(x);
        if (col < 0) return null;
        int data = columns[col];
        double tA = timeAt(y - headH - U.dpf(6)), tB = timeAt(y + U.dpf(6));
        Note best = null;
        float bestD = Float.MAX_VALUE;
        for (int i = lowerBound(tA); i < chart.notes.size(); i++) {
            Note n = chart.notes.get(i);
            if (n.time > tB) break;
            if (n.data != data) continue;
            float d = Math.abs(yOf(n.time) + headH / 2 - y);
            if (d < bestD) { bestD = d; best = n; }
        }
        return best;
    }

    /** End of a hold (resize handle) near the touch point. */
    private Note hitTail(float x, float y) {
        int col = colAt(x);
        if (col < 0) return null;
        int data = columns[col];
        float tol = U.dpf(16);
        for (int i = lowerBound(timeAt(y) - maxHold - 1); i < chart.notes.size(); i++) {
            Note n = chart.notes.get(i);
            if (n.time > timeAt(y + tol)) break;
            if (n.data != data || n.length <= 0) continue;
            if (Math.abs(yOf(n.end()) - y) <= tol && yOf(n.end()) - yOf(n.time) > headH * 0.8f) return n;
        }
        return null;
    }

    // ------------------------------------------------------------------ touch

    private void resetGesture() {
        mode = M_NONE;
        target = null;
        ghost = null;
        autoVel = 0;
        scrollStarted = false;
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (chart == null) return false;
        try {
            return handleTouch(e);
        } catch (RuntimeException ex) {
            android.util.Log.e("ChartMaker", "touch", ex);
            resetGesture();
            invalidate();
            return true;
        }
    }

    private boolean handleTouch(MotionEvent e) {
        scaler.onTouchEvent(e);
        if (vt == null) vt = VelocityTracker.obtain();
        vt.addMovement(e);
        float x = e.getX(), y = e.getY();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: {
                getParent().requestDisallowInterceptTouchEvent(true);
                flingVel = 0;
                downX = lastX = x; downY = lastY = y;
                downT = timeAt(y);
                scrollStarted = false;
                target = null; ghost = null;
                layoutGeometry();
                if (x < gutter || tool == TOOL_SCROLL) { mode = M_SCROLL; break; }
                int col = colAt(x);
                if (col < 0) { mode = M_SCROLL; break; }
                if (tool == TOOL_NOTES) {
                    Note hit = hitNote(x, y);
                    if (hit != null) { target = hit; mode = M_PENDING_REMOVE; }
                    else {
                        double t = snapFloor(downT);
                        if (t < 0 || t >= chart.durationMs() + 60000) { mode = M_SCROLL; break; }
                        ghost = new Note(t, columns[col], 0, noteType);
                        mode = M_PENDING_ADD;
                    }
                } else {
                    Note tail = hitTail(x, y);
                    Note hit = hitNote(x, y);
                    if (tail != null && (hit == null || selection.containsKey(tail))) { target = tail; ghost = tail; mode = M_RESIZE; }
                    else if (hit != null) { target = hit; mode = selection.containsKey(hit) ? M_MOVE_PENDING : M_PENDING_SELECT; }
                    else { mode = M_RUBBER_PENDING; rubberX0 = x; rubberT0 = downT; }
                }
                invalidate();
                break;
            }
            case MotionEvent.ACTION_POINTER_DOWN: {
                if (e.getPointerCount() == 2) {
                    ghost = null; target = null;
                    mode = M_TWO;
                    twoY = (e.getY(0) + e.getY(1)) / 2f;
                    if (host != null) host.onUserSeekStart();
                    invalidate();
                }
                break;
            }
            case MotionEvent.ACTION_POINTER_UP: {
                if (mode == M_TWO) mode = M_IGNORE;
                break;
            }
            case MotionEvent.ACTION_MOVE: {
                if (mode == M_TWO && e.getPointerCount() >= 2) {
                    float cy = (e.getY(0) + e.getY(1)) / 2f;
                    if (!scaler.isInProgress() || true) scrollBy(cy - twoY);
                    twoY = cy;
                    break;
                }
                boolean beyond = Math.abs(x - downX) > slop || Math.abs(y - downY) > slop;
                switch (mode) {
                    case M_SCROLL:
                        if (!scrollStarted && beyond) { scrollStarted = true; if (host != null) host.onUserSeekStart(); }
                        if (scrollStarted) scrollBy(y - lastY);
                        break;
                    case M_PENDING_ADD:
                        if (beyond) mode = M_HOLD_DRAG;
                        break;
                    case M_PENDING_REMOVE:
                        if (beyond) { mode = M_RESIZE; ghost = target; }
                        break;
                    case M_PENDING_SELECT:
                        if (beyond) {
                            if (!selection.containsKey(target)) { selection.clear(); selection.put(target, Boolean.TRUE); if (host != null) host.onSelectionChanged(); }
                            mode = M_MOVE;
                        }
                        break;
                    case M_MOVE_PENDING:
                        if (beyond) mode = M_MOVE;
                        break;
                    case M_RUBBER_PENDING:
                        if (beyond) mode = M_RUBBER;
                        break;
                    default: break;
                }
                lastX = x; lastY = y;
                updateDrag();
                updateAutoScroll(y);
                break;
            }
            case MotionEvent.ACTION_UP: {
                lastX = x; lastY = y;
                finishGesture(true);
                break;
            }
            case MotionEvent.ACTION_CANCEL:
                finishGesture(false);
                break;
            default: break;
        }
        return true;
    }

    private void scrollBy(float dy) {
        time = clampTime(time - dy / pxPerMs());
        if (host != null) host.onTimeChanged(true);
        invalidate();
    }

    /** Recomputes the drag preview from lastX/lastY (also called by auto-scroll). */
    private void updateDrag() {
        double tNow = timeAt(lastY);
        switch (mode) {
            case M_HOLD_DRAG:
                if (ghost != null) ghost = ghost.withLength(Math.max(0, snapRound(tNow - ghost.time)));
                break;
            case M_RESIZE:
                if (target != null) ghost = target.withLength(Math.max(0, snapRound(tNow - target.time)));
                break;
            case M_MOVE:
                moveDt = snapRound(tNow - downT);
                moveDcol = Math.round((lastX - downX) / colW);
                // keep notes at t >= 0
                double minT = Double.MAX_VALUE;
                for (Note n : selection.keySet()) minT = Math.min(minT, n.time);
                if (minT != Double.MAX_VALUE && minT + moveDt < 0) moveDt = -minT;
                break;
            case M_RUBBER:
                rubberX1 = lastX;
                rubberT1 = tNow;
                break;
            default: break;
        }
        invalidate();
    }

    private final Runnable autoScroller = new Runnable() {
        @Override public void run() {
            if (autoVel == 0) return;
            long now = System.nanoTime();
            float dt = lastFrameNanos == 0 ? 0.016f : Math.min(0.05f, (now - lastFrameNanos) / 1e9f);
            lastFrameNanos = now;
            time = clampTime(time + autoVel * dt / pxPerMs());
            updateDrag();
            if (host != null) host.onTimeChanged(false);
            postOnAnimation(this);
        }
    };

    private void updateAutoScroll(float y) {
        boolean dragging = mode == M_HOLD_DRAG || mode == M_MOVE || mode == M_RUBBER || mode == M_RESIZE;
        float edge = U.dpf(56);
        float v = 0;
        if (dragging) {
            if (y > getHeight() - edge) v = (y - (getHeight() - edge)) / edge * U.dpf(900);
            else if (y < edge) v = -(edge - y) / edge * U.dpf(900);
        }
        boolean was = autoVel != 0;
        autoVel = v;
        if (v != 0 && !was) { lastFrameNanos = 0; postOnAnimation(autoScroller); }
    }

    private void finishGesture(boolean commit) {
        autoVel = 0;
        int m = mode;
        mode = M_NONE;
        if (!commit) { ghost = null; target = null; invalidate(); return; }
        switch (m) {
            case M_SCROLL:
                if (scrollStarted && vt != null) {
                    vt.computeCurrentVelocity(1000);
                    float v = vt.getYVelocity();
                    if (Math.abs(v) > U.dpf(300)) { flingVel = -v / pxPerMs(); lastFrameNanos = 0; postOnAnimation(flinger); }
                }
                break;
            case M_PENDING_ADD:
            case M_HOLD_DRAG:
                if (ghost != null) {
                    Note added = ed.addNote(ghost.time, ghost.data, ghost.length, ghost.type);
                    addFx(added, true);
                    if (host != null) host.onEdited(added != null ? (ghost.length > 0 ? "add-hold" : "add") : "dup");
                }
                break;
            case M_PENDING_REMOVE:
                if (target != null) {
                    selection.remove(target);
                    ed.removeNotes(java.util.Collections.singletonList(target));
                    addFx(target, false);
                    if (host != null) { host.onEdited("remove"); host.onSelectionChanged(); }
                }
                break;
            case M_RESIZE:
                if (target != null && ghost != null && ghost.length != target.length) {
                    boolean wasSel = selection.remove(target) != null;
                    List<Note> r = ed.setLength(java.util.Collections.singletonList(target), ghost.length);
                    if (wasSel) for (Note n : r) selection.put(n, Boolean.TRUE);
                    if (host != null) { host.onEdited("resize"); host.onSelectionChanged(); }
                }
                break;
            case M_PENDING_SELECT:
                if (target != null) { selection.put(target, Boolean.TRUE); if (host != null) host.onSelectionChanged(); }
                break;
            case M_MOVE_PENDING:
                if (target != null) { selection.remove(target); if (host != null) host.onSelectionChanged(); }
                break;
            case M_MOVE:
                commitMove();
                break;
            case M_RUBBER_PENDING:
                if (!selection.isEmpty()) { selection.clear(); if (host != null) host.onSelectionChanged(); }
                break;
            case M_RUBBER: {
                double ta = Math.min(rubberT0, rubberT1), tb = Math.max(rubberT0, rubberT1);
                float xa = Math.min(rubberX0, rubberX1), xb = Math.max(rubberX0, rubberX1);
                selection.clear();
                for (Note n : chart.notes) {
                    if (n.time < ta - 1 || n.time > tb + 1) continue;
                    int col = colOf(n.data);
                    if (col < 0) continue;
                    float cx0 = colX(col), cx1 = cx0 + colW;
                    if (cx1 >= xa && cx0 <= xb) selection.put(n, Boolean.TRUE);
                }
                if (host != null) host.onSelectionChanged();
                break;
            }
            default: break;
        }
        ghost = null;
        target = null;
        if (vt != null) { vt.recycle(); vt = null; }
        invalidate();
    }

    private void commitMove() {
        if (selection.isEmpty() || (moveDt == 0 && moveDcol == 0)) { moveDt = 0; moveDcol = 0; return; }
        List<Note> old = getSelection();
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : old) {
            int col = colOf(n.data);
            int data = n.data;
            if (col >= 0) data = columns[Math.max(0, Math.min(columns.length - 1, col + moveDcol))];
            neu.add(new Note(Math.max(0, n.time + moveDt), data, n.length, n.type));
        }
        List<Note> r = ed.replaceNotes(old, neu);
        selection.clear();
        for (Note n : r) selection.put(n, Boolean.TRUE);
        moveDt = 0; moveDcol = 0;
        if (host != null) {
            if (r.size() < old.size()) host.onEdited("move-collide");
            else host.onEdited("move");
            host.onSelectionChanged();
        }
    }

    private final Runnable flinger = new Runnable() {
        @Override public void run() {
            if (flingVel == 0 || playing || mode != M_NONE) { flingVel = 0; return; }
            long now = System.nanoTime();
            double dt = lastFrameNanos == 0 ? 0.016 : Math.min(0.05, (now - lastFrameNanos) / 1e9);
            lastFrameNanos = now;
            double before = time;
            time = clampTime(time + flingVel * dt);
            flingVel *= Math.exp(-4.0 * dt);
            if (host != null) host.onTimeChanged(true);
            invalidate();
            if (Math.abs(flingVel) * pxPerMs() < U.dpf(20) || time == before) { flingVel = 0; return; }
            postOnAnimation(this);
        }
    };

    public void stopFling() { flingVel = 0; }
}
