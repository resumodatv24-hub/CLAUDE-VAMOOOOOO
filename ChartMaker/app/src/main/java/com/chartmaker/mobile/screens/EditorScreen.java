package com.chartmaker.mobile.screens;

import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;

import com.chartmaker.core.edit.ChartEditor;
import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Section;
import com.chartmaker.core.validate.ChartValidator;
import com.chartmaker.core.validate.Issue;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectSession;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.audio.AudioPlayer;
import com.chartmaker.mobile.audio.WaveformLoader;
import com.chartmaker.mobile.ui.FlowLayout;
import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Chart editor: grid + playback + edit tools. */
public class EditorScreen extends Screen implements EditorView.Host, ChartEditor.Listener {

    static final String[] NOTE_TYPES = {"", "Alt Animation", "Hey!", "Hurt Note", "GF Sing", "No Animation"};
    static final int[] SNAPS = {1, 2, 3, 4, 6, 8, 12, 16, 24, 32};

    private final ProjectSession session;
    private final Chart chart;
    private final ChartEditor ed;
    private final EditorView view;
    private AudioPlayer player;
    private WaveformLoader waveLoader;

    private IconButton undoBtn, redoBtn, playBtn, toolNotes, toolSelect, toolScroll, sideBoth, sidePlayer, sideOpp, snapBtn, typeBtn, speedBtn;
    private final List<IconButton> selButtons = new ArrayList<IconButton>();
    private IconButton pasteBtn;
    private SeekBar seek;
    private TextView timeLabel;
    private boolean seekFromCode;
    private double lastHitTime = -1;
    /** Key of the hit/beat snapshot handed to the audio thread (rebuilt when notes, BPM or sections change). */
    private String audioDataKey = "";
    private long lastLabelUpdate;
    private boolean shown;
    private byte[] lastPeaks;

    public EditorScreen(MainActivity a, ProjectSession s, Chart c) {
        super(a);
        session = s;
        chart = c;
        ed = new ChartEditor(c);
        ed.setListener(this);
        view = new EditorView(a);
        view.bind(ed, this);
        view.setStepPx(U.dpf(Settings.stepDp()));
        view.setSnap(Settings.snap());
        view.setSideMode(Settings.sideMode());
    }

    /** The chart being edited (also used by the UI tests). */
    public Chart chartForTest() { return chart; }

    // ------------------------------------------------------------------ layout

    // tabs of the bottom toolbar (side panel in landscape)
    static final int TAB_TOOLS = 0, TAB_SEL = 1, TAB_TIME = 2;
    private static final String[] TAB_NAMES = {"Ferramentas", "Seleção", "Tempo"};
    private int tab = TAB_TOOLS, tabBeforeSel = TAB_TOOLS;
    private boolean selTabAuto;
    private TextView[] tabLabels;
    private View[] tabBars;
    private ViewGroup tabContent;
    private View[][] groups;
    private IconButton testBtn, metroBtn, hitBtn;
    private View tabStrip;
    private com.chartmaker.mobile.ui.Tour tour;
    private boolean tourRequested;

    @Override
    public View build() {
        boolean land = isLandscape();
        selButtons.clear();
        if (view.getParent() != null) ((ViewGroup) view.getParent()).removeView(view);

        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        undoBtn = action(Icons.UNDO, "Desfazer", new Runnable() { @Override public void run() { undo(); } });
        redoBtn = action(Icons.REDO, "Refazer", new Runnable() { @Override public void run() { redo(); } });
        IconButton menu = action(Icons.MENU, "Mais opções", new Runnable() { @Override public void run() { menu(); } });
        LinearLayout bar = topBar(chart.songName, chart.difficultyName + " · " + Json.formatNumber(chart.bpm) + " BPM", true, undoBtn, redoBtn, menu);
        bar.getChildAt(1).setOnClickListener(U.click(new Runnable() { @Override public void run() { openSettings(); } }));
        root.addView(bar);

        // transport: play · seek bar · time · test
        LinearLayout transport = U.hbox(ctx);
        transport.setBackgroundColor(Theme.surface);
        transport.setPadding(U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_XS), U.dp(2));
        playBtn = action(Icons.PLAY, "Tocar / pausar", new Runnable() { @Override public void run() { togglePlay(); } });
        playBtn.setBackground(U.rounded(Theme.accentSoft, 24));
        transport.addView(playBtn, U.lpm(U.dp(Theme.TOUCH), U.dp(Theme.TOUCH), 0, U.dp(2), 0, U.dp(2)));
        seek = new SeekBar(ctx);
        seek.setMax(10000);
        seek.setProgressTintList(android.content.res.ColorStateList.valueOf(Theme.accent));
        seek.setThumbTintList(android.content.res.ColorStateList.valueOf(Theme.accent));
        seek.setContentDescription("Posição na música");
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar s, int p, boolean fromUser) {
                if (!fromUser || seekFromCode) return;
                if (player != null && player.isPlaying()) pause();
                view.setTime(p / 10000.0 * view.maxTime());
                updateLabels();
            }
            @Override public void onStartTrackingTouch(SeekBar s) { }
            @Override public void onStopTrackingTouch(SeekBar s) { }
        });
        transport.addView(seek, new LinearLayout.LayoutParams(0, U.dp(Theme.TOUCH), 1));
        timeLabel = U.text(ctx, "", Theme.TS_CAPTION - 0.5f, Theme.textDim, false);
        timeLabel.setGravity(android.view.Gravity.END);
        timeLabel.setPadding(U.dp(2), 0, U.dp(Theme.SP_XS), 0);
        timeLabel.setMinHeight(U.dp(Theme.TOUCH));
        timeLabel.setGravity(android.view.Gravity.CENTER_VERTICAL | android.view.Gravity.END);
        timeLabel.setOnClickListener(U.click(new Runnable() { @Override public void run() { goToTimePrompt(); } }));
        timeLabel.setContentDescription("Ir para um tempo");
        transport.addView(timeLabel);
        testBtn = btn(Icons.TEST, "Testar", new Runnable() { @Override public void run() { openTest(); } });
        testBtn.setContentDescription("Testar o chart a partir daqui");
        transport.addView(testBtn);

        groups = new View[][]{toolGroup(), selectionGroup(), timeGroup()};

        if (!land) {
            root.addView(transport);
            root.addView(view, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
            tabStrip = tabBar();
            root.addView(tabStrip);
            HorizontalScrollView hs = new HorizontalScrollView(ctx);
            hs.setHorizontalScrollBarEnabled(false);
            hs.setBackgroundColor(Theme.surface);
            hs.setFillViewport(true);
            LinearLayout row = U.hbox(ctx);
            row.setPadding(U.dp(Theme.SP_XS), U.dp(2), U.dp(Theme.SP_XS), U.dp(Theme.SP_XS));
            hs.addView(row);
            tabContent = row;
            root.addView(hs);
        } else {
            LinearLayout body = U.hbox(ctx);
            body.setGravity(0);
            LinearLayout left = U.vbox(ctx);
            left.addView(transport);
            left.addView(view, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
            body.addView(left, new LinearLayout.LayoutParams(0, U.MATCH, 1));
            LinearLayout panel = U.vbox(ctx);
            panel.setBackgroundColor(Theme.surface);
            tabStrip = tabBar();
            panel.addView(tabStrip);
            ScrollView side = new ScrollView(ctx);
            FlowLayout flow = new FlowLayout(ctx);
            flow.setPadding(U.dp(Theme.SP_XS), U.dp(Theme.SP_XS), U.dp(Theme.SP_XS), U.dp(Theme.SP_M));
            side.addView(flow);
            tabContent = flow;
            panel.addView(side, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
            View edge = new View(ctx);
            edge.setBackgroundColor(Theme.line);
            body.addView(edge, U.lp(1, U.MATCH));
            int w = Math.min(U.dp(312), ctx.getResources().getDisplayMetrics().widthPixels * 2 / 5);
            body.addView(panel, new LinearLayout.LayoutParams(w, U.MATCH));
            root.addView(body, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        }
        showTab(tab);
        refreshAll();
        return root;
    }

    /** Tab strip: Ferramentas · Seleção · Tempo. */
    private View tabBar() {
        LinearLayout tabs = U.hbox(ctx);
        tabs.setBackgroundColor(Theme.surface);
        tabLabels = new TextView[TAB_NAMES.length];
        tabBars = new View[TAB_NAMES.length];
        for (int i = 0; i < TAB_NAMES.length; i++) {
            final int k = i;
            LinearLayout cell = U.vbox(ctx);
            cell.setGravity(android.view.Gravity.CENTER);
            cell.setClickable(true);
            cell.setBackground(U.pressable(0x00000000, Theme.alpha(Theme.text, 0.08f), 0));
            TextView t = U.text(ctx, TAB_NAMES[i], Theme.TS_SMALL, Theme.textDim, true);
            t.setGravity(android.view.Gravity.CENTER);
            t.setPadding(0, U.dp(Theme.SP_S + 2), 0, U.dp(Theme.SP_S));
            cell.addView(t, U.lp(U.MATCH, U.WRAP));
            View ind = new View(ctx);
            ind.setBackground(U.rounded(Theme.accent, 2));
            cell.addView(ind, U.lpm(U.dp(36), U.dp(3), 0, 0, 0, 0));
            cell.setOnClickListener(U.click(new Runnable() { @Override public void run() { selTabAuto = false; showTab(k); } }));
            cell.setContentDescription("Aba " + TAB_NAMES[i]);
            tabLabels[i] = t;
            tabBars[i] = ind;
            tabs.addView(cell, new LinearLayout.LayoutParams(0, U.dp(Theme.TOUCH), 1));
        }
        LinearLayout wrap = U.vbox(ctx);
        View top = new View(ctx);
        top.setBackgroundColor(Theme.line);
        wrap.addView(top, U.lp(U.MATCH, 1));
        wrap.addView(tabs, U.lp(U.MATCH, U.WRAP));
        return wrap;
    }

    private void showTab(int k) {
        tab = k;
        if (tabContent == null || groups == null) return;
        tabContent.removeAllViews();
        for (View v : groups[k]) {
            if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
            tabContent.addView(v);
        }
        for (int i = 0; i < tabLabels.length; i++) {
            boolean on = i == k;
            tabLabels[i].setTextColor(on ? Theme.accent : Theme.textDim);
            tabBars[i].setVisibility(on ? View.VISIBLE : View.INVISIBLE);
        }
        tabLabels[TAB_SEL].setText(view.selectionSize() > 0 ? "Seleção (" + view.selectionSize() + ")" : "Seleção");
        tabContent.setAlpha(0f);
        tabContent.animate().alpha(1f).setDuration(Theme.ANIM_FAST).start();
    }

    private View sep() {
        View v = new View(ctx);
        v.setBackgroundColor(Theme.line);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(U.dp(1), U.dp(34));
        lp.setMargins(U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_XS), 0);
        lp.gravity = android.view.Gravity.CENTER_VERTICAL;
        v.setLayoutParams(lp);
        return v;
    }

    private IconButton btn(int icon, String label, Runnable r) {
        IconButton b = new IconButton(ctx, icon, label);
        b.setOnClickListener(U.click(r));
        return b;
    }

    private View[] toolGroup() {
        toolNotes = btn(Icons.PENCIL, "Notas", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_NOTES); } });
        toolNotes.setContentDescription("Notas: tocar coloca/apaga, arrastar cria hold");
        toolSelect = btn(Icons.SELECT, "Selecionar", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_SELECT); } });
        toolSelect.setContentDescription("Selecionar: toque ou arraste uma caixa");
        toolScroll = btn(Icons.HAND, "Rolar", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_SCROLL); } });
        toolScroll.setContentDescription("Rolar: arrastar só navega, sem editar");
        sideBoth = btn(Icons.GRID, "Ambos", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_BOTH); } });
        sideBoth.setContentDescription("Mostrar os dois lados");
        sideOpp = btn(Icons.SIDE_LEFT, "Oponente", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_OPPONENT); } });
        sideOpp.setContentDescription("Mostrar só o oponente (colunas maiores)");
        sidePlayer = btn(Icons.SIDE_RIGHT, "Jogador", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_PLAYER); } });
        sidePlayer.setContentDescription("Mostrar só o jogador (colunas maiores)");
        snapBtn = btn(Icons.MAGNET, "", new Runnable() { @Override public void run() { chooseSnap(); } });
        typeBtn = btn(Icons.TAG, "", new Runnable() { @Override public void run() { chooseNoteType(); } });
        return new View[]{toolNotes, toolSelect, toolScroll, sep(), snapBtn, typeBtn, sep(), sideBoth, sideOpp, sidePlayer};
    }

    private View[] timeGroup() {
        speedBtn = btn(Icons.SPEED, "", new Runnable() { @Override public void run() { chooseSpeed(); } });
        speedBtn.setContentDescription("Velocidade de reprodução");
        metroBtn = btn(Icons.METRONOME, "Metrônomo", new Runnable() { @Override public void run() { toggleMetronome(); } });
        metroBtn.setContentDescription("Metrônomo (clique mais forte no início da seção)");
        hitBtn = btn(Icons.TICK, "Som notas", new Runnable() { @Override public void run() { toggleHitSounds(); } });
        hitBtn.setContentDescription("Som ao passar pelas notas");
        IconButton prev = btn(Icons.PREV, "Seção ant.", new Runnable() { @Override public void run() { jumpSection(-1); } });
        prev.setContentDescription("Ir para a seção anterior");
        IconButton next = btn(Icons.NEXT, "Próx. seção", new Runnable() { @Override public void run() { jumpSection(1); } });
        next.setContentDescription("Ir para a próxima seção");
        return new View[]{
                prev, next,
                btn(Icons.MINUS, "−1 batida", new Runnable() { @Override public void run() { nudge(-1); } }),
                btn(Icons.PLUS, "+1 batida", new Runnable() { @Override public void run() { nudge(1); } }),
                sep(),
                speedBtn, metroBtn, hitBtn,
                sep(),
                btn(Icons.ZOOM_OUT, "Afastar", new Runnable() { @Override public void run() { zoom(1 / 1.25f); } }),
                btn(Icons.ZOOM_IN, "Aproximar", new Runnable() { @Override public void run() { zoom(1.25f); } }),
                sep(),
                btn(Icons.SECTION, "Seção…", new Runnable() { @Override public void run() { sectionDialog(); } }),
                btn(Icons.MUSIC, "BPM", new Runnable() { @Override public void run() { bpmDialog(); } }),
                btn(Icons.CLOCK, "Offset", new Runnable() { @Override public void run() { offsetDialog(); } }),
        };
    }

    private View[] selectionGroup() {
        IconButton del = btn(Icons.TRASH, "Excluir", new Runnable() { @Override public void run() { deleteSel(); } });
        del.setTint(Theme.danger);
        IconButton dup = btn(Icons.DUPLICATE, "Duplicar", new Runnable() { @Override public void run() { duplicateSel(); } });
        dup.setContentDescription("Duplicar logo depois da seleção");
        IconButton copy = btn(Icons.COPY, "Copiar", new Runnable() { @Override public void run() { copySel(false); } });
        IconButton cut = btn(Icons.CUT, "Recortar", new Runnable() { @Override public void run() { copySel(true); } });
        pasteBtn = btn(Icons.PASTE, "Colar", new Runnable() { @Override public void run() { paste(); } });
        pasteBtn.setContentDescription("Colar na linha de reprodução");
        IconButton hm = btn(Icons.HOLD_MINUS, "Hold −", new Runnable() { @Override public void run() { holdDelta(-1); } });
        IconButton hp = btn(Icons.HOLD_PLUS, "Hold +", new Runnable() { @Override public void run() { holdDelta(1); } });
        IconButton mir = btn(Icons.MIRROR, "Espelhar", new Runnable() { @Override public void run() { setSel(ed.mirrorDirections(view.getSelection())); edited("mirror"); } });
        mir.setContentDescription("Espelhar esquerda ↔ direita");
        IconButton swap = btn(Icons.SWAP, "Trocar lado", new Runnable() { @Override public void run() { setSel(ed.swapSides(view.getSelection())); edited("swap"); } });
        swap.setContentDescription("Trocar jogador ↔ oponente");
        IconButton type = btn(Icons.TAG, "Tipo…", new Runnable() { @Override public void run() { setTypeOfSelection(); } });
        IconButton none = btn(Icons.DESELECT, "Limpar", new Runnable() { @Override public void run() { view.clearSelection(); } });
        none.setContentDescription("Limpar a seleção");
        selButtons.add(del); selButtons.add(dup); selButtons.add(copy); selButtons.add(cut); selButtons.add(hm);
        selButtons.add(hp); selButtons.add(mir); selButtons.add(swap); selButtons.add(type); selButtons.add(none);
        IconButton secAll = btn(Icons.SELECT_ALL, "Sel. seção", new Runnable() { @Override public void run() { selectSection(); } });
        secAll.setContentDescription("Selecionar as notas da seção atual");
        IconButton secNext = btn(Icons.SECTION_COPY, "Seção → próx.", new Runnable() { @Override public void run() { copySectionToNext(); } });
        secNext.setContentDescription("Duplicar as notas desta seção na próxima seção");
        return new View[]{secAll, secNext, pasteBtn, sep(), del, dup, copy, cut, sep(), hm, hp, mir, swap, type, none};
    }

    // ------------------------------------------------------------------ state refresh

    private void refreshAll() {
        int tool = view.getTool();
        toolNotes.setChecked(tool == EditorView.TOOL_NOTES);
        toolSelect.setChecked(tool == EditorView.TOOL_SELECT);
        toolScroll.setChecked(tool == EditorView.TOOL_SCROLL);
        int side = view.getSideMode();
        sideBoth.setChecked(side == EditorView.SIDE_BOTH);
        sidePlayer.setChecked(side == EditorView.SIDE_PLAYER);
        sideOpp.setChecked(side == EditorView.SIDE_OPPONENT);
        snapBtn.setLabel("Snap " + snapName(view.getSnap()));
        snapBtn.setContentDescription("Grade de encaixe (snap): " + snapName(view.getSnap()));
        String t = view.getNoteType();
        typeBtn.setLabel(t.isEmpty() ? "Tipo: normal" : "Tipo: " + (t.length() > 10 ? t.substring(0, 10) + "…" : t));
        typeBtn.setContentDescription("Tipo das notas novas");
        speedBtn.setLabel("Vel. " + (player != null ? fmtSpeed(player.speed()) : "1x"));
        speedBtn.setChecked(player != null && player.speed() != 1f);
        if (metroBtn != null) metroBtn.setChecked(Settings.metronome());
        if (hitBtn != null) hitBtn.setChecked(Settings.hitSounds());
        refreshUndo();
        onSelectionChanged();
        updateLabels();
    }

    private void refreshUndo() {
        if (undoBtn == null) return;
        undoBtn.setEnabled(ed.canUndo());
        redoBtn.setEnabled(ed.canRedo());
        boolean pl = player != null && player.isPlaying();
        playBtn.setIcon(pl ? Icons.PAUSE : Icons.PLAY);
        playBtn.setBackground(U.rounded(pl ? Theme.alpha(Theme.playLine, 0.25f) : Theme.accentSoft, 24));
    }

    static String snapName(int div) {
        return "1/" + (div * 4);
    }

    static String fmtSpeed(float s) {
        return (s == Math.rint(s) ? String.valueOf((int) s) : String.valueOf(s)) + "x";
    }

    private void updateLabels() {
        if (timeLabel == null) return;
        double t = view.getTime();
        int si = chart.sectionIndexAt(t);
        double beat = t / chart.msPerBeat();
        timeLabel.setText(EditorView.fmt(t) + " / " + EditorView.fmt(view.maxTime()) + "\nS" + (si + 1) + "/" + chart.sections.size() + " · batida " + String.format(Locale.US, "%.2f", beat));
        double max = view.maxTime();
        seekFromCode = true;
        seek.setProgress(max > 0 ? (int) Math.round(t / max * 10000) : 0);
        seekFromCode = false;
    }

    // ------------------------------------------------------------------ lifecycle

    @Override
    public void onShown() {
        shown = true;
        act.keepScreenOn(Settings.keepScreenOn());
        act.setOpenProject(session.project.id);
        loadAudio();
        view.setStepPx(view.getStepPx());
        refreshAll();
        if (tourRequested || Settings.editorTourStep() >= 0 && !tourDeclined()) {
            tourRequested = false;
            view.post(new Runnable() { @Override public void run() { if (shown && act.top() == EditorScreen.this) startTour(); } });
        }
    }

    /** The automatic tour only runs once (first editor ever opened); later it starts from the menu. */
    private boolean tourDeclined() { return Settings.editorTourStep() < 0; }

    private void loadAudio() {
        if (player != null) player.release();
        player = new AudioPlayer();
        File dir = act.store.audioDir(session.project.id);
        File inst = chart.instFile.isEmpty() ? null : new File(dir, chart.instFile);
        File voices = chart.voicesFile.isEmpty() ? null : new File(dir, chart.voicesFile);
        player.setListener(new AudioPlayer.Listener() {
            @Override public void onPrepared(double durationMs) {
                if (durationMs > 0 && Math.abs(durationMs - chart.audioLengthMs) > 1) {
                    chart.audioLengthMs = durationMs;
                    chart.ensureSections();
                    session.markDirty();
                }
                updateLabels();
                view.invalidate();
            }
            @Override public void onError(String msg) { U.toast(ctx, msg); }
        });
        player.load(inst, voices);
        player.setOffset(chart.audioOffsetMs);
        player.setHitSounds(Settings.hitSounds());
        player.setMetronome(Settings.metronome());
        audioDataKey = "";
        syncAudioData();
        if (inst != null && !inst.isFile()) U.toast(ctx, "Arquivo de música não encontrado no projeto. Importe-o de novo nas configurações do chart.");
        if (waveLoader != null) waveLoader.cancel();
        view.setWaveform(null, 0);
        if (inst != null && inst.isFile() && Settings.waveform()) {
            waveLoader = new WaveformLoader();
            waveLoader.load(inst, new WaveformLoader.Callback() {
                @Override public void onWaveform(byte[] peaks) { lastPeaks = peaks; if (shown) view.setWaveform(peaks, chart.audioOffsetMs); }
            });
        }
    }

    @Override
    public void onHidden() {
        shown = false;
        // leaving the editor mid-tour (e.g. to open a menu screen) keeps the step: it comes back on return
        if (tour != null && tour.isActive()) tour.detach();
        tour = null;
        pause();
        if (player != null) { player.release(); player = null; }
        if (waveLoader != null) waveLoader.cancel();
        act.keepScreenOn(false);
        Settings.setStepDp(view.getStepPx() / U.dpf(1));
        session.saveNow();
    }

    @Override
    public void onPause() {
        pause();
        session.saveNow();
    }

    @Override
    public void onDestroy() {
        if (player != null) player.release();
        if (waveLoader != null) waveLoader.cancel();
        session.saveNow();
    }

    @Override
    public boolean onBack() {
        if (view.selectionSize() > 0) { view.clearSelection(); return true; }
        return false;
    }

    // ------------------------------------------------------------------ host callbacks

    @Override
    public void onChartChanged() {
        session.markDirty();
        view.pruneSelection();
        view.invalidate();
        refreshUndo();
    }

    @Override
    public void onSelectionChanged() {
        boolean any = view.selectionSize() > 0;
        for (IconButton b : selButtons) b.setEnabled(any);
        if (pasteBtn != null) pasteBtn.setEnabled(!ChartEditor.clipboardEmpty());
        if (tabLabels == null) return;
        // contextual: selecting notes opens the Seleção tab; clearing goes back
        if (any && tab != TAB_SEL) { tabBeforeSel = tab; selTabAuto = true; showTab(TAB_SEL); }
        else if (!any && tab == TAB_SEL && selTabAuto) { selTabAuto = false; showTab(tabBeforeSel); }
        else tabLabels[TAB_SEL].setText(any ? "Seleção (" + view.selectionSize() + ")" : "Seleção");
    }

    @Override
    public void onTimeChanged(boolean byUser) {
        long now = System.currentTimeMillis();
        if (now - lastLabelUpdate > 60) { lastLabelUpdate = now; updateLabels(); }
    }

    @Override
    public void onUserSeekStart() {
        if (player != null && player.isPlaying()) pause();
    }

    @Override
    public void onEdited(String what) {
        tourAction(what);
        if (what.startsWith("add") && Settings.haptics()) view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        if (what.equals("dup")) U.toast(ctx, "Já existe uma nota nessa posição");
        if (what.equals("move-collide")) U.toast(ctx, "Algumas notas não foram movidas porque colidiriam com outras");
        refreshUndo();
    }

    private void edited(String what) { onEdited(what); }

    // ------------------------------------------------------------------ playback

    private final Runnable frame = new Runnable() {
        @Override public void run() {
            if (player == null || !player.isPlaying() || !shown) return;
            double t = player.position();
            if (t > view.maxTime() + 500) { pause(); view.setTime(view.maxTime()); updateLabels(); return; }
            // receptor flashes for notes crossed since the last frame (the tick itself is mixed in the audio stream)
            if (lastHitTime >= 0 && t > lastHitTime) {
                List<Note> ns = chart.notes;
                for (int i = lowerBound(ns, lastHitTime + 1e-6); i < ns.size() && ns.get(i).time <= t; i++) view.flash(ns.get(i).data);
            }
            lastHitTime = t;
            syncAudioData();
            view.setTime(t);
            onTimeChanged(false);
            view.postOnAnimation(this);
        }
    };

    /** First index of a note with time >= t (notes are kept sorted by time). */
    static int lowerBound(List<Note> ns, double t) {
        int lo = 0, hi = ns.size();
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (ns.get(mid).time < t) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    /** Hands the audio thread an immutable copy of the note times and beat grid when they changed. */
    private void syncAudioData() {
        if (player == null) return;
        String key = chart.revision + "/" + chart.bpm + "/" + chart.sections.size() + "/" + chart.notes.size();
        if (key.equals(audioDataKey)) return;
        audioDataKey = key;
        double[] hits = new double[chart.notes.size()];
        for (int i = 0; i < hits.length; i++) hits[i] = chart.notes.get(i).time;
        java.util.Arrays.sort(hits);
        player.setHitTimes(hits);
        double[] st = chart.sectionStarts();
        double mpb = chart.msPerBeat();
        List<Double> beats = new ArrayList<Double>();
        List<Boolean> strong = new ArrayList<Boolean>();
        for (int s = 0; s < chart.sections.size(); s++) {
            for (double b = st[s]; b < st[s + 1] - 1e-6; b += mpb) { beats.add(b); strong.add(b == st[s]); }
        }
        // keep clicking past the last section (the song may be longer than the charted part)
        double end = Math.max(st[chart.sections.size()], view.maxTime()) + 8 * mpb;
        for (double b = st[chart.sections.size()]; b < end; b += mpb) { beats.add(b); strong.add(false); }
        double[] bt = new double[beats.size()];
        boolean[] sg = new boolean[beats.size()];
        for (int i = 0; i < bt.length; i++) { bt[i] = beats.get(i); sg[i] = strong.get(i); }
        player.setBeats(bt, sg);
    }

    private void togglePlay() {
        if (player == null) return;
        if (player.isPlaying()) pause(); else play();
    }

    private void play() {
        if (player == null) return;
        if (!player.hasAudio() && !chart.instFile.isEmpty()) U.toast(ctx, "Carregando áudio… tocando sem música por enquanto");
        else if (chart.instFile.isEmpty()) U.toast(ctx, "Sem música: importe o áudio nas configurações do chart");
        view.stopFling();
        double t = view.getTime();
        if (t >= view.maxTime() - 10) t = 0;
        lastHitTime = t;
        syncAudioData();
        player.play(t);
        tourAction("play");
        view.setPlaying(true);
        refreshUndo();
        view.postOnAnimation(frame);
    }

    private void pause() {
        if (player == null || !player.isPlaying()) return;
        player.pause();
        view.setPlaying(false);
        view.setTime(player.position());
        lastHitTime = -1;
        refreshUndo();
        updateLabels();
    }

    // ------------------------------------------------------------------ actions

    private void undo() {
        if (ed.undo()) { view.pruneSelection(); onSelectionChanged(); }
        refreshUndo();
    }

    private void redo() {
        if (ed.redo()) { view.pruneSelection(); onSelectionChanged(); }
        refreshUndo();
    }

    private void setTool(int t) { view.setTool(t); refreshAll(); }

    private void setSide(int s) {
        view.setSideMode(s);
        Settings.setSideMode(s);
        refreshAll();
    }

    private void chooseSnap() {
        String[] items = new String[SNAPS.length];
        for (int i = 0; i < SNAPS.length; i++) items[i] = snapName(SNAPS[i]) + (SNAPS[i] == 4 ? "  (passo)" : SNAPS[i] == 1 ? "  (batida)" : "");
        U.choose(ctx, "Grade de encaixe (snap)", items, new U.Fn<Integer>() {
            @Override public void call(Integer w) { view.setSnap(SNAPS[w]); Settings.setSnap(SNAPS[w]); refreshAll(); }
        });
    }

    private void chooseNoteType() {
        pickType("Tipo das novas notas", new U.Fn<String>() {
            @Override public void call(String t) { view.setNoteType(t); refreshAll(); }
        });
    }

    private void setTypeOfSelection() {
        if (view.selectionSize() == 0) return;
        pickType("Tipo das notas selecionadas", new U.Fn<String>() {
            @Override public void call(String t) { setSel(ed.setType(view.getSelection(), t)); edited("type"); }
        });
    }

    private void pickType(String title, final U.Fn<String> cb) {
        final List<String> types = new ArrayList<String>();
        for (String t : NOTE_TYPES) types.add(t);
        for (Note n : chart.notes) if (!types.contains(n.type)) types.add(n.type);
        final String[] items = new String[types.size() + 1];
        for (int i = 0; i < types.size(); i++) items[i] = types.get(i).isEmpty() ? "Normal (padrão)" : types.get(i);
        items[types.size()] = "Personalizado…";
        U.choose(ctx, title, items, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                if (w < types.size()) cb.call(types.get(w));
                else U.prompt(ctx, "Nome do tipo de nota", "", "Ex.: Hurt Note", false, new U.Fn<String>() {
                    @Override public void call(String s) { cb.call(s.trim()); }
                });
            }
        });
    }

    private void chooseSpeed() {
        final float[] speeds = {0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f};
        String[] items = new String[speeds.length];
        int cur = -1;
        float now = player != null ? player.speed() : 1f;
        for (int i = 0; i < speeds.length; i++) {
            items[i] = fmtSpeed(speeds[i]) + (speeds[i] == 1f ? "  (normal)" : "");
            if (speeds[i] == now) cur = i;
        }
        U.choose(ctx, "Velocidade de reprodução", items, null, cur, new U.Fn<Integer>() {
            @Override public void call(Integer w) { if (player != null) player.setSpeed(speeds[w]); refreshAll(); }
        });
    }

    private void jumpSection(int d) {
        pause();
        double[] st = chart.sectionStarts();
        int si = chart.sectionIndexAt(view.getTime());
        double t = view.getTime();
        if (d < 0 && t - st[si] > 1) si = si; // first go to the start of the current section
        else si = Math.max(0, Math.min(chart.sections.size() - 1, si + d));
        view.setTime(st[si]);
        updateLabels();
    }

    private void nudge(int beats) {
        pause();
        double mpb = chart.msPerBeat();
        double t = Math.rint(view.getTime() / mpb) * mpb + beats * mpb;
        view.setTime(t);
        updateLabels();
    }

    private void zoom(float f) {
        view.setStepPx(view.getStepPx() * f);
        Settings.setStepDp(view.getStepPx() / U.dpf(1));
    }

    private void setSel(List<Note> notes) { view.setSelection(notes); }

    private void deleteSel() {
        List<Note> s = view.getSelection();
        if (s.isEmpty()) return;
        ed.removeNotes(s);
        view.clearSelection();
        U.toast(ctx, s.size() + " nota(s) excluída(s)");
        edited("delete");
    }

    private void duplicateSel() {
        List<Note> s = view.getSelection();
        if (s.isEmpty()) return;
        double t0 = s.get(0).time, t1 = t0;
        for (Note n : s) t1 = Math.max(t1, n.time);
        double span = t1 - t0 + view.snapMs();
        span = Math.ceil(span / view.snapMs()) * view.snapMs();
        setSel(ed.duplicateNotes(s, span));
        edited("duplicate");
    }

    private void copySel(boolean cut) {
        List<Note> s = view.getSelection();
        if (s.isEmpty()) return;
        ChartEditor.copyToClipboard(s);
        if (cut) { ed.removeNotes(s); view.clearSelection(); edited("cut"); }
        U.toast(ctx, s.size() + " nota(s) " + (cut ? "recortada(s)" : "copiada(s)") + ". Toque em Colar para inserir na linha de reprodução.");
        onSelectionChanged();
    }

    private void paste() {
        if (ChartEditor.clipboardEmpty()) return;
        double t = ChartEditor.snap(view.getTime(), chart.bpm, view.getSnap());
        List<Note> r = ed.pasteClipboard(Math.max(0, t));
        setSel(r);
        edited("paste");
        if (r.size() < ChartEditor.clipboardSize()) U.toast(ctx, (ChartEditor.clipboardSize() - r.size()) + " nota(s) não coladas (posição ocupada)");
    }

    private void holdDelta(int dir) {
        List<Note> s = view.getSelection();
        if (s.isEmpty()) return;
        setSel(ed.addLength(s, dir * view.snapMs()));
        edited("hold");
    }

    private void selectSection() {
        double[] st = chart.sectionStarts();
        int si = chart.sectionIndexAt(view.getTime());
        view.selectRange(st[si], st[si + 1], true);
        if (view.getTool() != EditorView.TOOL_SELECT) setTool(EditorView.TOOL_SELECT);
        U.toast(ctx, view.selectionSize() + " nota(s) da seção " + (si + 1) + " selecionada(s)");
    }

    private void goToTimePrompt() {
        U.prompt(ctx, "Ir para (segundos)", String.format(Locale.US, "%.2f", view.getTime() / 1000), "Ex.: 42.5", true, new U.Fn<String>() {
            @Override public void call(String s) {
                double v = U.parseNum(s, -1);
                if (v < 0) return;
                pause();
                view.setTime(v * 1000);
                updateLabels();
            }
        });
    }

    // ------------------------------------------------------------------ dialogs

    private void sectionDialog() {
        pause();
        final int si = chart.sectionIndexAt(view.getTime());
        final Section s = chart.sections.get(si);
        LinearLayout box = U.vbox(ctx);
        box.setPadding(U.dp(20), U.dp(4), U.dp(20), 0);
        final EditText beats = U.input(ctx, Json.formatNumber(s.beats), "4", true, false);
        box.addView(U.field(ctx, "Comprimento (batidas)", beats));
        final CheckBox must = new CheckBox(ctx);
        must.setText("Foco no jogador (desmarcado = oponente)");
        must.setTextColor(Theme.text);
        must.setChecked(s.mustHit);
        final CheckBox gf = new CheckBox(ctx);
        gf.setText("Seção da GF (Psych)");
        gf.setTextColor(Theme.text);
        gf.setChecked(s.gf);
        final CheckBox alt = new CheckBox(ctx);
        alt.setText("Animação alternativa (Psych)");
        alt.setTextColor(Theme.text);
        alt.setChecked(s.altAnim);
        box.addView(must); box.addView(gf); box.addView(alt);
        TextView info = U.text(ctx, "Mudar o comprimento só move as divisões das seções; as notas continuam no mesmo tempo da música. As ações abaixo deslocam as seções seguintes.", 12.5f, Theme.textDim, false);
        info.setPadding(0, U.dp(6), 0, U.dp(6));
        box.addView(info);
        final android.app.Dialog[] dlg = new android.app.Dialog[1];
        FlowLayout acts = new FlowLayout(ctx);
        String[] names = {"Nova seção depois", "Duplicar seção", "Excluir seção", "Selecionar notas", "Nova seção no fim"};
        for (int i = 0; i < names.length; i++) {
            final int k = i;
            TextView b = U.button(ctx, names[i], i == 2 ? U.DANGER : U.NORMAL);
            b.setTextSize(13);
            b.setOnClickListener(U.click(new Runnable() {
                @Override public void run() {
                    if (dlg[0] != null) dlg[0].dismiss();
                    sectionAction(k, si);
                }
            }));
            acts.addView(b);
        }
        box.addView(acts);
        ScrollView sv = new ScrollView(ctx);
        sv.addView(box);
        dlg[0] = U.dialog(ctx).setTitle("Seção " + (si + 1) + " de " + chart.sections.size()).setView(sv)
                .setPositiveButton("Aplicar", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        U.safe(ctx, new Runnable() {
                            @Override public void run() {
                                double b = U.parseNum(beats.getText().toString(), s.beats);
                                if (!(b > 0) || b > 64) { U.toast(ctx, "Comprimento inválido (1 a 64 batidas)"); b = s.beats; }
                                Section n = new Section(b, must.isChecked(), gf.isChecked(), alt.isChecked());
                                if (n.beats != s.beats || n.mustHit != s.mustHit || n.gf != s.gf || n.altAnim != s.altAnim) {
                                    ed.setSection(si, n);
                                    chart.ensureSections();
                                    edited("section");
                                }
                                updateLabels();
                            }
                        });
                    }
                })
                .setNegativeButton("Fechar", null).show();
    }

    private void sectionAction(int k, final int si) {
        double[] st = chart.sectionStarts();
        switch (k) {
            case 0: ed.insertSectionAfter(si); view.setTime(chart.sectionStarts()[si + 1]); edited("section"); break;
            case 1: ed.duplicateSection(si); view.setTime(chart.sectionStarts()[si + 1]); edited("section"); break;
            case 2:
                if (chart.sections.size() <= 1) { U.toast(ctx, "O chart precisa de pelo menos uma seção"); return; }
                int count = ed.notesInRange(st[si], st[si + 1]).size();
                U.confirm(ctx, "Excluir seção " + (si + 1) + "?", "As " + count + " nota(s) desta seção serão removidas e as seções seguintes (com suas notas) voltarão uma seção. Você pode desfazer.", "Excluir", new Runnable() {
                    @Override public void run() { ed.deleteSection(si); edited("section"); updateLabels(); }
                });
                return;
            case 3: view.selectRange(st[si], st[si + 1], false); setTool(EditorView.TOOL_SELECT); break;
            case 4: ed.appendSection(); edited("section"); break;
            default: break;
        }
        updateLabels();
    }

    private void bpmDialog() {
        pause();
        U.prompt(ctx, "BPM do chart", Json.formatNumber(chart.bpm), "Ex.: 150", true, new U.Fn<String>() {
            @Override public void call(String s) {
                final double v = U.parseNum(s, -1);
                if (!(v > 0) || v > 1000) { U.toast(ctx, "BPM inválido"); return; }
                if (v == chart.bpm) return;
                if (chart.notes.isEmpty()) { ed.setBpm(v, false); edited("bpm"); act.rebuildTop(); return; }
                U.dialog(ctx).setTitle("Como ajustar as notas?")
                        .setMessage("Manter na batida: as notas acompanham a grade (os tempos em ms mudam).\n\nManter o tempo: as notas ficam no mesmo ponto da música (use se já estão sincronizadas com o áudio).")
                        .setPositiveButton("Manter na batida", new android.content.DialogInterface.OnClickListener() {
                            @Override public void onClick(android.content.DialogInterface d, int w) { ed.setBpm(v, true); edited("bpm"); act.rebuildTop(); }
                        })
                        .setNegativeButton("Manter o tempo", new android.content.DialogInterface.OnClickListener() {
                            @Override public void onClick(android.content.DialogInterface d, int w) { ed.setBpm(v, false); edited("bpm"); act.rebuildTop(); }
                        })
                        .setNeutralButton("Cancelar", null).show();
            }
        });
    }

    /** Offset with live preview: ± buttons apply at once (the music and the waveform move), can play inside. */
    private void offsetDialog() {
        final double original = chart.audioOffsetMs;
        LinearLayout box = U.vbox(ctx);
        box.setPadding(U.dp(Theme.SP_XL), 0, U.dp(Theme.SP_XL), 0);
        final TextView value = U.text(ctx, "", Theme.TS_HEADLINE, Theme.text, true);
        value.setGravity(android.view.Gravity.CENTER);
        value.setPadding(0, U.dp(Theme.SP_S), 0, U.dp(Theme.SP_S));
        box.addView(value, U.lp(U.MATCH, U.WRAP));
        final Runnable show = new Runnable() {
            @Override public void run() { value.setText((chart.audioOffsetMs > 0 ? "+" : "") + Json.formatNumber(chart.audioOffsetMs) + " ms"); }
        };
        show.run();
        LinearLayout row = U.hbox(ctx);
        row.setGravity(android.view.Gravity.CENTER);
        final double[] deltas = {-10, -1, 1, 10};
        for (final double d : deltas) {
            TextView b = U.button(ctx, (d > 0 ? "+" : "−") + Json.formatNumber(Math.abs(d)), U.NORMAL);
            b.setMinWidth(U.dp(58));
            b.setOnClickListener(U.click(new Runnable() { @Override public void run() { applyOffset(chart.audioOffsetMs + d); show.run(); } }));
            row.addView(b, U.lpm(U.WRAP, U.WRAP, U.dp(3), 0, U.dp(3), 0));
        }
        box.addView(row);
        LinearLayout row2 = U.hbox(ctx);
        row2.setGravity(android.view.Gravity.CENTER);
        final TextView play = U.button(ctx, player != null && player.isPlaying() ? "Pausar" : "Ouvir", U.OUTLINE);
        play.setOnClickListener(U.click(new Runnable() {
            @Override public void run() { togglePlay(); play.setText(player != null && player.isPlaying() ? "Pausar" : "Ouvir"); }
        }));
        TextView type = U.button(ctx, "Digitar…", U.GHOST);
        type.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                U.prompt(ctx, "Offset da música (ms)", Json.formatNumber(chart.audioOffsetMs), "Positivo = a música começa depois", true, new U.Fn<String>() {
                    @Override public void call(String s) {
                        double v = U.parseNum(s, Double.NaN);
                        if (Double.isNaN(v) || Math.abs(v) > 60000) { U.toast(ctx, "Valor inválido"); return; }
                        applyOffset(v);
                        show.run();
                    }
                });
            }
        }));
        row2.addView(play, U.lpm(U.WRAP, U.WRAP, U.dp(3), U.dp(Theme.SP_S), U.dp(3), 0));
        row2.addView(type, U.lpm(U.WRAP, U.WRAP, U.dp(3), U.dp(Theme.SP_S), U.dp(3), 0));
        box.addView(row2);
        box.addView(U.note(ctx, "Positivo = a música começa depois do chart. Ajuste até as notas (e o som das notas) baterem com a música; a forma de onda acompanha. Este valor vai para o chart exportado. A latência do seu fone/aparelho é outra coisa: ela fica em Configurações → Calibrar áudio."));
        U.dialog(ctx).setTitle("Offset da música").setView(box)
                .setPositiveButton("Pronto", null)
                .setNegativeButton("Desfazer", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { applyOffset(original); }
                }).show();
    }

    private void applyOffset(double v) {
        v = Math.rint(v * 1000) / 1000;
        if (v == chart.audioOffsetMs) return;
        chart.audioOffsetMs = v;
        if (player != null) player.setOffset(v);
        session.markDirty();
        loadAudioWaveOffset();
        updateLabels();
    }

    private void loadAudioWaveOffset() {
        // the waveform data stays the same; only its alignment with the chart changes
        if (lastPeaks != null) view.setWaveform(lastPeaks, chart.audioOffsetMs);
    }

    private void openSettings() {
        pause();
        ChartSettingsScreen s = new ChartSettingsScreen(act, session, chart, false, ed);
        act.push(s);
    }

    private void openTest() {
        tourAction("test");
        pause();
        session.saveNow();
        act.push(new TestScreen(act, session, chart, view.getTime()));
    }

    private void menu() {
        pause();
        String[] items = {
                "Configurações do chart",
                "Verificar problemas no chart",
                "Exportar…",
                "Seção atual…",
                "Selecionar todas as notas",
                (Settings.waveform() ? "Ocultar" : "Mostrar") + " forma de onda",
                "Calibrar áudio (latência)",
                "Tutorial interativo do editor",
                "Ajuda: gestos e ferramentas",
                "Salvar agora"};
        int[] icons = {Icons.SETTINGS, Icons.WARN, Icons.EXPORT, Icons.SECTION, Icons.SELECT_ALL, Icons.WAVE,
                Icons.CALIBRATE, Icons.SPARK, Icons.HELP, Icons.SAVE};
        U.choose(ctx, chart.songName + " [" + chart.difficultyName + "]", items, icons, -1, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                switch (w) {
                    case 0: openSettings(); break;
                    case 1: checkChart(); break;
                    case 2: session.saveNow(); act.push(new ExportScreen(act, session, chart)); break;
                    case 3: sectionDialog(); break;
                    case 4: view.setSelection(new ArrayList<Note>(chart.notes)); setTool(EditorView.TOOL_SELECT); break;
                    case 5: Settings.setWaveform(!Settings.waveform()); loadAudio(); break;
                    case 6: act.push(new CalibrationScreen(act)); break;
                    case 7: startTour(); break;
                    case 8: help(); break;
                    case 9:
                        session.markDirty();
                        if (session.saveNow()) U.toast(ctx, "Salvo"); else U.info(ctx, "Erro ao salvar", session.lastError);
                        break;
                    default: break;
                }
            }
        });
    }

    private void toggleMetronome() {
        Settings.setMetronome(!Settings.metronome());
        if (player != null) player.setMetronome(Settings.metronome());
        U.toast(ctx, Settings.metronome() ? "Metrônomo ligado (clique mais forte no início de cada seção)" : "Metrônomo desligado");
        refreshAll();
    }

    private void toggleHitSounds() {
        Settings.setHitSounds(!Settings.hitSounds());
        if (player != null) player.setHitSounds(Settings.hitSounds());
        U.toast(ctx, Settings.hitSounds() ? "Som das notas ligado" : "Som das notas desligado");
        refreshAll();
    }

    private void copySectionToNext() {
        pause();
        final int si = chart.sectionIndexAt(view.getTime());
        int count = ed.notesInRange(chart.sectionStarts()[si], chart.sectionStarts()[si + 1]).size();
        if (count == 0) { U.toast(ctx, "A seção " + (si + 1) + " não tem notas para duplicar"); return; }
        List<Note> r = ed.copySectionToNext(si, false);
        double[] st = chart.sectionStarts();
        view.setTime(st[Math.min(si + 1, chart.sections.size() - 1)]);
        setSel(r);
        edited("section-copy");
        updateLabels();
        U.toast(ctx, r.size() + " nota(s) copiada(s) para a seção " + (si + 2) + (r.size() < count ? " (" + (count - r.size()) + " já existiam lá)" : ""));
    }

    // ------------------------------------------------------------------ interactive tutorial

    /** Asks for the tour to start once the screen is laid out (it points at real views). */
    public void requestTour() { tourRequested = true; }

    private void startTour() {
        if (tour != null && tour.isActive()) return;
        pause();
        if (view.getTool() != EditorView.TOOL_NOTES) setTool(EditorView.TOOL_NOTES);
        view.clearSelection();
        if (tab != TAB_TOOLS) showTab(TAB_TOOLS);
        // aim at an empty part of the grid, a little below the play line
        int gw = view.getWidth(), gh = view.getHeight();
        android.graphics.Rect grid = new android.graphics.Rect(U.dp(50), (int) (gh * 0.3f), gw, (int) (gh * 0.85f));
        com.chartmaker.mobile.ui.Tour.Step[] steps = {
                new com.chartmaker.mobile.ui.Tour.Step("Esta é a grade do chart",
                        "O tempo corre para baixo. A linha rosa no alto é onde a música está tocando. As 4 colunas da esquerda são do oponente e as 4 da direita, do jogador.",
                        view, null, false),
                new com.chartmaker.mobile.ui.Tour.Step("Coloque uma nota", "Toque numa célula vazia da grade.", view, grid, true),
                new com.chartmaker.mobile.ui.Tour.Step("Apague a nota", "Toque na nota que você acabou de colocar.", view, grid, true),
                new com.chartmaker.mobile.ui.Tour.Step("Faça uma nota longa (hold)", "Encoste numa célula vazia e arraste o dedo para baixo antes de soltar.", view, grid, true),
                new com.chartmaker.mobile.ui.Tour.Step("Ouça a música", "Toque em ▶ para tocar a partir da linha rosa. Toque de novo para pausar.", playBtn, null, true),
                new com.chartmaker.mobile.ui.Tour.Step("As abas de ferramentas",
                        "Ferramentas: notas, seleção, snap e lados. Seleção: copiar, colar na linha, duplicar a seção na próxima. Tempo: BPM, offset, velocidade, metrônomo. Segure qualquer botão para ver o nome dele.",
                        tabStrip, null, false),
                new com.chartmaker.mobile.ui.Tour.Step("Teste o seu chart", "Toque em Testar para jogar a partir da linha rosa (ou use o autoplay).", testBtn, null, true),
        };
        int from = Math.max(0, Settings.editorTourStep());
        tour = com.chartmaker.mobile.ui.Tour.start(act, steps, from, new com.chartmaker.mobile.ui.Tour.Callbacks() {
            @Override public void onStepShown(int i) { Settings.setEditorTourStep(i); }
            @Override public void onFinished(boolean skipped) {
                Settings.setEditorTourStep(-1);
                tour = null;
                if (skipped) U.toast(ctx, "Você pode refazer o tutorial pelo menu ⋮ do editor ou em Configurações");
            }
        });
    }

    /** Advances the tour when the user does what the current step asks. */
    private void tourAction(String what) {
        if (tour == null || !tour.isActive()) return;
        int i = tour.index();
        boolean ok = (i == 1 && what.equals("add")) || (i == 2 && what.equals("remove")) || (i == 3 && what.equals("add-hold"))
                || (i == 4 && what.equals("play")) || (i == 6 && what.equals("test"));
        if (ok) tour.next();
    }

    private void help() {
        U.info(ctx, "Gestos e ferramentas",
                "✎ Notas: toque numa célula vazia para colocar uma nota. Toque numa nota para apagá-la. Arraste para baixo a partir de uma célula vazia para criar uma nota sustentada (hold); arraste a partir de uma nota para mudar o comprimento do hold.\n\n"
                        + "▢ Selecionar: toque nas notas para (des)selecioná-las; arraste num espaço vazio para selecionar em caixa; arraste uma nota selecionada para mover a seleção (para cima/baixo = tempo, para os lados = coluna); arraste a bolinha no fim de um hold para mudar o comprimento.\n\n"
                        + "✋ Rolar: arraste para navegar na música.\n\n"
                        + "Em qualquer ferramenta: arraste a régua da esquerda ou use dois dedos para rolar; faça pinça para dar zoom (passos visíveis). Ao arrastar perto das bordas, a grade rola sozinha.\n\n"
                        + "A linha colorida no topo é a posição de reprodução: Colar insere as notas ali, Testar começa ali.\n\n"
                        + "Snap define a grade de encaixe (1/16 = um passo). Seções com fundo destacado mostram o lado em foco (jogador/oponente).");
    }

    /** Lists the automatic fixes available, explains each one and applies the chosen one (one undo step each). */
    private void autoFix(final int dups, final int overlaps, final int tiny) {
        final List<String> codes = new ArrayList<String>();
        List<String> labels = new ArrayList<String>();
        if (dups > 0) { codes.add("dup"); labels.add("Remover notas duplicadas (" + dups + ")"); }
        if (overlaps > 0) { codes.add("overlap"); labels.add("Encurtar holds que passam por cima de outra nota (" + overlaps + ")"); }
        if (tiny > 0) { codes.add("tinyhold"); labels.add("Transformar holds muito curtos em notas normais (" + tiny + ")"); }
        U.choose(ctx, "Correções automáticas", labels.toArray(new String[0]), new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                String code = codes.get(w);
                String title, msg;
                if (code.equals("dup")) {
                    title = "Remover duplicadas?";
                    msg = "Quando duas notas estão na mesma coluna e no mesmo tempo, fica só uma. Você pode desfazer.";
                } else if (code.equals("overlap")) {
                    title = "Encurtar holds?";
                    msg = "Cada hold que passa por cima da próxima nota da mesma coluna termina um pouco antes dela (1/32 de batida). Se sobrar menos de 30 ms, vira nota normal. As outras notas não mudam. Você pode desfazer.";
                } else {
                    title = "Corrigir holds curtos?";
                    msg = "Holds com menos de 30 ms quase não aparecem no jogo; eles viram notas normais. Você pode desfazer.";
                }
                final String fc = code;
                U.confirm(ctx, title, msg, "Corrigir", new Runnable() {
                    @Override public void run() {
                        int r;
                        if (fc.equals("dup")) r = ed.removeDuplicates();
                        else if (fc.equals("overlap")) r = ed.fixNotesInsideHolds(30);
                        else r = ed.fixTinyHolds(30);
                        view.pruneSelection();
                        U.toast(ctx, r + " nota(s) corrigida(s)");
                        edited("fix");
                    }
                });
            }
        });
    }

    private void checkChart() {
        final List<Issue> issues = ChartValidator.validate(chart);
        int dups = 0;
        for (Issue i : issues) if ("dup".equals(i.code)) dups++;
        if (issues.isEmpty()) { U.info(ctx, "Verificação", "Nenhum problema encontrado. ✓"); return; }
        String[] items = new String[issues.size()];
        for (int i = 0; i < items.length; i++) {
            Issue is = issues.get(i);
            String p = is.severity == Issue.Severity.ERROR ? "✗ " : (is.severity == Issue.Severity.WARNING ? "! " : "· ");
            items[i] = p + is.message;
        }
        com.chartmaker.mobile.ui.Sheet b = U.dialog(ctx)
                .setTitle(ChartValidator.count(issues, Issue.Severity.ERROR) + " erro(s), " + ChartValidator.count(issues, Issue.Severity.WARNING) + " aviso(s) — toque para ir até o ponto")
                .setItems(items, new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        Issue is = issues.get(w);
                        if (is.timeMs >= 0) {
                            view.setTime(Math.max(0, is.timeMs - chart.msPerBeat()));
                            List<Note> at = new ArrayList<Note>();
                            for (Note n : chart.notes) if (Math.abs(n.time - is.timeMs) < 1) at.add(n);
                            view.setSelection(at);
                            updateLabels();
                        }
                    }
                })
                .setNegativeButton("Fechar", null);
        int overlaps = 0, tiny = 0;
        for (Issue i : issues) { if ("overlap".equals(i.code)) overlaps++; if ("tinyhold".equals(i.code)) tiny++; }
        final List<String> fixes = new ArrayList<String>();
        if (dups > 0) fixes.add("dup");
        if (overlaps > 0) fixes.add("overlap");
        if (tiny > 0) fixes.add("tinyhold");
        if (!fixes.isEmpty()) {
            final int fd = dups, fo = overlaps, ft = tiny;
            b.setPositiveButton("Corrigir…", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int w) { autoFix(fd, fo, ft); }
            });
        }
        b.show();
    }
}
