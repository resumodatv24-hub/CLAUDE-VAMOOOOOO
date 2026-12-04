package com.chartmaker.mobile.screens;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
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
    private String lastJudge = "";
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
        lastJudge = ""; finished = false; nextIdx = 0;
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

    private double endTime() {
        double e = startTime;
        for (Note n : notes) e = Math.max(e, n.end());
        return e;
    }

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
        double a = Math.abs(diff);
        if (a <= SICK) { sick++; showJudge("SICK!!", Theme.accent); }
        else if (a <= GOOD) { good++; showJudge("GOOD", Theme.ok); }
        else if (a <= BAD) { bad++; showJudge("BAD", Theme.warn); }
        else { shit++; showJudge("SHIT", Theme.danger); }
        if (!autoplay) {
            offsetSum += diff; offsetCount++;
            lastJudge += String.format(Locale.US, "  %+.0f ms", diff);
        }
        combo++;
        maxCombo = Math.max(maxCombo, combo);
    }

    private void showJudge(String s, int color) {
        lastJudge = s;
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
        float strumY = down ? h - U.dpf(110) : U.dpf(90);
        float pxPerMs = (float) (0.45 * chart.speed * Math.max(0.9, h / 720.0));
        float lw = laneW(), x0 = laneX0();
        float size = Math.min(lw * 0.82f, U.dpf(78));
        long now = System.nanoTime();

        // lanes
        for (int l = 0; l < 4; l++) {
            fill.setColor(l % 2 == 0 ? Theme.gridA : Theme.gridB);
            c.drawRect(x0 + l * lw, 0, x0 + (l + 1) * lw, h, fill);
            if (pressed[l]) { fill.setColor(Theme.alpha(Theme.NOTE[l], 0.12f)); c.drawRect(x0 + l * lw, 0, x0 + (l + 1) * lw, h, fill); }
        }
        // receptors
        for (int l = 0; l < 4; l++) {
            float cx = x0 + l * lw + lw / 2;
            float age = (now - laneFlash[l]) / 1e9f;
            float glow = (pressed[l] ? 0.6f : 0f) + (age < 0.12f ? 0.4f * (1 - age / 0.12f) : 0f);
            rf.set(cx - size / 2, strumY - size / 2, cx + size / 2, strumY + size / 2);
            fill.setColor(Theme.alpha(Theme.NOTE[l], 0.15f + glow * 0.6f));
            c.drawRoundRect(rf, size * 0.28f, size * 0.28f, fill);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeWidth(U.dpf(2));
            stroke.setColor(Theme.alpha(Theme.NOTE[l], 0.8f));
            c.drawRoundRect(rf, size * 0.28f, size * 0.28f, stroke);
            drawArrow(c, cx, strumY, size * 0.55f, l, Theme.alpha(Theme.text, 0.6f + glow * 0.4f));
        }
        // notes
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
                float tw = size * 0.3f;
                rf.set(cx - tw / 2, Math.min(ys, ye), cx + tw / 2, Math.max(ys, ye));
                fill.setColor(Theme.alpha(Theme.NOTE[l], holdDropped[i] ? 0.2f : 0.6f));
                c.drawRoundRect(rf, tw / 2, tw / 2, fill);
            }
            if (state[i] != 0) continue;
            rf.set(cx - size / 2, y - size / 2, cx + size / 2, y + size / 2);
            fill.setColor(Theme.NOTE[l]);
            c.drawRoundRect(rf, size * 0.28f, size * 0.28f, fill);
            drawArrow(c, cx, y, size * 0.55f, l, 0xF2FFFFFF);
        }
        // judgement popup
        float age = (now - lastJudgeAt) / 1e9f;
        if (age < 0.6f && !lastJudge.isEmpty()) {
            text.setTextSize(U.sp(22));
            text.setFakeBoldText(true);
            text.setColor(Theme.alpha(lastJudgeColor, 1f - age / 0.6f));
            c.drawText(lastJudge, w / 2f, h * 0.5f, text);
            text.setFakeBoldText(false);
        }
        // HUD
        text.setTextSize(U.sp(13));
        text.setColor(Theme.text);
        String hud = String.format(Locale.US, "Sick %d · Good %d · Bad %d · Shit %d · Erros %d", sick, good, bad, shit, miss);
        float hudY = down ? U.dpf(26) : h - U.dpf(44);
        c.drawText(hud, w / 2f, hudY, text);
        text.setColor(Theme.textDim);
        String hud2 = String.format(Locale.US, "Combo %d (máx %d) · Precisão %.1f%%%s%s", combo, maxCombo, accuracy(),
                holdsDropped > 0 ? " · Holds soltos " + holdsDropped : "", autoplay ? " · AUTO" : "");
        c.drawText(hud2, w / 2f, hudY + U.sp(18), text);
        if (t < startTime) {
            text.setTextSize(U.sp(30));
            text.setColor(Theme.accent);
            c.drawText(String.valueOf((int) Math.ceil((startTime - t) / 500.0)), w / 2f, h * 0.42f, text);
        }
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
