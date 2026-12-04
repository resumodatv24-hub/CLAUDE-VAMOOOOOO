package com.chartmaker.mobile.screens;

import android.content.Intent;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.edit.ChartEditor;
import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.util.Slug;
import com.chartmaker.mobile.Bg;
import com.chartmaker.mobile.Io;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectSession;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.ui.FlowLayout;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.io.InputStream;

/** Chart metadata form: song, artist, BPM, speed, difficulty, characters, audio files and offset. */
public class ChartSettingsScreen extends Screen {
    private final ProjectSession session;
    private final Chart chart;
    private final boolean isNew;
    private final ChartEditor editor; // may be null
    private Runnable onSaved;

    private EditText song, artist, bpm, speed, diffName, rating, opp, ply, gf, stage, offset;
    // audio choices are applied only on save
    private String instFile, voicesFile;
    private double audioLength;
    private TextView instLabel, voicesLabel;

    public ChartSettingsScreen(MainActivity a, ProjectSession s, Chart c, boolean isNew, ChartEditor editor) {
        super(a);
        session = s; chart = c; this.isNew = isNew; this.editor = editor;
        instFile = c.instFile; voicesFile = c.voicesFile; audioLength = c.audioLengthMs;
    }

    public void setOnSaved(Runnable r) { onSaved = r; }

    @Override
    public View build() {
        // keep values typed so far across rebuilds (rotation)
        String vSong = song != null ? song.getText().toString() : chart.songName;
        String vArtist = artist != null ? artist.getText().toString() : chart.artist;
        String vBpm = bpm != null ? bpm.getText().toString() : Json.formatNumber(chart.bpm);
        String vSpeed = speed != null ? speed.getText().toString() : Json.formatNumber(chart.speed);
        String vDiff = diffName != null ? diffName.getText().toString() : chart.difficultyName;
        String vRating = rating != null ? rating.getText().toString() : String.valueOf(chart.difficultyRating);
        String vOpp = opp != null ? opp.getText().toString() : chart.opponent;
        String vPly = ply != null ? ply.getText().toString() : chart.player;
        String vGf = gf != null ? gf.getText().toString() : chart.gf;
        String vStage = stage != null ? stage.getText().toString() : chart.stage;
        String vOffset = offset != null ? offset.getText().toString() : Json.formatNumber(chart.audioOffsetMs);

        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar(isNew ? "Novo chart" : "Configurações do chart", chart.songName, true,
                action(Icons.CHECK, "Salvar", new Runnable() { @Override public void run() { save(); } })));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout f = U.vbox(ctx);
        f.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_S), U.dp(Theme.SP_L), U.dp(Theme.SP_XXL));
        sv.addView(f);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        f.addView(header("Música"));
        song = U.input(ctx, vSong, "Ex.: Bopeebo", false, false);
        f.addView(U.field(ctx, "Nome da música", song));
        artist = U.input(ctx, vArtist, "Ex.: Kawai Sprite", false, false);
        f.addView(U.field(ctx, "Artista", artist));
        LinearLayout r1 = U.hbox(ctx);
        bpm = U.input(ctx, vBpm, "120", true, false);
        speed = U.input(ctx, vSpeed, "2.0", true, false);
        r1.addView(U.field(ctx, "BPM", bpm), U.weight(1));
        View gap = new View(ctx); r1.addView(gap, U.lp(U.dp(Theme.SP_M), 1));
        r1.addView(U.field(ctx, "Velocidade das notas", speed), U.weight(1));
        f.addView(r1);
        TextView tap = U.button(ctx, "Descobrir BPM tocando no ritmo", U.OUTLINE);
        tap.setOnClickListener(U.click(new Runnable() { @Override public void run() { tapTempo(); } }));
        f.addView(tap, U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(Theme.SP_XS)));

        f.addView(header("Dificuldade"));
        LinearLayout r2 = U.hbox(ctx);
        diffName = U.input(ctx, vDiff, "hard", false, false);
        rating = U.input(ctx, vRating, "1", true, false);
        r2.addView(U.field(ctx, "Nome da dificuldade", diffName), U.weight(2));
        View gap2 = new View(ctx); r2.addView(gap2, U.lp(U.dp(Theme.SP_M), 1));
        r2.addView(U.field(ctx, "Dificuldade (nível)", rating), U.weight(1));
        f.addView(r2);
        FlowLayout chips = new FlowLayout(ctx);
        for (final String d : new String[]{"easy", "normal", "hard", "erect", "nightmare"}) {
            TextView chip = U.chip(ctx, d, d.equalsIgnoreCase(vDiff));
            chip.setOnClickListener(U.click(new Runnable() { @Override public void run() { diffName.setText(d); } }));
            chips.addView(chip);
        }
        f.addView(chips);
        f.addView(note("O nome da dificuldade vira o nome do arquivo exportado (ex.: musica-hard.json no Psych, charts/hard.json na Codename). O nível é a nota de dificuldade usada pelo V-Slice."));

        f.addView(header("Personagens"));
        LinearLayout r3 = U.hbox(ctx);
        opp = U.input(ctx, vOpp, "dad", false, false);
        ply = U.input(ctx, vPly, "bf", false, false);
        r3.addView(U.field(ctx, "Personagem oponente", opp), U.weight(1));
        View gap3 = new View(ctx); r3.addView(gap3, U.lp(U.dp(Theme.SP_M), 1));
        r3.addView(U.field(ctx, "Personagem do jogador", ply), U.weight(1));
        f.addView(r3);
        LinearLayout r4 = U.hbox(ctx);
        gf = U.input(ctx, vGf, "gf", false, false);
        stage = U.input(ctx, vStage, "stage", false, false);
        r4.addView(U.field(ctx, "Girlfriend", gf), U.weight(1));
        View gap4 = new View(ctx); r4.addView(gap4, U.lp(U.dp(Theme.SP_M), 1));
        r4.addView(U.field(ctx, "Cenário (stage)", stage), U.weight(1));
        f.addView(r4);
        for (EditText e : new EditText[]{opp, ply, gf, stage}) e.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);

        f.addView(header("Áudio"));
        instLabel = U.text(ctx, "", Theme.TS_SMALL, Theme.textDim, false);
        voicesLabel = U.text(ctx, "", Theme.TS_SMALL, Theme.textDim, false);
        f.addView(audioRow("Instrumental (Inst) — obrigatório para ouvir a música", instLabel, true));
        f.addView(audioRow("Vocais (Voices) — opcional", voicesLabel, false));
        updateAudioLabels();
        offset = U.input(ctx, vOffset, "0", true, true);
        f.addView(U.field(ctx, "Offset da música (ms)", offset));
        f.addView(note("Offset positivo = a música começa depois do chart (mesma convenção do Psych Engine 1.0 e do V-Slice). Formatos aceitos: OGG, MP3, WAV. As engines normalmente pedem .ogg na exportação."));

        TextView saveBtn = U.button(ctx, isNew ? "Criar chart e abrir editor" : "Salvar", U.PRIMARY);
        saveBtn.setOnClickListener(U.click(new Runnable() { @Override public void run() { save(); } }));
        f.addView(saveBtn, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_XL), 0, 0));
        return root;
    }

    // ------------------------------------------------------------------ tap tempo

    /** "Descobrir BPM": the user taps along (with the music playing, if imported); BPM and, with music, an offset. */
    private void tapTempo() {
        final com.chartmaker.mobile.audio.AudioPlayer pl = new com.chartmaker.mobile.audio.AudioPlayer();
        final File inst = instFile.isEmpty() ? null : new File(act.store.audioDir(session.project.id), instFile);
        final boolean hasMusic = inst != null && inst.isFile();
        final double curOffset = U.parseNum(offset.getText().toString(), 0);
        if (hasMusic) { pl.load(inst, null); pl.setOffset(curOffset); }
        final java.util.ArrayList<Double> taps = new java.util.ArrayList<Double>();
        final boolean[] withMusic = {false};
        final com.chartmaker.core.audio.Calibration.Tempo[] result = {null};

        LinearLayout box = U.vbox(ctx);
        box.setPadding(U.dp(Theme.SP_XL), 0, U.dp(Theme.SP_XL), 0);
        final TextView big = U.text(ctx, "— BPM", Theme.TS_DISPLAY, Theme.text, true);
        big.setGravity(android.view.Gravity.CENTER);
        box.addView(big, U.lp(U.MATCH, U.WRAP));
        final TextView info = U.text(ctx, "Toque no quadrado a cada batida (pelo menos 4 vezes).", Theme.TS_SMALL, Theme.textDim, false);
        info.setGravity(android.view.Gravity.CENTER);
        info.setPadding(0, U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_S));
        box.addView(info, U.lp(U.MATCH, U.WRAP));
        final TextView pad = U.text(ctx, "TOQUE AQUI", Theme.TS_LARGE, Theme.accent, true);
        pad.setGravity(android.view.Gravity.CENTER);
        pad.setBackground(U.outlined(Theme.accentSoft, Theme.alpha(Theme.accent, 0.6f), Theme.R_L));
        pad.setContentDescription("Área para tocar no ritmo");
        box.addView(pad, U.lp(U.MATCH, U.dp(130)));
        final Runnable update = new Runnable() {
            @Override public void run() {
                double[] t = new double[taps.size()];
                for (int i = 0; i < t.length; i++) t[i] = taps.get(i);
                result[0] = com.chartmaker.core.audio.Calibration.tempo(t);
                if (result[0] == null) {
                    big.setText("— BPM");
                    info.setText(taps.size() < 4 ? "Toque no quadrado a cada batida (" + taps.size() + "/4)." : "Continue tocando…");
                } else {
                    double b = result[0].bpm;
                    big.setText(Json.formatNumber(Math.rint(b * 100) / 100) + " BPM");
                    String sug = Math.abs(b - Math.rint(b)) < 0.3 ? " · sugestão: " + (long) Math.rint(b) : "";
                    info.setText(String.format(java.util.Locale.US, "%d toques · precisão ±%.0f ms%s%s", result[0].taps, result[0].errorMs, sug,
                            withMusic[0] ? "" : (hasMusic ? "\nToque com a música tocando para calcular também o offset." : "")));
                }
            }
        };
        pad.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, android.view.MotionEvent e) {
                if (e.getActionMasked() != android.view.MotionEvent.ACTION_DOWN) return true;
                double t = withMusic[0] && pl.isPlaying() ? pl.chartTimeAtTouch(e.getEventTime()) : e.getEventTime();
                if (!taps.isEmpty() && (t - taps.get(taps.size() - 1) > 2500 || t < taps.get(taps.size() - 1))) taps.clear();
                taps.add(t);
                v.animate().scaleX(0.97f).scaleY(0.97f).setDuration(50).withEndAction(new Runnable() {
                    @Override public void run() { pad.animate().scaleX(1f).scaleY(1f).setDuration(Theme.ANIM_FAST).start(); }
                }).start();
                update.run();
                return true;
            }
        });
        LinearLayout row = U.hbox(ctx);
        row.setGravity(android.view.Gravity.CENTER);
        row.setPadding(0, U.dp(Theme.SP_S), 0, 0);
        final TextView playBtn = U.button(ctx, "Tocar a música", U.NORMAL);
        playBtn.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                taps.clear();
                if (pl.isPlaying()) { pl.pause(); withMusic[0] = false; playBtn.setText("Tocar a música"); }
                else { pl.play(Math.max(0, pl.position())); withMusic[0] = true; playBtn.setText("Pausar"); }
                update.run();
            }
        }));
        playBtn.setEnabled(hasMusic);
        TextView reset = U.button(ctx, "Recomeçar", U.GHOST);
        reset.setOnClickListener(U.click(new Runnable() { @Override public void run() { taps.clear(); update.run(); } }));
        row.addView(playBtn);
        row.addView(reset);
        box.addView(row);
        if (!hasMusic) box.addView(U.note(ctx, "Sem música importada: toque no ritmo ouvindo a música em outro lugar. Importe o Inst para também acertar o offset."));
        U.dialog(ctx).setTitle("Descobrir BPM").setView(box)
                .setOnDismissListener(new android.content.DialogInterface.OnDismissListener() {
                    @Override public void onDismiss(android.content.DialogInterface d) { pl.release(); }
                })
                .setPositiveButton("Usar BPM", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        if (result[0] == null) { U.toast(ctx, "Toque pelo menos 4 vezes no ritmo"); return; }
                        bpm.setText(Json.formatNumber(roundBpm(result[0].bpm)));
                        if (withMusic[0] && result[0].taps >= 8) {
                            final double b = roundBpm(result[0].bpm);
                            // phase measured in chart time; the beat heard at audio time = chart time - offset
                            // offsetForPhase gives an offset that puts that beat on the grid; any value a whole beat apart works
                            // too, so keep the one closest to the current offset (the chart doesn't jump by beats)
                            double o = com.chartmaker.core.audio.Calibration.offsetForPhase(result[0].phaseMs - curOffset, b);
                            double mpb = 60000.0 / b;
                            o += Math.rint((curOffset - o) / mpb) * mpb;
                            final double newOffset = Math.rint(o * 10) / 10;
                            if (Math.abs(newOffset - curOffset) >= 2) {
                                U.confirm(ctx, "Ajustar o offset também?", "Pelos seus toques, as batidas da música caem melhor na grade com offset " + Json.formatNumber(newOffset) + " ms (agora: " + Json.formatNumber(curOffset) + " ms).", "Usar " + Json.formatNumber(newOffset) + " ms", new Runnable() {
                                    @Override public void run() { offset.setText(Json.formatNumber(newOffset)); }
                                });
                            }
                        }
                        U.toast(ctx, "BPM preenchido. Toque em Salvar para aplicar.");
                    }
                })
                .setNegativeButton("Cancelar", null).show();
    }

    /** Rounds to an integer when the taps are that close to one, else to 2 decimals. */
    static double roundBpm(double b) {
        return Math.abs(b - Math.rint(b)) < 0.3 ? Math.rint(b) : Math.rint(b * 100) / 100;
    }

    private TextView header(String s) { return U.header(ctx, s); }

    private TextView note(String s) { return U.note(ctx, s); }

    private View audioRow(String title, TextView label, final boolean isInst) {
        LinearLayout box = U.card(ctx);
        LinearLayout head = U.hbox(ctx);
        head.setGravity(android.view.Gravity.CENTER_VERTICAL);
        head.addView(new com.chartmaker.mobile.ui.Sheet.IconView(ctx, isInst ? Icons.MUSIC : Icons.WAVE, Theme.accent, 18), U.lpm(U.dp(20), U.dp(20), 0, 0, U.dp(Theme.SP_S), 0));
        head.addView(U.text(ctx, title, Theme.TS_BODY, Theme.text, true), U.weight(1));
        box.addView(head);
        box.addView(label);
        LinearLayout btns = U.hbox(ctx);
        TextView pick = U.button(ctx, "Importar arquivo", U.NORMAL);
        pick.setOnClickListener(U.click(new Runnable() { @Override public void run() { pickAudio(isInst); } }));
        TextView rem = U.button(ctx, "Remover", U.GHOST);
        rem.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                if (isInst) { instFile = ""; audioLength = 0; } else voicesFile = "";
                updateAudioLabels();
            }
        }));
        btns.addView(pick);
        btns.addView(rem);
        btns.setPadding(0, U.dp(Theme.SP_S), 0, 0);
        box.addView(btns);
        LinearLayout wrap = U.vbox(ctx);
        wrap.setPadding(0, U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_S));
        wrap.addView(box);
        return wrap;
    }

    private void updateAudioLabels() {
        instLabel.setText(instFile.isEmpty() ? "Nenhum arquivo" : instFile + (audioLength > 0 ? "  (" + fmtTime(audioLength) + ")" : "") + (fileExists(instFile) ? "" : "  — arquivo ausente!"));
        voicesLabel.setText(voicesFile.isEmpty() ? "Nenhum arquivo" : voicesFile + (fileExists(voicesFile) ? "" : "  — arquivo ausente!"));
    }

    private boolean fileExists(String n) { return n.isEmpty() || new File(act.store.audioDir(session.project.id), n).isFile(); }

    static String fmtTime(double ms) {
        long s = Math.round(ms / 1000);
        return (s / 60) + ":" + String.format(java.util.Locale.US, "%02d", s % 60);
    }

    private void pickAudio(final boolean isInst) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("audio/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/*", "application/ogg"});
        act.startForResult(i, new U.Fn<Intent>() {
            @Override public void call(Intent data) {
                final Uri uri = data.getData();
                if (uri == null) return;
                final String name = Io.displayName(act, uri);
                final String ext = Slug.extension(name);
                Bg.run(act, "Copiando áudio para o projeto…", new Bg.Task<Object[]>() {
                    @Override public Object[] run() throws Exception {
                        InputStream in = Io.open(act, uri);
                        String stored = act.store.addAudio(session.project.id, in, name.contains(".") ? name : name + ".ogg", isInst ? "inst" : "voices");
                        File storedFile = new File(act.store.audioDir(session.project.id), stored);
                        double dur = com.chartmaker.mobile.audio.AudioPlayer.probeDurationMs(storedFile);
                        MediaMetadataRetriever mr = new MediaMetadataRetriever();
                        if (dur <= 0) try {
                            mr.setDataSource(new File(act.store.audioDir(session.project.id), stored).getAbsolutePath());
                            String d = mr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                            if (d != null) dur = Double.parseDouble(d);
                        } catch (Exception ignored) {
                        } finally { try { mr.release(); } catch (Exception ignored) { } }
                        return new Object[]{stored, dur};
                    }
                }, new Bg.Done<Object[]>() {
                    @Override public void done(Object[] r) {
                        String stored = (String) r[0];
                        double dur = (Double) r[1];
                        if (isInst) { instFile = stored; audioLength = dur; } else voicesFile = stored;
                        updateAudioLabels();
                        if (dur <= 0) U.info(ctx, "Atenção", "O arquivo foi copiado, mas o Android não conseguiu ler a duração. Talvez o formato não seja suportado por este aparelho (aceitos: OGG, MP3, WAV).");
                        else if (!ext.equals("ogg") && !ext.equals("mp3") && !ext.equals("wav"))
                            U.info(ctx, "Formato", "Arquivo ." + ext + " importado. O editor toca o que o Android suporta, mas as engines de FNF normalmente pedem .ogg.");
                        else U.toast(ctx, "Áudio importado. Toque em Salvar para aplicar.");
                    }
                });
            }
        });
    }

    private void save() {
        final String sName = song.getText().toString().trim();
        final double vBpm = U.parseNum(bpm.getText().toString(), -1);
        final double vSpeed = U.parseNum(speed.getText().toString(), -1);
        final String dName = diffName.getText().toString().trim();
        if (sName.isEmpty()) { U.info(ctx, "Campo obrigatório", "Informe o nome da música."); return; }
        if (!(vBpm > 0) || vBpm > 1000) { U.info(ctx, "BPM inválido", "Informe um BPM entre 1 e 1000."); return; }
        if (!(vSpeed > 0) || vSpeed > 20) { U.info(ctx, "Velocidade inválida", "Informe uma velocidade maior que 0 (ex.: 1.5, 2.4)."); return; }
        if (dName.isEmpty() || Slug.fileName(dName, "").isEmpty()) { U.info(ctx, "Dificuldade inválida", "Informe um nome de dificuldade usando letras ou números (ex.: hard)."); return; }
        for (Chart other : session.project.charts) {
            if (other != chart && other.difficultyName.equalsIgnoreCase(dName) && other.songName.equalsIgnoreCase(sName)) {
                U.info(ctx, "Dificuldade repetida", "Já existe um chart \"" + sName + "\" com a dificuldade \"" + dName + "\" neste projeto. Escolha outro nome de dificuldade.");
                return;
            }
        }
        if (!isNew && vBpm != chart.bpm && !chart.notes.isEmpty()) {
            U.dialog(ctx).setTitle("BPM alterado")
                    .setMessage("O chart já tem notas. Como elas devem ficar?\n\n• Manter na batida: as notas acompanham a grade (os tempos em ms mudam).\n• Manter o tempo (ms): as notas ficam no mesmo ponto da música (use se elas já estão sincronizadas com o áudio).")
                    .setPositiveButton("Manter na batida", new android.content.DialogInterface.OnClickListener() {
                        @Override public void onClick(android.content.DialogInterface d, int w) { apply(sName, vBpm, vSpeed, dName, true); }
                    })
                    .setNegativeButton("Manter o tempo", new android.content.DialogInterface.OnClickListener() {
                        @Override public void onClick(android.content.DialogInterface d, int w) { apply(sName, vBpm, vSpeed, dName, false); }
                    })
                    .setNeutralButton("Cancelar", null).show();
            return;
        }
        apply(sName, vBpm, vSpeed, dName, false);
    }

    private void apply(String sName, double vBpm, double vSpeed, String dName, boolean rescale) {
        chart.songName = sName;
        chart.artist = artist.getText().toString().trim();
        if (vBpm != chart.bpm) {
            ChartEditor ed = editor != null ? editor : new ChartEditor(chart);
            ed.setBpm(vBpm, rescale);
        }
        chart.speed = vSpeed;
        chart.difficultyName = dName;
        chart.difficultyRating = (int) Math.max(0, Math.round(U.parseNum(rating.getText().toString(), 1)));
        chart.opponent = orDefault(opp, "dad");
        chart.player = orDefault(ply, "bf");
        chart.gf = orDefault(gf, "gf");
        chart.stage = orDefault(stage, "stage");
        chart.audioOffsetMs = U.parseNum(offset.getText().toString(), 0);
        chart.instFile = instFile;
        chart.voicesFile = voicesFile;
        chart.audioLengthMs = audioLength;
        chart.ensureSections();
        chart.revision++;
        if (isNew && !session.project.charts.contains(chart)) session.project.charts.add(chart);
        session.markDirty();
        session.saveNow();
        if (onSaved != null) onSaved.run();
        if (isNew) {
            act.replace(new EditorScreen(act, session, chart));
        } else {
            act.pop();
        }
    }

    private static String orDefault(EditText e, String def) {
        String s = e.getText().toString().trim();
        return s.isEmpty() ? def : s;
    }
}
