package com.chartmaker.mobile.screens;

import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;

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
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        pauseBtn = action(Icons.PAUSE, "Pausar / continuar", new Runnable() { @Override public void run() { togglePause(); } });
        modeBtn = action(Icons.SWAP, "Trocar lado / autoplay", new Runnable() { @Override public void run() { chooseMode(); } });
        root.addView(topBar("Modo de teste", modeLabel() + " · a partir de " + EditorView.fmt(startTime), true,
                action(Icons.RESTART, "Reiniciar", new Runnable() { @Override public void run() { restart(startTime); } }),
                action(Icons.PREV, "Do início da música", new Runnable() { @Override public void run() { startTime = 0; act.rebuildTop(); restart(0); } }),
                modeBtn, pauseBtn));
        root.addView(field, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        pauseBtn.setIcon(running ? Icons.PAUSE : Icons.PLAY);
        return root;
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
        StringBuilder sb = new StringBuilder();
        sb.append(String.format(Locale.US, "Notas: %d\nSick: %d   Good: %d   Bad: %d   Shit: %d\nErros: %d   Holds soltos: %d\nCombo máximo: %d\nPrecisão: %.2f%%",
                field.total(), field.sick, field.good, field.bad, field.shit, field.miss, field.holdsDropped, field.maxCombo, field.accuracy()));
        if (field.offsetSamples() >= 8) {
            double m = field.meanOffset();
            sb.append(String.format(Locale.US, "\n\nAtraso médio dos seus toques: %+.0f ms", m));
            if (Math.abs(m) > 25) sb.append(m > 0 ? " (você tocou depois das notas, em média)" : " (você tocou antes das notas, em média)")
                    .append(". Se isso se repetir sempre, pode ser latência do aparelho ou o offset da música.");
        }
        U.dialog(ctx).setTitle("Resultado do teste").setMessage(sb.toString())
                .setPositiveButton("Voltar ao editor", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { if (act.top() == TestScreen.this) act.pop(); }
                })
                .setNegativeButton("Repetir", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { restart(startTime); }
                }).show();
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
