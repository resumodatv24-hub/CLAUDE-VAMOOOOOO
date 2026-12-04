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
        gutter = U.dpf(46);
        sideGap = columns.length == 8 ? U.dpf(6) : 0;
        gridX0 = gutter;
        colW = (w - gutter - sideGap - U.dpf(4)) / columns.length;
        headH = Math.max(U.dpf(14), Math.min(colW * 0.62f, Math.max(stepPx * 0.92f, U.dpf(16))));
        headH = Math.min(headH, U.dpf(40));
        playY = h * 0.2f;
        if (chart != null && cachedRev != chart.revision) {
            cachedRev = chart.revision;
            maxHold = 0;
            for (Note n : chart.notes) if (n.length > maxHold) maxHold = n.length;
        }
        starts = chart.sectionStarts();
    }

    // ------------------------------------------------------------------ drawing

    @Override
    protected void onDraw(Canvas c) {
        if (chart == null) return;
        layoutGeometry();
        int w = getWidth(), h = getHeight();
        c.drawColor(Theme.bg);
        double tTop = timeAt(0), tBot = timeAt(h);
        double mpb = chart.msPerBeat();

        // columns background + section focus tint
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
            fill.setColor(Theme.gridFocus);
            int focusSide = sec.mustHit ? 0 : 1; // 0 player, 1 opponent
            for (int i = 0; i < columns.length; i++) {
                if ((columns[i] >> 2) == focusSide) c.drawRect(colX(i), Math.max(0, y0), colX(i) + colW, Math.min(h, y1), fill);
            }
        }
        // outside chart (before 0 / after end)
        fill.setColor(Theme.alpha(Theme.bg, 0.75f));
        float y0 = yOf(0);
        if (y0 > 0) c.drawRect(gridX0, 0, gridRight, y0, fill);
        float yEnd = yOf(chart.durationMs());
        if (yEnd < h) c.drawRect(gridX0, Math.max(0, yEnd), gridRight, h, fill);

        // waveform
        if (wave != null) drawWave(c, h, gridRight);

        // grid lines: steps, beats, sections
        double stepMs = mpb / 4;
        long firstStep = (long) Math.floor(Math.max(0, tTop) / stepMs);
        float minGap = U.dpf(5);
        for (long k = firstStep; ; k++) {
            double t = k * stepMs;
            if (t > tBot || t > chart.durationMs()) break;
            float y = yOf(t);
            if (k % 4 == 0) {
                stroke.setColor(Theme.beatLine);
                stroke.setStrokeWidth(U.dpf(1));
            } else {
                if (stepPx < minGap) continue;
                stroke.setColor(Theme.stepLine);
                stroke.setStrokeWidth(1);
            }
            c.drawLine(gridX0, y, gridRight, y, stroke);
        }
        // finer snap lines (triplets etc.) when zoomed in
        double sm = snapMs();
        if (snapDiv > 4 && sm * pxPerMs() > U.dpf(6) && snapDiv % 4 != 0 || (snapDiv > 4 && sm * pxPerMs() > U.dpf(6))) {
            stroke.setColor(Theme.alpha(Theme.stepLine, 0.6f));
            stroke.setStrokeWidth(1);
            long fk = (long) Math.floor(Math.max(0, tTop) / sm);
            for (long k = fk; ; k++) {
                double t = k * sm;
                if (t > tBot || t > chart.durationMs()) break;
                float y = yOf(t);
                for (int i = 0; i < columns.length; i++) c.drawLine(colX(i) + colW * 0.42f, y, colX(i) + colW * 0.58f, y, stroke);
            }
        }
        for (int s = firstSec; s <= chart.sections.size(); s++) {
            float y = yOf(starts[s]);
            if (y > h) break;
            if (y < -U.dpf(20)) continue;
            stroke.setColor(Theme.sectionLine);
            stroke.setStrokeWidth(U.dpf(2));
            c.drawLine(U.dpf(2), y, gridRight, y, stroke);
            if (s < chart.sections.size()) {
                textP.setColor(Theme.accent);
                textP.setTextSize(U.sp(11));
                textP.setFakeBoldText(true);
                c.drawText("S" + (s + 1), U.dpf(4), y + U.sp(13), textP);
                textP.setFakeBoldText(false);
                textP.setColor(Theme.textDim);
                textP.setTextSize(U.sp(9.5f));
                c.drawText(fmt(starts[s]), U.dpf(4), y + U.sp(25), textP);
                textP.setColor(chart.sections.get(s).mustHit ? Theme.accent : Theme.warn);
                c.drawText(chart.sections.get(s).mustHit ? "JOG" : "OPO", U.dpf(4), y + U.sp(36), textP);
            }
        }
        // ruler separator
        stroke.setColor(Theme.line);
        stroke.setStrokeWidth(1);
        c.drawLine(gutter - 1, 0, gutter - 1, h, stroke);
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
            drawNote(c, col, n.data, n.time, len, n.type, sel, moving && sel ? 0.35f : 1f);
        }
        // move preview
        if (moving) {
            for (Note n : selection.keySet()) {
                int col = colOf(n.data);
                if (col < 0) continue;
                int nc = Math.max(0, Math.min(columns.length - 1, col + moveDcol));
                drawNote(c, nc, columns[nc], Math.max(0, n.time + moveDt), n.length, n.type, true, 0.9f);
            }
        }
        // ghost
        if (ghost != null && (mode == M_PENDING_ADD || mode == M_HOLD_DRAG)) {
            int col = colOf(ghost.data);
            if (col >= 0) drawNote(c, col, ghost.data, ghost.time, ghost.length, ghost.type, false, 0.55f);
        }
        // rubber band
        if (mode == M_RUBBER) {
            float ra = yOf(Math.min(rubberT0, rubberT1)), rb = yOf(Math.max(rubberT0, rubberT1));
            rf.set(Math.min(rubberX0, rubberX1), ra, Math.max(rubberX0, rubberX1), rb);
            fill.setColor(Theme.alpha(Theme.accent, 0.15f));
            c.drawRect(rf, fill);
            stroke.setColor(Theme.accent);
            stroke.setStrokeWidth(U.dpf(1.5f));
            c.drawRect(rf, stroke);
        }

        // play head with receptors
        stroke.setColor(Theme.accent);
        stroke.setStrokeWidth(U.dpf(2));
        c.drawLine(0, playY, w, playY, stroke);
        long now = System.nanoTime();
        boolean anyFlash = false;
        for (int i = 0; i < columns.length; i++) {
            int d = columns[i];
            float age = (now - flashAt[d]) / 1e9f;
            float a = age < 0.15f ? 1f - age / 0.15f : 0f;
            if (a > 0) anyFlash = true;
            float cx = colX(i) + colW / 2f;
            float sz = Math.min(colW * 0.8f, headH);
            rf.set(cx - sz / 2, playY - sz / 2, cx + sz / 2, playY + sz / 2);
            fill.setColor(Theme.alpha(Theme.NOTE[d & 3], 0.18f + 0.6f * a));
            c.drawRoundRect(rf, sz * 0.25f, sz * 0.25f, fill);
            drawArrow(c, cx, playY, sz * 0.62f, d & 3, Theme.alpha(Theme.text, 0.55f + 0.45f * a));
        }
        // time label
        textP.setTextSize(U.sp(10));
        textP.setColor(Theme.accent);
        c.drawText(fmt(time), U.dpf(3), playY - U.dpf(4), textP);

        if (chart.notes.isEmpty() && !playing) {
            textP.setColor(Theme.textDim);
            textP.setTextSize(U.sp(14));
            textP.setTextAlign(Paint.Align.CENTER);
            String msg = tool == TOOL_NOTES ? "Toque na grade para colocar uma nota" : "Escolha a ferramenta ✎ Notas para colocar notas";
            c.drawText(msg, (gridX0 + gridRight) / 2, h * 0.55f, textP);
            textP.setTextSize(U.sp(12));
            c.drawText("Arraste a régua à esquerda (ou use 2 dedos) para rolar · pinça = zoom", (gridX0 + gridRight) / 2, h * 0.55f + U.sp(22), textP);
            textP.setTextAlign(Paint.Align.LEFT);
        }

        if (anyFlash && !playing) postInvalidateOnAnimation();
    }

    private void drawWave(Canvas c, int h, float gridRight) {
        float cx = (gridX0 + gridRight) / 2f;
        float half = (gridRight - gridX0) * 0.42f;
        fill.setColor(Theme.alpha(Theme.accent, Theme.light ? 0.16f : 0.13f));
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

    private void drawNote(Canvas c, int col, int data, double t, double len, String type, boolean selected, float alpha) {
        float x = colX(col), y = yOf(t);
        float pad = Math.max(U.dpf(2), colW * 0.07f);
        int color = Theme.NOTE[data & 3];
        if (len > 0) {
            float ye = yOf(t + len);
            float tw = Math.max(U.dpf(6), colW * 0.26f);
            float cx = x + colW / 2f;
            rf.set(cx - tw / 2, y + headH / 2, cx + tw / 2, Math.max(ye, y + headH / 2 + 1));
            fill.setColor(Theme.alpha(color, 0.55f * alpha));
            c.drawRoundRect(rf, tw / 2, tw / 2, fill);
            if (selected) {
                fill.setColor(Theme.alpha(Theme.text, 0.9f * alpha));
                c.drawCircle(cx, ye, U.dpf(5), fill); // resize handle
            }
        }
        rf.set(x + pad, y, x + colW - pad, y + headH);
        boolean typed = type != null && !type.isEmpty();
        fill.setColor(Theme.alpha(typed ? U.blend(color, 0xFF000000, 0.45f) : color, alpha));
        float r = Math.min(U.dpf(8), headH * 0.35f);
        c.drawRoundRect(rf, r, r, fill);
        if (typed) {
            stroke.setColor(Theme.alpha(color, alpha));
            stroke.setStrokeWidth(U.dpf(2));
            c.drawRoundRect(rf, r, r, stroke);
        }
        drawArrow(c, x + colW / 2f, y + headH / 2f, Math.min(headH, colW - 2 * pad) * 0.62f, data & 3, Theme.alpha(0xFFFFFFFF, 0.92f * alpha));
        if (typed && headH > U.dpf(14)) {
            textP.setColor(Theme.alpha(0xFFFFFFFF, alpha));
            textP.setTextSize(U.sp(9));
            c.drawText(type.substring(0, 1).toUpperCase(), x + pad + U.dpf(2), y + U.sp(9), textP);
        }
        if (selected) {
            stroke.setColor(Theme.alpha(Theme.light ? 0xFF000000 : 0xFFFFFFFF, alpha));
            stroke.setStrokeWidth(U.dpf(2.5f));
            rf.inset(-U.dpf(1.5f), -U.dpf(1.5f));
            c.drawRoundRect(rf, r, r, stroke);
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
                    if (host != null) host.onEdited(added != null ? "add" : "dup");
                }
                break;
            case M_PENDING_REMOVE:
                if (target != null) {
                    selection.remove(target);
                    ed.removeNotes(java.util.Collections.singletonList(target));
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
