package com.chartmaker.mobile.screens;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.mobile.audio.AudioPlayer;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Minimal 4-lane gameplay used to check a chart: timing windows, hits/misses, holds, autoplay. */
public class PlayfieldView extends View {

    public interface Listener { void onFinished(); }

    // timing windows (ms) and accuracy weights, as commonly used by FNF engines (Psych defaults)
    static final double SICK = 45, GOOD = 90, BAD = 135, SHIT = 166;

    private Chart chart;
    private AudioPlayer player;
    private Listener listener;
    private int side = 0;          // 0 = play the player side, 1 = play the opponent side
    private boolean autoplay;
    private double startTime;

    private final List<Note> notes = new ArrayList<Note>();
    private int[] state;            // 0 pending, 1 hit, 2 missed
    private boolean[] holdDone, holdDropped;
    private final boolean[] pressed = new boolean[4];
    private final int[] pointerLane = new int[16];
    private final long[] laneFlash = new long[4];

    public int sick, good, bad, shit, miss, combo, maxCombo, holdsDropped;
    private double offsetSum;
    private int offsetCount;
    private String lastJudge = "", lastDiff = "";
    private final long[] laneHit = new long[4];
    private double endT;
    private long lastJudgeAt;
    private int lastJudgeColor;
    private boolean finished;
    private int nextIdx = 0;

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rf = new RectF();
    private final Path arrow = new Path();
    private float arrowFor = -1;

    public PlayfieldView(Context c) {
        super(c);
        text.setTextAlign(Paint.Align.CENTER);
        stroke.setStyle(Paint.Style.STROKE);
        for (int i = 0; i < pointerLane.length; i++) pointerLane[i] = -1;
    }

    public void setup(Chart c, AudioPlayer p, int side, boolean autoplay, double startTime, Listener l) {
        chart = c; player = p; this.side = side; this.autoplay = autoplay; this.startTime = startTime; listener = l;
        notes.clear();
        for (Note n : c.notes) if (n.side() == side && n.time >= startTime - 1) notes.add(n);
        state = new int[notes.size()];
        holdDone = new boolean[notes.size()];
        holdDropped = new boolean[notes.size()];
        sick = good = bad = shit = miss = combo = maxCombo = holdsDropped = 0;
        offsetSum = 0; offsetCount = 0;
        lastJudge = ""; lastDiff = ""; finished = false; nextIdx = 0;
        endT = startTime;
        for (Note n : notes) endT = Math.max(endT, n.end());
        invalidate();
    }

    public boolean isFinished() { return finished; }
    public int total() { return notes.size(); }

    public double accuracy() {
        int judged = sick + good + bad + shit + miss;
        if (judged == 0) return 100;
        return (sick * 1.0 + good * 0.67 + bad * 0.34) / judged * 100;
    }

    public double meanOffset() { return offsetCount == 0 ? 0 : offsetSum / offsetCount; }
    public int offsetSamples() { return offsetCount; }

    private double endTime() { return endT; }

    // ------------------------------------------------------------------ simulation

    /** Advances judgement state to time t (called every frame). */
    public void update(double t) {
        if (chart == null) return;
        for (int i = nextIdx; i < notes.size(); i++) {
            Note n = notes.get(i);
            if (n.time > t + SHIT) break;
            int lane = n.direction();
            if (state[i] == 0) {
                if (autoplay && t >= n.time) { judge(i, 0); laneFlash[lane] = System.nanoTime(); }
                else if (t - n.time > SHIT) {
                    state[i] = 2; miss++; combo = 0;
                    showJudge("ERRO", Theme.danger);
                }
            } else if (state[i] == 1 && n.isHold() && !holdDone[i] && !holdDropped[i]) {
                if (t >= n.end()) holdDone[i] = true;
                else if (!autoplay && !pressed[lane] && t > n.time + 80) {
                    holdDropped[i] = true; holdsDropped++; combo = 0;
                    showJudge("SOLTOU", Theme.warn);
                }
                if (autoplay) laneFlash[lane] = System.nanoTime();
            }
        }
        while (nextIdx < notes.size() && state[nextIdx] != 0 && (!notes.get(nextIdx).isHold() || holdDone[nextIdx] || holdDropped[nextIdx])) nextIdx++;
        if (!finished && t > endTime() + 1500) {
            finished = true;
            if (listener != null) listener.onFinished();
        }
        invalidate();
    }

    private void judge(int i, double diff) {
        state[i] = 1;
        laneHit[notes.get(i).direction()] = System.nanoTime();
        double a = Math.abs(diff);
        if (a <= SICK) { sick++; showJudge("SICK!!", Theme.accent); }
        else if (a <= GOOD) { good++; showJudge("GOOD", Theme.ok); }
        else if (a <= BAD) { bad++; showJudge("BAD", Theme.warn); }
        else { shit++; showJudge("SHIT", Theme.danger); }
        if (!autoplay) {
            offsetSum += diff; offsetCount++;
            lastDiff = String.format(Locale.US, "%+.0f ms", diff);
        }
        combo++;
        maxCombo = Math.max(maxCombo, combo);
    }

    private void showJudge(String s, int color) {
        lastJudge = s;
        lastDiff = "";
        lastJudgeColor = color;
        lastJudgeAt = System.nanoTime();
    }

    private void press(int lane, long eventUptimeMs) {
        pressed[lane] = true;
        laneFlash[lane] = System.nanoTime();
        if (autoplay || player == null) return;
        // the time that was being HEARD when the finger touched (touch delay from the calibration removed)
        double t = player.chartTimeAtTouch(eventUptimeMs);
        int best = -1;
        double bestD = Double.MAX_VALUE;
        for (int i = nextIdx; i < notes.size(); i++) {
            Note n = notes.get(i);
            if (n.time > t + SHIT) break;
            if (state[i] != 0 || n.direction() != lane) continue;
            double d = Math.abs(t - n.time);
            if (d <= SHIT && d < bestD) { best = i; bestD = d; }
        }
        if (best >= 0) judge(best, t - notes.get(best).time);
    }

    // ------------------------------------------------------------------ input

    private float laneX0() { float lw = laneW(); return (getWidth() - lw * 4) / 2f; }
    private float laneW() { return Math.min(getWidth() / 4f, U.dpf(110)); }

    private int laneAt(float x) {
        // the whole width is touchable: split it in 4 equal zones
        int l = (int) (x / (getWidth() / 4f));
        return Math.max(0, Math.min(3, l));
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        int a = e.getActionMasked();
        int idx = e.getActionIndex();
        int pid = e.getPointerId(idx);
        switch (a) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_POINTER_DOWN: {
                int lane = laneAt(e.getX(idx));
                if (pid < pointerLane.length) pointerLane[pid] = lane;
                press(lane, e.getEventTime());
                break;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_POINTER_UP:
            case MotionEvent.ACTION_CANCEL: {
                if (a == MotionEvent.ACTION_CANCEL) {
                    for (int i = 0; i < pointerLane.length; i++) pointerLane[i] = -1;
                } else if (pid < pointerLane.length) pointerLane[pid] = -1;
                recomputePressed(a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL ? -2 : pid);
                break;
            }
            case MotionEvent.ACTION_MOVE: {
                for (int k = 0; k < e.getPointerCount(); k++) {
                    int p = e.getPointerId(k);
                    if (p >= pointerLane.length) continue;
                    int lane = laneAt(e.getX(k));
                    if (pointerLane[p] != lane) { pointerLane[p] = lane; recomputePressed(-1); }
                }
                break;
            }
            default: break;
        }
        return true;
    }

    private void recomputePressed(int removed) {
        boolean[] now = new boolean[4];
        if (removed != -2) for (int lane : pointerLane) if (lane >= 0) now[lane] = true;
        System.arraycopy(now, 0, pressed, 0, 4);
    }

    // ------------------------------------------------------------------ drawing

    @Override
    protected void onDraw(Canvas c) {
        c.drawColor(Theme.bg);
        if (chart == null || player == null) return;
        int w = getWidth(), h = getHeight();
        double t = player.position();
        boolean down = Settings.downscroll();
        float strumY = down ? h - U.dpf(110) : U.dpf(96);
        float pxPerMs = (float) (0.45 * chart.speed * Math.max(0.9, h / 720.0));
        float lw = laneW(), x0 = laneX0();
        float size = Math.min(lw * 0.82f, U.dpf(78));
        float rad = size * 0.28f;
        long now = System.nanoTime();

        // lanes: a dark track with thin separators, lit when pressed
        fill.setShader(null);
        rf.set(x0 - U.dpf(6), 0, x0 + lw * 4 + U.dpf(6), h);
        fill.setColor(Theme.gridA);
        c.drawRect(rf, fill);
        for (int l = 0; l < 4; l++) {
            float lx = x0 + l * lw;
            if (l % 2 == 1) { fill.setColor(Theme.gridB); c.drawRect(lx, 0, lx + lw, h, fill); }
            if (pressed[l]) {
                fill.setShader(new LinearGradient(0, strumY, 0, down ? 0 : h, Theme.alpha(Theme.NOTE[l], 0.22f), 0x00000000, Shader.TileMode.CLAMP));
                c.drawRect(lx, 0, lx + lw, h, fill);
                fill.setShader(null);
            }
        }
        fill.setColor(Theme.alpha(Theme.line, 0.6f));
        for (int l = 0; l <= 4; l++) c.drawRect(x0 + l * lw - 0.5f, 0, x0 + l * lw + 0.5f, h, fill);

        // song progress (thin bar along the edge)
        double span = Math.max(1, endT - startTime);
        float prog = (float) Math.max(0, Math.min(1, (t - startTime) / span));
        float barY = down ? 0 : h - U.dpf(4);
        fill.setColor(Theme.alpha(Theme.text, 0.08f));
        c.drawRect(0, barY, w, barY + U.dpf(4), fill);
        fill.setColor(Theme.accent);
        c.drawRect(0, barY, w * prog, barY + U.dpf(4), fill);

        // receptors
        for (int l = 0; l < 4; l++) {
            float cx = x0 + l * lw + lw / 2;
            float age = (now - laneFlash[l]) / 1e9f;
            float glow = (pressed[l] ? 0.6f : 0f) + (age < 0.12f ? 0.4f * (1 - age / 0.12f) : 0f);
            float sc = pressed[l] ? 0.92f : 1f;
            float s2 = size * sc / 2;
            rf.set(cx - s2, strumY - s2, cx + s2, strumY + s2);
            fill.setColor(Theme.alpha(Theme.NOTE[l], 0.12f + glow * 0.55f));
            c.drawRoundRect(rf, rad, rad, fill);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(U.dpf(2.5f));
            stroke.setColor(Theme.alpha(Theme.NOTE[l], 0.55f + glow * 0.45f));
            c.drawRoundRect(rf, rad, rad, stroke);
            drawArrow(c, cx, strumY, size * sc * 0.55f, l, Theme.alpha(glow > 0.3f ? 0xFFFFFFFF : Theme.NOTE[l], 0.75f + glow * 0.25f));
            // hit splash: an expanding ring + sparks in the lane colour
            float ha = (now - laneHit[l]) / 1e9f;
            if (ha < 0.32f) {
                float k = ha / 0.32f;
                float r = size * (0.55f + 0.45f * k);
                stroke.setStrokeWidth(U.dpf(4) * (1 - k) + U.dpf(1));
                stroke.setColor(Theme.alpha(Theme.NOTE[l], 0.9f * (1 - k)));
                c.drawCircle(cx, strumY, r, stroke);
                fill.setColor(Theme.alpha(0xFFFFFFFF, 0.8f * (1 - k)));
                for (int sp = 0; sp < 6; sp++) {
                    double ang = sp * Math.PI / 3 + l;
                    float d = size * (0.45f + 0.6f * k);
                    c.drawCircle(cx + (float) Math.cos(ang) * d, strumY + (float) Math.sin(ang) * d, U.dpf(3) * (1 - k), fill);
                }
            }
        }
        // notes (holds first, so the heads stay on top)
        for (int i = nextIdx; i < notes.size(); i++) {
            Note n = notes.get(i);
            float y = strumY + (float) ((n.time - t) * pxPerMs) * (down ? -1 : 1);
            if (down ? y < -size * 2 : y > h + size * 2) break;
            int l = n.direction();
            float cx = x0 + l * lw + lw / 2;
            if (n.isHold() && !holdDone[i]) {
                double tailStart = state[i] == 1 && !holdDropped[i] ? Math.max(t, n.time) : n.time;
                float ys = strumY + (float) ((tailStart - t) * pxPerMs) * (down ? -1 : 1);
                float ye = strumY + (float) ((n.end() - t) * pxPerMs) * (down ? -1 : 1);
                float tw = size * 0.34f;
                float a = holdDropped[i] ? 0.22f : 1f;
                rf.set(cx - tw / 2, Math.min(ys, ye), cx + tw / 2, Math.max(ys, ye));
                fill.setColor(Theme.alpha(Theme.shade(Theme.NOTE[l], -0.15f), 0.75f * a));
                c.drawRoundRect(rf, tw / 2, tw / 2, fill);
                rf.inset(tw * 0.3f, 0);
                fill.setColor(Theme.alpha(Theme.shade(Theme.NOTE[l], 0.35f), 0.85f * a));
                c.drawRoundRect(rf, tw / 4, tw / 4, fill);
                if (state[i] == 1 && !holdDropped[i] && t >= n.time) {
                    // being held: glow on the receptor
                    fill.setColor(Theme.alpha(Theme.NOTE[l], 0.25f + 0.15f * (float) Math.sin(now / 6e7)));
                    c.drawCircle(cx, strumY, size * 0.62f, fill);
                }
            }
            if (state[i] != 0) continue;
            drawNote(c, cx, y, size, l);
        }
        // judgement popup: pops in, floats up and fades
        float age = (now - lastJudgeAt) / 1e9f;
        float jy = down ? h * 0.42f : h * 0.55f;
        if (age < 0.7f && !lastJudge.isEmpty()) {
            float pop = age < 0.08f ? 0.8f + 0.35f * (age / 0.08f) : (age < 0.16f ? 1.15f - 0.15f * ((age - 0.08f) / 0.08f) : 1f);
            float fade = age < 0.45f ? 1f : 1f - (age - 0.45f) / 0.25f;
            c.save();
            c.translate(w / 2f, jy - age * U.dpf(14));
            c.scale(pop, pop);
            text.setTextSize(U.sp(28));
            text.setFakeBoldText(true);
            text.setColor(Theme.alpha(0xFF000000, 0.35f * fade));
            c.drawText(lastJudge, 0, U.dpf(2), text);
            text.setColor(Theme.alpha(lastJudgeColor, fade));
            c.drawText(lastJudge, 0, 0, text);
            text.setFakeBoldText(false);
            if (!lastDiff.isEmpty()) {
                text.setTextSize(U.sp(13));
                text.setColor(Theme.alpha(Theme.textDim, fade));
                c.drawText(lastDiff, 0, U.sp(20), text);
            }
            c.restore();
        }
        if (combo >= 5) {
            text.setTextSize(U.sp(18));
            text.setFakeBoldText(true);
            text.setColor(Theme.alpha(Theme.text, 0.85f));
            c.drawText(combo + "x", w / 2f, jy + U.sp(48), text);
            text.setFakeBoldText(false);
        }
        // HUD: two pills, score on one side and accuracy on the other
        float hudY = down ? U.dpf(14) : h - U.dpf(54);
        drawPill(c, U.dpf(12), hudY, String.format(Locale.US, "Sick %d · Good %d · Bad %d · Shit %d · Erros %d", sick, good, bad, shit, miss), Theme.text, false);
        drawPill(c, w - U.dpf(12), hudY + U.dpf(30), String.format(Locale.US, "%.1f%%%s", accuracy(), autoplay ? " · AUTO" : ""), Theme.accent, true);
        if (maxCombo > 0 || holdsDropped > 0) {
            String sub = "Combo máx " + maxCombo + (holdsDropped > 0 ? " · Holds soltos " + holdsDropped : "");
            drawPill(c, U.dpf(12), hudY + U.dpf(30), sub, Theme.textDim, false);
        }
        // countdown before the start point
        if (t < startTime) {
            int n = (int) Math.ceil((startTime - t) / 500.0);
            float k = (float) (((startTime - t) % 500.0) / 500.0);
            float cy = h * 0.42f;
            fill.setColor(Theme.alpha(Theme.surface3, 0.9f));
            c.drawCircle(w / 2f, cy, U.dpf(38), fill);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(U.dpf(3));
            stroke.setColor(Theme.accent);
            rf.set(w / 2f - U.dpf(38), cy - U.dpf(38), w / 2f + U.dpf(38), cy + U.dpf(38));
            c.drawArc(rf, -90, 360 * k, false, stroke);
            text.setTextSize(U.sp(30));
            text.setFakeBoldText(true);
            text.setColor(Theme.accent);
            c.drawText(String.valueOf(n), w / 2f, cy + U.sp(11), text);
            text.setFakeBoldText(false);
        }
    }

    private void drawNote(Canvas c, float cx, float cy, float size, int l) {
        float r = size * 0.28f;
        int col = Theme.NOTE[l];
        rf.set(cx - size / 2, cy - size / 2 + U.dpf(2), cx + size / 2, cy + size / 2 + U.dpf(2));
        fill.setColor(Theme.shade(col, -0.45f));
        c.drawRoundRect(rf, r, r, fill);
        rf.offset(0, -U.dpf(2));
        fill.setColor(col);
        c.drawRoundRect(rf, r, r, fill);
        fill.setColor(Theme.alpha(0xFFFFFFFF, 0.18f));
        c.drawRoundRect(rf.left + size * 0.1f, rf.top + size * 0.07f, rf.right - size * 0.1f, rf.centerY() - size * 0.05f, r * 0.7f, r * 0.7f, fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(U.dpf(1.5f));
        stroke.setColor(Theme.shade(col, -0.35f));
        c.drawRoundRect(rf, r, r, stroke);
        drawArrow(c, cx, cy, size * 0.55f, l, 0xF2FFFFFF);
    }

    private void drawPill(Canvas c, float x, float y, String s, int color, boolean right) {
        text.setTextSize(U.sp(12.5f));
        text.setFakeBoldText(true);
        float tw = text.measureText(s);
        float pad = U.dpf(10), ph = U.dpf(24);
        float l = right ? x - tw - pad * 2 : x;
        rf.set(l, y, l + tw + pad * 2, y + ph);
        fill.setColor(Theme.alpha(Theme.surface3, 0.88f));
        c.drawRoundRect(rf, ph / 2, ph / 2, fill);
        text.setColor(color);
        c.drawText(s, rf.centerX(), y + ph / 2 + U.sp(4.3f), text);
        text.setFakeBoldText(false);
    }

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
}
