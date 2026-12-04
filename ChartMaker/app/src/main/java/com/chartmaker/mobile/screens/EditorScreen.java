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
import com.chartmaker.mobile.audio.HitSound;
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
    private HitSound hit;

    private IconButton undoBtn, redoBtn, playBtn, toolNotes, toolSelect, toolScroll, sideBoth, sidePlayer, sideOpp, snapBtn, typeBtn, speedBtn;
    private final List<IconButton> selButtons = new ArrayList<IconButton>();
    private IconButton pasteBtn;
    private SeekBar seek;
    private TextView timeLabel;
    private boolean seekFromCode;
    private double lastHitTime = -1;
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

    @Override
    public View build() {
        boolean land = isLandscape();
        selButtons.clear();
        if (view.getParent() != null) ((ViewGroup) view.getParent()).removeView(view);

        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        undoBtn = action(Icons.UNDO, "Desfazer", new Runnable() { @Override public void run() { undo(); } });
        redoBtn = action(Icons.REDO, "Refazer", new Runnable() { @Override public void run() { redo(); } });
        playBtn = action(Icons.PLAY, "Tocar / pausar", new Runnable() { @Override public void run() { togglePlay(); } });
        IconButton test = action(Icons.TEST, "Testar chart a partir daqui", new Runnable() { @Override public void run() { openTest(); } });
        IconButton menu = action(Icons.MENU, "Mais opções", new Runnable() { @Override public void run() { menu(); } });
        LinearLayout bar = topBar(chart.songName, chart.difficultyName + " · " + Json.formatNumber(chart.bpm) + " BPM", true, undoBtn, redoBtn, playBtn, test, menu);
        bar.getChildAt(1).setOnClickListener(U.click(new Runnable() { @Override public void run() { openSettings(); } }));
        root.addView(bar);

        // seek row
        LinearLayout seekRow = U.hbox(ctx);
        seekRow.setBackgroundColor(Theme.surface);
        seekRow.setPadding(U.dp(8), 0, U.dp(10), U.dp(2));
        seek = new SeekBar(ctx);
        seek.setMax(10000);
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
        timeLabel = U.text(ctx, "", 12, Theme.textDim, false);
        timeLabel.setOnClickListener(U.click(new Runnable() { @Override public void run() { goToTimePrompt(); } }));
        seekRow.addView(seek, U.weight(1));
        seekRow.addView(timeLabel);

        View[] tools = toolGroup();
        View[] time = timeGroup();
        View[] sel = selectionGroup();

        if (!land) {
            root.addView(seekRow);
            root.addView(view, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
            root.addView(scrollRow(tools));
            root.addView(scrollRow(sel));
            root.addView(scrollRow(time));
        } else {
            LinearLayout body = U.hbox(ctx);
            body.setGravity(0);
            LinearLayout left = U.vbox(ctx);
            left.addView(seekRow);
            left.addView(view, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
            body.addView(left, new LinearLayout.LayoutParams(0, U.MATCH, 1));
            ScrollView side = new ScrollView(ctx);
            side.setBackgroundColor(Theme.surface);
            LinearLayout panel = U.vbox(ctx);
            panel.setPadding(U.dp(4), U.dp(4), U.dp(4), U.dp(12));
            panel.addView(groupLabel("Ferramentas"));
            panel.addView(flow(tools));
            panel.addView(groupLabel("Seleção"));
            panel.addView(flow(sel));
            panel.addView(groupLabel("Tempo"));
            panel.addView(flow(time));
            side.addView(panel);
            int w = Math.min(U.dp(300), ctx.getResources().getDisplayMetrics().widthPixels / 3 + U.dp(20));
            body.addView(side, new LinearLayout.LayoutParams(w, U.MATCH));
            root.addView(body, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        }
        refreshAll();
        return root;
    }

    private TextView groupLabel(String s) {
        TextView t = U.text(ctx, s.toUpperCase(Locale.ROOT), 11, Theme.accent, true);
        t.setPadding(U.dp(8), U.dp(8), 0, U.dp(2));
        return t;
    }

    private View scrollRow(View[] items) {
        HorizontalScrollView hs = new HorizontalScrollView(ctx);
        hs.setHorizontalScrollBarEnabled(false);
        hs.setBackgroundColor(Theme.surface);
        LinearLayout row = U.hbox(ctx);
        row.setPadding(U.dp(4), 0, U.dp(4), 0);
        for (View v : items) row.addView(v);
        hs.addView(row);
        return hs;
    }

    private View flow(View[] items) {
        FlowLayout f = new FlowLayout(ctx);
        for (View v : items) f.addView(v);
        return f;
    }

    private View sep() {
        View v = new View(ctx);
        v.setBackgroundColor(Theme.line);
        v.setLayoutParams(new ViewGroup.LayoutParams(U.dp(1), U.dp(36)));
        return v;
    }

    private IconButton btn(int icon, String label, Runnable r) {
        IconButton b = new IconButton(ctx, icon, label);
        b.setOnClickListener(U.click(r));
        return b;
    }

    private View[] toolGroup() {
        toolNotes = btn(Icons.PENCIL, "Notas", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_NOTES); } });
        toolSelect = btn(Icons.SELECT, "Selecionar", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_SELECT); } });
        toolScroll = btn(Icons.HAND, "Rolar", new Runnable() { @Override public void run() { setTool(EditorView.TOOL_SCROLL); } });
        sideBoth = btn(Icons.GRID, "Ambos", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_BOTH); } });
        sideOpp = btn(Icons.SECTION, "Oponente", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_OPPONENT); } });
        sidePlayer = btn(Icons.SECTION, "Jogador", new Runnable() { @Override public void run() { setSide(EditorView.SIDE_PLAYER); } });
        snapBtn = btn(Icons.GRID, "", new Runnable() { @Override public void run() { chooseSnap(); } });
        typeBtn = btn(Icons.TAG, "", new Runnable() { @Override public void run() { chooseNoteType(); } });
        return new View[]{toolNotes, toolSelect, toolScroll, sep(), sideBoth, sideOpp, sidePlayer, sep(), snapBtn, typeBtn};
    }

    private View[] timeGroup() {
        speedBtn = btn(Icons.SPEED, "", new Runnable() { @Override public void run() { chooseSpeed(); } });
        return new View[]{
                btn(Icons.PREV, "Seção ant.", new Runnable() { @Override public void run() { jumpSection(-1); } }),
                btn(Icons.NEXT, "Próx. seção", new Runnable() { @Override public void run() { jumpSection(1); } }),
                btn(Icons.MINUS, "−1 batida", new Runnable() { @Override public void run() { nudge(-1); } }),
                btn(Icons.PLUS, "+1 batida", new Runnable() { @Override public void run() { nudge(1); } }),
                sep(),
                btn(Icons.ZOOM_OUT, "Mais passos", new Runnable() { @Override public void run() { zoom(1 / 1.25f); } }),
                btn(Icons.ZOOM_IN, "Menos passos", new Runnable() { @Override public void run() { zoom(1.25f); } }),
                sep(),
                btn(Icons.SECTION, "Seção…", new Runnable() { @Override public void run() { sectionDialog(); } }),
                btn(Icons.MUSIC, "BPM", new Runnable() { @Override public void run() { bpmDialog(); } }),
                speedBtn,
                btn(Icons.CLOCK, "Offset", new Runnable() { @Override public void run() { offsetDialog(); } }),
        };
    }

    private View[] selectionGroup() {
        IconButton del = btn(Icons.TRASH, "Excluir", new Runnable() { @Override public void run() { deleteSel(); } });
        del.setTint(Theme.danger);
        IconButton dup = btn(Icons.DUPLICATE, "Duplicar", new Runnable() { @Override public void run() { duplicateSel(); } });
        IconButton copy = btn(Icons.COPY, "Copiar", new Runnable() { @Override public void run() { copySel(false); } });
        IconButton cut = btn(Icons.CUT, "Recortar", new Runnable() { @Override public void run() { copySel(true); } });
        pasteBtn = btn(Icons.PASTE, "Colar", new Runnable() { @Override public void run() { paste(); } });
        IconButton hm = btn(Icons.HOLD_MINUS, "Hold −", new Runnable() { @Override public void run() { holdDelta(-1); } });
        IconButton hp = btn(Icons.HOLD_PLUS, "Hold +", new Runnable() { @Override public void run() { holdDelta(1); } });
        IconButton mir = btn(Icons.MIRROR, "Espelhar", new Runnable() { @Override public void run() { setSel(ed.mirrorDirections(view.getSelection())); edited("mirror"); } });
        IconButton swap = btn(Icons.SWAP, "Trocar lado", new Runnable() { @Override public void run() { setSel(ed.swapSides(view.getSelection())); edited("swap"); } });
        IconButton type = btn(Icons.TAG, "Tipo…", new Runnable() { @Override public void run() { setTypeOfSelection(); } });
        IconButton none = btn(Icons.DESELECT, "Limpar sel.", new Runnable() { @Override public void run() { view.clearSelection(); } });
        selButtons.add(del); selButtons.add(dup); selButtons.add(copy); selButtons.add(cut); selButtons.add(hm);
        selButtons.add(hp); selButtons.add(mir); selButtons.add(swap); selButtons.add(type); selButtons.add(none);
        IconButton secAll = btn(Icons.SELECT_ALL, "Sel. seção", new Runnable() { @Override public void run() { selectSection(); } });
        return new View[]{del, dup, copy, cut, pasteBtn, hm, hp, mir, swap, type, secAll, none};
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
        String t = view.getNoteType();
        typeBtn.setLabel(t.isEmpty() ? "Tipo: normal" : "Tipo: " + (t.length() > 10 ? t.substring(0, 10) + "…" : t));
        speedBtn.setLabel("Vel. " + (player != null ? fmtSpeed(player.speed()) : "1x"));
        refreshUndo();
        onSelectionChanged();
        updateLabels();
    }

    private void refreshUndo() {
        if (undoBtn == null) return;
        undoBtn.setEnabled(ed.canUndo());
        redoBtn.setEnabled(ed.canRedo());
        playBtn.setIcon(player != null && player.isPlaying() ? Icons.PAUSE : Icons.PLAY);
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
        if (hit == null && Settings.hitSounds()) hit = new HitSound();
        loadAudio();
        view.setStepPx(view.getStepPx());
        refreshAll();
    }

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
        if (hit != null) hit.release();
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
        if (what.equals("add") && Settings.haptics()) view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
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
            // hit sounds + receptor flashes for notes crossed since the last frame
            if (lastHitTime >= 0 && t > lastHitTime) {
                boolean any = false;
                for (Note n : chart.notes) {
                    if (n.time > t) break;
                    if (n.time > lastHitTime) { view.flash(n.data); any = true; }
                }
                if (any && hit != null && Settings.hitSounds()) hit.play();
            }
            lastHitTime = t;
            view.setTime(t);
            onTimeChanged(false);
            view.postOnAnimation(this);
        }
    };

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
        player.play(t);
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
        final float[] speeds = {0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f};
        String[] items = new String[speeds.length];
        for (int i = 0; i < speeds.length; i++) items[i] = fmtSpeed(speeds[i]);
        U.choose(ctx, "Velocidade de reprodução", items, new U.Fn<Integer>() {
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
        final android.app.AlertDialog[] dlg = new android.app.AlertDialog[1];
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

    private void offsetDialog() {
        pause();
        U.prompt(ctx, "Offset da música (ms)", Json.formatNumber(chart.audioOffsetMs), "Positivo = a música começa depois", true, new U.Fn<String>() {
            @Override public void call(String s) {
                double v = U.parseNum(s, Double.NaN);
                if (Double.isNaN(v) || Math.abs(v) > 60000) { U.toast(ctx, "Valor inválido"); return; }
                chart.audioOffsetMs = v;
                if (player != null) player.setOffset(v);
                session.markDirty();
                loadAudioWaveOffset();
                updateLabels();
            }
        });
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
        pause();
        session.saveNow();
        act.push(new TestScreen(act, session, chart, view.getTime()));
    }

    private void menu() {
        pause();
        String[] items = {
                "Configurações do chart (música, BPM, áudio…)",
                "Verificar problemas no chart",
                "Exportar…",
                "Seção atual…",
                "Selecionar todas as notas",
                (Settings.waveform() ? "Ocultar" : "Mostrar") + " forma de onda",
                (Settings.hitSounds() ? "Desligar" : "Ligar") + " som das notas",
                "Ajuda: gestos e ferramentas",
                "Salvar agora"};
        U.choose(ctx, chart.songName + " [" + chart.difficultyName + "]", items, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                switch (w) {
                    case 0: openSettings(); break;
                    case 1: checkChart(); break;
                    case 2: session.saveNow(); act.push(new ExportScreen(act, session, chart)); break;
                    case 3: sectionDialog(); break;
                    case 4: view.setSelection(new ArrayList<Note>(chart.notes)); setTool(EditorView.TOOL_SELECT); break;
                    case 5: Settings.setWaveform(!Settings.waveform()); loadAudio(); break;
                    case 6:
                        Settings.setHitSounds(!Settings.hitSounds());
                        if (Settings.hitSounds() && hit == null) hit = new HitSound();
                        U.toast(ctx, Settings.hitSounds() ? "Som das notas ligado" : "Som das notas desligado");
                        break;
                    case 7: help(); break;
                    case 8:
                        session.markDirty();
                        if (session.saveNow()) U.toast(ctx, "Salvo"); else U.info(ctx, "Erro ao salvar", session.lastError);
                        break;
                    default: break;
                }
            }
        });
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
        android.app.AlertDialog.Builder b = U.dialog(ctx)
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
        if (dups > 0) {
            b.setPositiveButton("Remover duplicadas", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int w) {
                    int r = ed.removeDuplicates();
                    view.pruneSelection();
                    U.toast(ctx, r + " nota(s) duplicada(s) removida(s)");
                    edited("dedupe");
                }
            });
        }
        b.show();
    }
}
