package com.chartmaker.mobile.screens;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.audio.Calibration;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.audio.AudioPlayer;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.util.ArrayList;
import java.util.Locale;

/**
 * "Calibrar áudio": measures how late the user's taps arrive after hearing a click (touch screen + reaction) and lets
 * them line up what they see with what they hear (extra output latency, e.g. Bluetooth). Both values are global
 * settings of this phone, used by the editor and the test mode; they never go into charts or exports.
 */
public class CalibrationScreen extends Screen {
    private static final double PERIOD = 600;        // 100 BPM
    private static final int LISTEN = 4, TAPS = 20;  // clicks to just listen, then clicks to tap along

    private AudioPlayer player;
    private int mode; // 0 idle, 1 tapping, 2 visual
    private final ArrayList<Double> taps = new ArrayList<Double>();
    private Calibration.Result last;
    private TextView tapStatus, tapResult, visualValue;
    private TextView tapBtn, visualBtn;
    private PulseView pad, pulse;

    public CalibrationScreen(MainActivity a) { super(a); }

    @Override
    public View build() {
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Calibrar áudio", "Vale para este aparelho, não vai para os charts", true));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout f = U.vbox(ctx);
        f.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_S), U.dp(Theme.SP_L), U.dp(Theme.SP_XXL));
        sv.addView(f);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        f.addView(U.note(ctx, "Use o mesmo fone ou alto-falante que você usa para fazer charts. Fones Bluetooth costumam ter bem mais atraso que fones com fio."));

        // step 1: tap test
        LinearLayout c1 = U.card(ctx);
        c1.addView(stepTitle("1", "Toque no ritmo"));
        c1.addView(U.note(ctx, "Toque em \"Começar\". Escute " + LISTEN + " cliques e depois toque no quadrado junto com cada clique (" + TAPS + " vezes). Toque no ritmo do som, sem olhar para a tela."));
        pad = new PulseView(ctx, true);
        pad.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) {
                if (e.getActionMasked() == MotionEvent.ACTION_DOWN) onTap(e.getEventTime());
                return true;
            }
        });
        pad.setContentDescription("Área para tocar no ritmo");
        c1.addView(pad, U.lpm(U.MATCH, U.dp(150), 0, U.dp(Theme.SP_S), 0, U.dp(Theme.SP_S)));
        tapStatus = U.text(ctx, "", Theme.TS_BODY, Theme.text, true);
        tapStatus.setGravity(Gravity.CENTER);
        c1.addView(tapStatus, U.lp(U.MATCH, U.WRAP));
        tapResult = U.text(ctx, "", Theme.TS_SMALL, Theme.textDim, false);
        tapResult.setGravity(Gravity.CENTER);
        tapResult.setPadding(0, U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_S));
        c1.addView(tapResult, U.lp(U.MATCH, U.WRAP));
        tapBtn = U.button(ctx, "Começar", U.PRIMARY);
        tapBtn.setOnClickListener(U.click(new Runnable() { @Override public void run() { if (mode == 1) stop(); else startTaps(); } }));
        c1.addView(tapBtn, U.lp(U.MATCH, U.WRAP));
        f.addView(c1, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S), 0, U.dp(Theme.SP_M)));

        // step 2: visual alignment
        LinearLayout c2 = U.card(ctx);
        c2.addView(stepTitle("2", "Ajuste visual"));
        c2.addView(U.note(ctx, "Toque em \"Tocar cliques\" e olhe a bolinha: ela deve piscar exatamente quando você OUVE o clique. Se piscar antes do som, aumente; se piscar depois, diminua."));
        pulse = new PulseView(ctx, false);
        c2.addView(pulse, U.lpm(U.MATCH, U.dp(120), 0, U.dp(Theme.SP_S), 0, U.dp(Theme.SP_S)));
        visualValue = U.text(ctx, "", Theme.TS_TITLE, Theme.text, true);
        visualValue.setGravity(Gravity.CENTER);
        c2.addView(visualValue, U.lp(U.MATCH, U.WRAP));
        LinearLayout row = U.hbox(ctx);
        row.setGravity(Gravity.CENTER);
        for (final int d : new int[]{-10, -1, 1, 10}) {
            TextView b = U.button(ctx, (d > 0 ? "+" : "−") + Math.abs(d), U.NORMAL);
            b.setMinWidth(U.dp(56));
            b.setOnClickListener(U.click(new Runnable() { @Override public void run() { setVisual(Settings.audioLatencyMs() + d); } }));
            row.addView(b, U.lpm(U.WRAP, U.WRAP, U.dp(3), U.dp(Theme.SP_S), U.dp(3), U.dp(Theme.SP_S)));
        }
        c2.addView(row, U.lp(U.MATCH, U.WRAP));
        LinearLayout row2 = U.hbox(ctx);
        visualBtn = U.button(ctx, "Tocar cliques", U.PRIMARY);
        visualBtn.setOnClickListener(U.click(new Runnable() { @Override public void run() { if (mode == 2) stop(); else startVisual(); } }));
        TextView zero = U.button(ctx, "Zerar", U.GHOST);
        zero.setOnClickListener(U.click(new Runnable() { @Override public void run() { setVisual(0); } }));
        row2.addView(visualBtn, U.weight(1));
        row2.addView(zero);
        c2.addView(row2, U.lp(U.MATCH, U.WRAP));
        f.addView(c2, U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(Theme.SP_M)));

        f.addView(U.note(ctx, "Onde isso é usado: o editor desenha a linha de reprodução compensando o ajuste visual; o modo de teste também desconta o atraso dos toques ao julgar Sick/Good/Bad. O som das notas e o metrônomo já saem junto com a música, no mesmo fluxo de áudio."));
        refresh();
        return root;
    }

    private View stepTitle(String n, String title) {
        LinearLayout r = U.hbox(ctx);
        TextView num = U.text(ctx, n, Theme.TS_SMALL, Theme.accentText, true);
        num.setGravity(Gravity.CENTER);
        num.setBackground(U.rounded(Theme.accent, 14));
        r.addView(num, U.lpm(U.dp(26), U.dp(26), 0, 0, U.dp(Theme.SP_M), 0));
        r.addView(U.text(ctx, title, Theme.TS_LARGE + 0.5f, Theme.text, true));
        r.setPadding(0, 0, 0, U.dp(Theme.SP_XS));
        return r;
    }

    private void refresh() {
        if (tapStatus == null) return;
        float d = Settings.tapLatencyMs();
        if (mode == 1) {
            tapBtn.setText("Parar");
        } else {
            tapBtn.setText(Settings.calibrated() ? "Medir de novo" : "Começar");
            tapStatus.setText(Settings.calibrated() ? String.format(Locale.US, "Atraso dos toques: %.0f ms", d) : "Ainda não calibrado");
        }
        visualBtn.setText(mode == 2 ? "Parar" : "Tocar cliques");
        visualValue.setText(String.format(Locale.US, "Ajuste visual: %+.0f ms", Settings.audioLatencyMs()));
    }

    // ------------------------------------------------------------------ audio

    private void startPlayer() {
        if (player == null) player = new AudioPlayer();
        int n = 400;
        double[] beats = new double[n];
        boolean[] strong = new boolean[n];
        for (int i = 0; i < n; i++) { beats[i] = i * PERIOD; strong[i] = i % 4 == 0; }
        player.setBeats(beats, strong);
        player.setMetronome(true);
        player.setVolume(1f, 1f);
        player.play(-900);
        pad.setPlayer(player);
        pulse.setPlayer(player);
    }

    private void startTaps() {
        stop();
        taps.clear();
        mode = 1;
        startPlayer();
        tapStatus.setText("Escute…");
        tapResult.setText("");
        refresh();
        pad.post(ticker);
    }

    private void startVisual() {
        stop();
        mode = 2;
        startPlayer();
        refresh();
    }

    private void stop() {
        if (player != null) player.pause();
        int was = mode;
        mode = 0;
        pad.setPlayer(null);
        pulse.setPlayer(null);
        if (was == 1) finishTaps(false);
        refresh();
    }

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            if (mode != 1 || player == null) return;
            double t = player.position();
            int beat = (int) Math.floor(t / PERIOD);
            if (beat < LISTEN) tapStatus.setText(t < 0 ? "Escute…" : "Escute… " + (LISTEN - beat));
            else tapStatus.setText("Toque junto! " + taps.size() + " / " + TAPS);
            if (beat >= LISTEN + TAPS + 1) { finishTaps(true); return; }
            pad.postDelayed(this, 50);
        }
    };

    private void onTap(long eventTime) {
        if (mode != 1 || player == null) return;
        double t = player.chartTimeAtTouch(eventTime, false);
        pad.flash();
        if (t > (LISTEN - 0.5) * PERIOD) taps.add(t);
    }

    private void finishTaps(boolean complete) {
        if (player != null) player.pause();
        mode = 0;
        pad.setPlayer(null);
        if (taps.size() < 6) {
            tapResult.setText(complete ? "Poucos toques registrados. Tente de novo tocando junto com cada clique." : "");
            refresh();
            return;
        }
        double[] clicks = new double[LISTEN + TAPS + 2];
        for (int i = 0; i < clicks.length; i++) clicks[i] = i * PERIOD;
        double[] tp = new double[taps.size()];
        for (int i = 0; i < tp.length; i++) tp[i] = taps.get(i);
        last = Calibration.tapDelay(clicks, tp);
        if (last.reliable()) {
            Settings.setTapLatencyMs((float) Math.rint(last.meanMs));
            Settings.setCalibrated(true);
            tapResult.setText(String.format(Locale.US, "Variação entre toques: ±%.0f ms (%d de %d toques usados). Salvo.", last.spreadMs, last.used, last.total));
        } else {
            tapResult.setText(String.format(Locale.US, "Os toques ficaram muito irregulares (±%.0f ms, %d de %d usados). Nada foi alterado: tente de novo, com calma.", last.spreadMs, last.used, last.total));
        }
        refresh();
    }

    private void setVisual(float v) {
        v = Math.max(-300, Math.min(500, Math.round(v)));
        Settings.setAudioLatencyMs(v);
        refresh();
    }

    @Override public void onHidden() { stop(); }
    @Override public void onPause() { stop(); }
    @Override public void onDestroy() { if (player != null) player.release(); player = null; }

    // ------------------------------------------------------------------ visuals

    /** Tap pad (flashes on touch and on the beat) or a beat track that moves toward a hit circle. */
    static final class PulseView extends View {
        private final boolean tapPad;
        private AudioPlayer player;
        private long flashAt;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();

        PulseView(Context c, boolean tapPad) { super(c); this.tapPad = tapPad; setClickable(tapPad); }

        void setPlayer(AudioPlayer pl) { player = pl; invalidate(); }
        void flash() { flashAt = System.nanoTime(); invalidate(); }

        @Override protected void onDraw(Canvas c) {
            int w = getWidth(), h = getHeight();
            double t = player != null && player.isPlaying() ? player.position() : -1e9;
            double inBeat = t >= 0 ? ((t % PERIOD) + PERIOD) % PERIOD : 1e9;
            float beatGlow = inBeat < 120 ? (float) (1 - inBeat / 120) : 0;
            boolean strong = t >= 0 && ((int) Math.floor(t / PERIOD)) % 4 == 0;
            float tap = Math.max(0, 1 - (System.nanoTime() - flashAt) / 1.6e8f);
            if (tapPad) {
                r.set(0, 0, w, h);
                p.setColor(U.blend(Theme.surface2, Theme.accent, 0.08f + 0.35f * tap));
                c.drawRoundRect(r, U.dpf(Theme.R_L), U.dpf(Theme.R_L), p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(U.dpf(2));
                p.setColor(Theme.alpha(Theme.accent, 0.4f + 0.6f * tap));
                c.drawRoundRect(r, U.dpf(Theme.R_L), U.dpf(Theme.R_L), p);
                p.setStyle(Paint.Style.FILL);
                Icons.draw(c, Icons.TAP, w / 2f, h / 2f, U.dpf(44) * (1 + 0.1f * tap), Theme.alpha(Theme.text, 0.5f + 0.5f * tap));
            } else {
                r.set(0, 0, w, h);
                p.setColor(Theme.surface2);
                c.drawRoundRect(r, U.dpf(Theme.R_L), U.dpf(Theme.R_L), p);
                float cx = w * 0.28f, cy = h / 2f, rad = Math.min(h * 0.32f, U.dpf(40));
                // beat markers travelling to the circle
                float pxPerMs = (w - cx) / 1800f;
                if (t > -1e8) {
                    double first = Math.floor(t / PERIOD) * PERIOD;
                    for (double b = first; b < t + 2000; b += PERIOD) {
                        if (b < 0) continue;
                        float x = cx + (float) ((b - t) * pxPerMs);
                        if (x < cx - U.dpf(4)) continue;
                        boolean st = ((int) Math.round(b / PERIOD)) % 4 == 0;
                        p.setColor(Theme.alpha(st ? Theme.playLine : Theme.accent, 0.85f));
                        c.drawRoundRect(x - U.dpf(3), cy - rad * 0.6f, x + U.dpf(3), cy + rad * 0.6f, U.dpf(3), U.dpf(3), p);
                    }
                }
                p.setColor(Theme.alpha(strong ? Theme.playLine : Theme.accent, 0.2f + 0.8f * beatGlow));
                c.drawCircle(cx, cy, rad * (1 + 0.15f * beatGlow), p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(U.dpf(2));
                p.setColor(Theme.text);
                c.drawCircle(cx, cy, rad, p);
                p.setStyle(Paint.Style.FILL);
            }
            if (player != null || tap > 0) postInvalidateOnAnimation();
        }
    }
}
