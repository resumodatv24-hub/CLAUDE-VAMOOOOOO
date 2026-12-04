package com.chartmaker.mobile.screens;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.model.Chart;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectSession;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.audio.AudioPlayer;
import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.util.Locale;

/** Quick in-app test of the chart: plays the music and the notes of one side. */
public class TestScreen extends Screen implements PlayfieldView.Listener {
    private static final double LEAD_IN_MS = 1500;

    private final ProjectSession session;
    private final Chart chart;
    private double startTime;
    private final PlayfieldView field;
    private AudioPlayer player;
    private IconButton pauseBtn, modeBtn;
    private int side = 0;
    private boolean autoplay = false;
    private boolean running;
    private boolean showingResults;
    private FrameLayout rootFrame;

    public TestScreen(MainActivity a, ProjectSession s, Chart c, double from) {
        super(a);
        session = s;
        chart = c;
        // start at the beginning of the beat before the editor position
        double mpb = c.msPerBeat();
        startTime = Math.max(0, Math.floor(from / mpb) * mpb);
        field = new PlayfieldView(a);
    }

    @Override
    public View build() {
        if (field.getParent() != null) ((ViewGroup) field.getParent()).removeView(field);
        rootFrame = new FrameLayout(ctx);
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        pauseBtn = action(Icons.PAUSE, "Pausar / continuar", new Runnable() { @Override public void run() { togglePause(); } });
        modeBtn = action(Icons.SWAP, "Trocar lado / autoplay", new Runnable() { @Override public void run() { chooseMode(); } });
        root.addView(topBar("Teste", modeLabel() + " · a partir de " + EditorView.fmt(startTime), true,
                action(Icons.RESTART, "Reiniciar", new Runnable() { @Override public void run() { restart(startTime); } }),
                action(Icons.PREV, "Do início da música", new Runnable() { @Override public void run() { startTime = 0; act.rebuildTop(); restart(0); } }),
                modeBtn, pauseBtn));
        root.addView(field, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        pauseBtn.setIcon(running ? Icons.PAUSE : (field.isFinished() ? Icons.RESTART : Icons.PLAY));
        rootFrame.addView(root);
        if (showingResults) rootFrame.addView(resultsView(false));
        return rootFrame;
    }

    private String modeLabel() {
        return autoplay ? "Autoplay (" + (side == 0 ? "jogador" : "oponente") + ")" : (side == 0 ? "Você joga: jogador" : "Você joga: oponente");
    }

    @Override
    public void onShown() {
        act.keepScreenOn(true);
        if (player == null) {
            player = new AudioPlayer();
            File dir = act.store.audioDir(session.project.id);
            File inst = chart.instFile.isEmpty() ? null : new File(dir, chart.instFile);
            File voices = chart.voicesFile.isEmpty() ? null : new File(dir, chart.voicesFile);
            player.setListener(new AudioPlayer.Listener() {
                @Override public void onPrepared(double d) { if (!running && !field.isFinished()) restart(startTime); }
                @Override public void onError(String msg) { U.toast(ctx, msg); if (!running) restart(startTime); }
            });
            player.load(inst, voices);
            player.setOffset(chart.audioOffsetMs);
            if (inst == null || !inst.isFile()) {
                U.toast(ctx, "Sem música: o teste roda só com o relógio");
                restart(startTime);
            }
        }
    }

    private final Runnable frame = new Runnable() {
        @Override public void run() {
            if (!running || player == null) return;
            field.update(player.position());
            field.postOnAnimation(this);
        }
    };

    private void restart(double from) {
        if (player == null) return;
        player.pause();
        hideResults();
        field.setup(chart, player, side, autoplay, from, this);
        player.play(from - LEAD_IN_MS);
        running = true;
        if (pauseBtn != null) pauseBtn.setIcon(Icons.PAUSE);
        field.postOnAnimation(frame);
    }

    private void togglePause() {
        if (player == null) return;
        if (field.isFinished()) { restart(startTime); return; }
        if (running) {
            player.pause();
            running = false;
            pauseBtn.setIcon(Icons.PLAY);
        } else {
            player.play(player.position());
            running = true;
            pauseBtn.setIcon(Icons.PAUSE);
            field.postOnAnimation(frame);
        }
    }

    private void chooseMode() {
        String[] items = {"Jogar o lado do jogador", "Jogar o lado do oponente", "Autoplay — jogador", "Autoplay — oponente"};
        U.choose(ctx, "Modo de teste", items, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                side = (w == 1 || w == 3) ? 1 : 0;
                autoplay = w >= 2;
                act.rebuildTop();
                restart(startTime);
            }
        });
    }

    @Override
    public void onFinished() {
        running = false;
        if (player != null) player.pause();
        if (pauseBtn != null) pauseBtn.setIcon(Icons.RESTART);
        showingResults = true;
        if (rootFrame != null) rootFrame.addView(resultsView(true));
    }

    private void hideResults() {
        showingResults = false;
        if (rootFrame == null) return;
        View v = rootFrame.findViewWithTag("results");
        if (v != null) rootFrame.removeView(v);
    }

    static String grade(double acc, int miss, int total) {
        if (total == 0) return "–";
        if (acc >= 99 && miss == 0) return "S";
        if (acc >= 95) return "A";
        if (acc >= 88) return "B";
        if (acc >= 80) return "C";
        return "D";
    }

    /** Results card over the playfield: grade, accuracy, a bar per rating, combo and the mean tap offset. */
    private View resultsView(boolean animate) {
        FrameLayout scrim = new FrameLayout(ctx);
        scrim.setTag("results");
        scrim.setBackgroundColor(Theme.scrim);
        scrim.setClickable(true);
        ScrollView sv = new ScrollView(ctx);
        sv.setFillViewport(true);
        LinearLayout center = U.vbox(ctx);
        center.setGravity(Gravity.CENTER);
        center.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_L), U.dp(Theme.SP_L), U.dp(Theme.SP_L));
        sv.addView(center);
        scrim.addView(sv, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));

        LinearLayout card = U.vbox(ctx);
        card.setBackground(U.outlined(Theme.surface3, Theme.alpha(Theme.line, 0.8f), Theme.R_XL));
        card.setElevation(U.dpf(12));
        card.setPadding(U.dp(Theme.SP_XL), U.dp(Theme.SP_XL), U.dp(Theme.SP_XL), U.dp(Theme.SP_L));
        int cw = Math.min(U.dp(440), ctx.getResources().getDisplayMetrics().widthPixels - U.dp(Theme.SP_L * 2));
        center.addView(card, U.lp(cw, U.WRAP));

        int total = field.total();
        double acc = field.accuracy();
        String g = grade(acc, field.miss, total);
        int gc = "S".equals(g) || "A".equals(g) ? Theme.ok : ("B".equals(g) ? Theme.accent : ("C".equals(g) ? Theme.warn : ("D".equals(g) ? Theme.danger : Theme.textDim)));

        LinearLayout top = U.hbox(ctx);
        top.setGravity(Gravity.CENTER_VERTICAL);
        Ring ring = new Ring(ctx, total == 0 ? 0 : (float) (acc / 100.0), gc, g);
        top.addView(ring, U.lp(U.dp(96), U.dp(96)));
        LinearLayout tt = U.vbox(ctx);
        tt.setPadding(U.dp(Theme.SP_L), 0, 0, 0);
        tt.addView(U.text(ctx, autoplay ? "AUTOPLAY" : "FIM DO TESTE", Theme.TS_CAPTION, Theme.accent, true));
        tt.addView(U.text(ctx, total == 0 ? "Sem notas" : String.format(Locale.US, "%.2f%%", acc), Theme.TS_DISPLAY - 2, Theme.text, true));
        tt.addView(U.text(ctx, (side == 0 ? "Lado do jogador" : "Lado do oponente") + " · " + total + (total == 1 ? " nota" : " notas"), Theme.TS_SMALL, Theme.textDim, false));
        top.addView(tt, U.weight(1));
        card.addView(top);

        if (total == 0) {
            TextView n = U.note(ctx, "Não há notas deste lado a partir de " + EditorView.fmt(startTime) + ". Troque o lado no botão de modo, ou volte e coloque notas.");
            n.setPadding(0, U.dp(Theme.SP_L), 0, 0);
            card.addView(n);
        } else {
            LinearLayout bars = U.vbox(ctx);
            bars.setPadding(0, U.dp(Theme.SP_L), 0, U.dp(Theme.SP_S));
            int max = Math.max(1, Math.max(Math.max(field.sick, field.good), Math.max(Math.max(field.bad, field.shit), field.miss)));
            bars.addView(bar("Sick", field.sick, max, Theme.accent, animate, 0));
            bars.addView(bar("Good", field.good, max, Theme.ok, animate, 1));
            bars.addView(bar("Bad", field.bad, max, Theme.warn, animate, 2));
            bars.addView(bar("Shit", field.shit, max, Theme.shade(Theme.danger, 0.25f), animate, 3));
            bars.addView(bar("Erros", field.miss, max, Theme.danger, animate, 4));
            card.addView(bars);

            LinearLayout stats = U.hbox(ctx);
            stats.addView(stat("Combo máx.", String.valueOf(field.maxCombo)), U.weight(1));
            stats.addView(stat("Holds soltos", String.valueOf(field.holdsDropped)), U.weight(1));
            String off = field.offsetSamples() >= 8 ? String.format(Locale.US, "%+.0f ms", field.meanOffset()) : "—";
            stats.addView(stat("Atraso médio", off), U.weight(1));
            card.addView(stats, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S), 0, 0));

            if (!autoplay && field.offsetSamples() >= 8 && Math.abs(field.meanOffset()) > 25) {
                double m = field.meanOffset();
                TextView hint = U.note(ctx, (m > 0 ? "Em média você tocou depois das notas." : "Em média você tocou antes das notas.")
                        + " Se isso acontece sempre, calibre o áudio; se for só nesta música, ajuste o offset dela.");
                hint.setPadding(0, U.dp(Theme.SP_M), 0, 0);
                card.addView(hint);
                TextView cal = U.button(ctx, "Calibrar áudio", U.OUTLINE);
                cal.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new CalibrationScreen(act)); } }));
                card.addView(cal, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S), 0, 0));
            }
        }

        LinearLayout btns = U.hbox(ctx);
        btns.setPadding(0, U.dp(Theme.SP_L), 0, 0);
        TextView back = U.button(ctx, "Voltar ao editor", U.NORMAL);
        back.setOnClickListener(U.click(new Runnable() { @Override public void run() { if (act.top() == TestScreen.this) act.pop(); } }));
        btns.addView(back, U.weight(1));
        View gap = new View(ctx);
        btns.addView(gap, U.lp(U.dp(Theme.SP_S), 1));
        TextView again = U.button(ctx, "Repetir", U.PRIMARY);
        again.setOnClickListener(U.click(new Runnable() { @Override public void run() { restart(startTime); } }));
        btns.addView(again, U.weight(1));
        card.addView(btns);

        if (animate) {
            scrim.setAlpha(0f);
            scrim.animate().alpha(1f).setDuration(Theme.ANIM).start();
            card.setScaleX(0.92f); card.setScaleY(0.92f);
            card.animate().scaleX(1f).scaleY(1f).setDuration(Theme.ANIM + 60).setInterpolator(new android.view.animation.OvershootInterpolator(1.2f)).start();
        } else ring.done();
        return scrim;
    }

    private View bar(String label, int n, int max, int color, boolean animate, int order) {
        LinearLayout row = U.hbox(ctx);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, U.dp(3), 0, U.dp(3));
        row.addView(U.text(ctx, label, Theme.TS_SMALL, Theme.text, true), U.lp(U.dp(52), U.WRAP));
        FrameLayout track = new FrameLayout(ctx);
        track.setBackground(U.rounded(Theme.alpha(Theme.text, 0.07f), 5));
        View fillV = new View(ctx);
        fillV.setBackground(U.rounded(color, 5));
        fillV.setPivotX(0);
        float k = n == 0 ? 0 : Math.max(0.03f, n / (float) max);
        fillV.setScaleX(animate ? 0f : k);
        if (animate) fillV.animate().scaleX(k).setStartDelay(120 + order * 60L).setDuration(380).setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
        track.addView(fillV, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));
        row.addView(track, new LinearLayout.LayoutParams(0, U.dp(10), 1));
        TextView num = U.text(ctx, String.valueOf(n), Theme.TS_SMALL, Theme.textDim, true);
        num.setGravity(Gravity.END);
        row.addView(num, U.lp(U.dp(44), U.WRAP));
        return row;
    }

    private View stat(String label, String value) {
        LinearLayout b = U.vbox(ctx);
        b.setGravity(Gravity.CENTER_HORIZONTAL);
        b.setPadding(U.dp(Theme.SP_XS), U.dp(Theme.SP_S), U.dp(Theme.SP_XS), U.dp(Theme.SP_S));
        TextView v = U.text(ctx, value, Theme.TS_TITLE, Theme.text, true);
        v.setGravity(Gravity.CENTER);
        b.addView(v);
        TextView l = U.text(ctx, label, Theme.TS_CAPTION, Theme.textDim, false);
        l.setGravity(Gravity.CENTER);
        b.addView(l);
        return b;
    }

    /** Accuracy ring with the grade letter in the middle; fills up when shown. */
    private static final class Ring extends View {
        private final float target;
        private final int color;
        private final String grade;
        private final long start = android.os.SystemClock.uptimeMillis();
        private boolean done;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Ring(android.content.Context c, float target, int color, String grade) {
            super(c); this.target = target; this.color = color; this.grade = grade;
            setContentDescription("Nota " + grade);
        }
        void done() { done = true; }
        @Override protected void onDraw(Canvas c) {
            float k = done ? 1f : Math.min(1f, (android.os.SystemClock.uptimeMillis() - start) / 700f);
            k = 1 - (1 - k) * (1 - k) * (1 - k);
            float sw = U.dpf(7);
            r.set(sw, sw, getWidth() - sw, getHeight() - sw);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(sw);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setColor(Theme.alpha(Theme.text, 0.08f));
            c.drawOval(r, p);
            p.setColor(color);
            if (target > 0) c.drawArc(r, -90, 360 * target * k, false, p);
            p.setStyle(Paint.Style.FILL);
            p.setTextAlign(Paint.Align.CENTER);
            p.setFakeBoldText(true);
            p.setTextSize(U.sp(38));
            p.setColor(color);
            c.drawText(grade, getWidth() / 2f, getHeight() / 2f + U.sp(13), p);
            if (k < 1) postInvalidateOnAnimation();
        }
    }

    @Override
    public void onPause() {
        if (running) togglePause();
    }

    @Override
    public void onHidden() {
        running = false;
        if (player != null) player.pause();
        act.keepScreenOn(false);
    }

    @Override
    public void onDestroy() {
        running = false;
        if (player != null) player.release();
        player = null;
    }

}
