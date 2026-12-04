package com.chartmaker.mobile.screens;

import android.content.Intent;
import android.content.ClipData;
import android.net.Uri;
import android.view.Gravity;
import android.view.View;
import android.graphics.drawable.GradientDrawable;
import android.widget.ImageView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.imp.ImportResult;
import com.chartmaker.core.imp.ImportService;
import com.chartmaker.core.imp.NamedText;
import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Project;
import com.chartmaker.mobile.Bg;
import com.chartmaker.mobile.Io;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectActions;
import com.chartmaker.mobile.ProjectSession;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.Images;
import com.chartmaker.mobile.ui.CoverDrawable;
import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Illustration;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/** An open project: list of its charts. */
public class ProjectScreen extends Screen {
    private ProjectSession session;
    private LinearLayout list;

    public ProjectScreen(MainActivity a, Project p) {
        super(a);
        session = new ProjectSession(p, a.store);
    }

    public ProjectSession session() { return session; }

    @Override
    public View build() {
        Project p = session.project;
        FrameLayout root = new FrameLayout(ctx);
        root.setBackgroundColor(Theme.bg);
        LinearLayout col = U.vbox(ctx);
        col.addView(topBar(p.name, "Projeto · " + p.charts.size() + (p.charts.size() == 1 ? " chart" : " charts"), true,
                action(Icons.IMPORT, "Importar chart (Psych / Codename / V-Slice)", new Runnable() { @Override public void run() { importCharts(); } }),
                action(Icons.EXPORT, "Exportar", new Runnable() { @Override public void run() { export(null); } }),
                action(Icons.MENU, "Mais opções", new Runnable() { @Override public void run() { menu(); } })));
        ScrollView sv = new ScrollView(ctx);
        list = U.vbox(ctx);
        list.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_M), U.dp(Theme.SP_L), U.dp(96));
        sv.addView(list);
        col.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        root.addView(col);
        TextView fab = U.button(ctx, "+  Novo chart", U.PRIMARY);
        fab.setElevation(U.dp(6));
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(U.WRAP, U.dp(56), Gravity.BOTTOM | Gravity.END);
        flp.setMargins(0, 0, U.dp(Theme.SP_L + 2), U.dp(Theme.SP_L + 2));
        fab.setOnClickListener(U.click(new Runnable() { @Override public void run() { newChart(); } }));
        root.addView(fab, flp);
        refresh();
        return root;
    }

    @Override
    public void onShown() {
        act.setOpenProject(session.project.id);
        refresh();
    }

    @Override
    public void onPause() { session.saveNow(); }

    @Override
    public void onDestroy() { session.close(); }

    private void refresh() {
        if (list == null) return;
        list.removeAllViews();
        Project p = session.project;
        list.addView(hero(p), U.lpm(U.MATCH, U.dp(isLandscape() ? 120 : 150), 0, 0, 0, U.dp(Theme.SP_L)));
        if (p.charts.isEmpty()) {
            list.addView(U.emptyState(ctx, Illustration.CHARTS, "Nenhum chart neste projeto",
                    "Cada chart é uma dificuldade da música (easy, normal, hard…). Crie um com \"Novo chart\" — você escolhe o nome, o BPM e importa o áudio — ou traga um chart pronto de Psych Engine, Codename Engine ou V-Slice.",
                    "Novo chart", new Runnable() { @Override public void run() { newChart(); } }), U.lp(U.MATCH, U.WRAP));
            TextView imp = U.button(ctx, "Importar chart", U.OUTLINE);
            imp.setOnClickListener(U.click(new Runnable() { @Override public void run() { importCharts(); } }));
            LinearLayout.LayoutParams lp = U.lpm(U.WRAP, U.WRAP, 0, 0, 0, 0);
            lp.gravity = Gravity.CENTER_HORIZONTAL;
            list.addView(imp, lp);
            return;
        }
        list.addView(U.header(ctx, "Charts (" + p.charts.size() + ")"));
        int k = 0;
        for (final Chart c : p.charts) {
            View card = card(c);
            list.addView(card, U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(Theme.SP_S + 2)));
            card.setAlpha(0f);
            card.setTranslationY(U.dpf(8));
            card.animate().alpha(1f).translationY(0).setStartDelay(Math.min(k++, 8) * 30L).setDuration(Theme.ANIM).start();
        }
    }

    /** Project banner: the cover in evidence, with the name and a short summary on top of it. */
    private View hero(Project p) {
        FrameLayout banner = new FrameLayout(ctx);
        banner.setBackground(U.rounded(Theme.surface2, Theme.R_L));
        banner.setClipToOutline(true);
        ImageView img = new ImageView(ctx);
        img.setScaleType(ImageView.ScaleType.CENTER_CROP);
        File cover = ProjectActions.coverOf(act.store, p.id, p.coverFile);
        if (cover != null) Images.thumb(cover, img, U.dp(520));
        else img.setImageDrawable(new CoverDrawable(p.name));
        banner.addView(img, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));
        View shade = new View(ctx);
        shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0x10000000, 0x30000000, 0xB0000000}));
        banner.addView(shade, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));
        LinearLayout texts = U.vbox(ctx);
        texts.setPadding(U.dp(Theme.SP_L), 0, U.dp(Theme.SP_L), U.dp(Theme.SP_M + 2));
        TextView name = U.text(ctx, p.name, Theme.TS_HEADLINE, 0xFFFFFFFF, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        name.setShadowLayer(U.dpf(4), 0, U.dpf(1), 0x80000000);
        texts.addView(name);
        int notes = 0;
        for (Chart c : p.charts) notes += c.notes.size();
        String sum = p.charts.size() + (p.charts.size() == 1 ? " chart" : " charts") + "  ·  " + notes + (notes == 1 ? " nota" : " notas");
        TextView sub = U.text(ctx, sum, Theme.TS_SMALL, 0xDDFFFFFF, false);
        sub.setShadowLayer(U.dpf(3), 0, U.dpf(1), 0x80000000);
        texts.addView(sub);
        banner.addView(texts, new FrameLayout.LayoutParams(U.MATCH, U.WRAP, Gravity.BOTTOM));
        if (cover == null) banner.setContentDescription("Capa gerada do projeto " + p.name + " (troque em ⋮ → Alterar capa)");
        return banner;
    }

    private View card(final Chart c) {
        LinearLayout card = U.pressCard(ctx);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(U.dp(Theme.SP_M), U.dp(Theme.SP_M), U.dp(Theme.SP_XS), U.dp(Theme.SP_M));
        int col = Theme.NOTE[Math.abs(c.difficultyName.hashCode()) % 4];
        // difficulty badge: first letter on the difficulty colour, like a note
        TextView badge = U.text(ctx, c.difficultyName.isEmpty() ? "?" : c.difficultyName.substring(0, 1).toUpperCase(java.util.Locale.ROOT), Theme.TS_TITLE, 0xFFFFFFFF, true);
        badge.setGravity(Gravity.CENTER);
        badge.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Theme.shade(col, 0.15f), Theme.shade(col, -0.2f)}));
        ((GradientDrawable) badge.getBackground()).setCornerRadius(U.dpf(Theme.R_M));
        card.addView(badge, U.lpm(U.dp(52), U.dp(52), 0, 0, U.dp(Theme.SP_M), 0));
        LinearLayout texts = U.vbox(ctx);
        TextView name = U.text(ctx, c.songName, Theme.TS_LARGE, Theme.text, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        texts.addView(name);
        LinearLayout chips = U.hbox(ctx);
        chips.setPadding(0, U.dp(3), 0, U.dp(2));
        chips.addView(pill(c.difficultyName, col));
        chips.addView(pill(Json.formatNumber(c.bpm) + " BPM", Theme.textDim));
        texts.addView(chips);
        String audio = c.instFile.isEmpty() ? "sem música" : (c.voicesFile.isEmpty() ? "música" : "música + voz");
        TextView meta = U.text(ctx, c.notes.size() + (c.notes.size() == 1 ? " nota" : " notas") + "  ·  " + audio, Theme.TS_SMALL, c.instFile.isEmpty() ? Theme.warn : Theme.textDim, false);
        texts.addView(meta);
        card.addView(texts, U.weight(1));
        IconButton more = new IconButton(ctx, Icons.MENU, null);
        more.setContentDescription("Opções do chart");
        more.setOnClickListener(U.click(new Runnable() { @Override public void run() { chartMenu(c); } }));
        card.addView(more);
        card.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new EditorScreen(act, session, c)); } }));
        card.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { U.safe(ctx, new Runnable() { @Override public void run() { chartMenu(c); } }); return true; }
        });
        card.setContentDescription("Chart " + c.songName + " " + c.difficultyName);
        return card;
    }

    private TextView pill(String s, int color) {
        TextView t = U.text(ctx, s, Theme.TS_CAPTION, color, true);
        t.setSingleLine(true);
        t.setBackground(U.rounded(Theme.alpha(color, 0.14f), 10));
        t.setPadding(U.dp(Theme.SP_S), U.dp(2), U.dp(Theme.SP_S), U.dp(2));
        t.setLayoutParams(U.lpm(U.WRAP, U.WRAP, 0, 0, U.dp(Theme.SP_XS + 2), 0));
        return t;
    }

    private void chartMenu(final Chart c) {
        String[] items = {"Abrir no editor", "Configurações do chart", "Duplicar chart", "Exportar este chart", "Excluir chart"};
        int[] icons = {Icons.PLAY, Icons.SETTINGS, Icons.DUPLICATE, Icons.EXPORT, Icons.TRASH};
        U.choose(ctx, c.songName + " [" + c.difficultyName + "]", items, icons, -1, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                switch (w) {
                    case 0: act.push(new EditorScreen(act, session, c)); break;
                    case 1: act.push(new ChartSettingsScreen(act, session, c, false, null)); break;
                    case 2: {
                        Chart d = c.copy(true);
                        d.difficultyName = uniqueDiff(c.difficultyName + "-copia");
                        session.project.charts.add(session.project.charts.indexOf(c) + 1, d);
                        session.markDirty();
                        U.toast(ctx, "Chart duplicado como \"" + d.difficultyName + "\"");
                        act.rebuildTop();
                        break;
                    }
                    case 3: export(c); break;
                    case 4:
                        U.confirm(ctx, "Excluir chart?", "\"" + c.songName + " [" + c.difficultyName + "]\" com " + c.notes.size() + " notas será removido do projeto. Um backup automático do projeto é mantido.", "Excluir", new Runnable() {
                            @Override public void run() {
                                session.project.charts.remove(c);
                                session.markDirty();
                                session.saveNow();
                                act.rebuildTop();
                            }
                        });
                        break;
                    default: break;
                }
            }
        });
    }

    private String uniqueDiff(String base) {
        String n = base;
        int i = 2;
        while (hasDiff(n)) n = base + "-" + (i++);
        return n;
    }

    private boolean hasDiff(String d) {
        for (Chart c : session.project.charts) if (c.difficultyName.equalsIgnoreCase(d)) return true;
        return false;
    }

    private void newChart() {
        Chart c = new Chart();
        Project p = session.project;
        if (!p.charts.isEmpty()) {
            Chart last = p.charts.get(p.charts.size() - 1);
            c.songName = last.songName; c.artist = last.artist; c.bpm = last.bpm; c.speed = last.speed;
            c.opponent = last.opponent; c.player = last.player; c.gf = last.gf; c.stage = last.stage;
            c.instFile = last.instFile; c.voicesFile = last.voicesFile; c.audioOffsetMs = last.audioOffsetMs;
            c.audioLengthMs = last.audioLengthMs;
            String[] order = {"easy", "normal", "hard", "erect", "nightmare"};
            String pick = null;
            for (String o : order) if (!hasDiff(o)) { pick = o; break; }
            c.difficultyName = pick != null ? pick : uniqueDiff("dificuldade");
        } else {
            c.songName = p.name;
            c.difficultyName = "normal";
        }
        c.ensureSections();
        act.push(new ChartSettingsScreen(act, session, c, true, null));
    }

    private void export(Chart only) {
        if (session.project.charts.isEmpty()) {
            U.info(ctx, "Nada para exportar", "Crie ou importe um chart primeiro.");
            return;
        }
        session.saveNow();
        act.push(new ExportScreen(act, session, only));
    }

    private void menu() {
        String[] items = {"Renomear projeto", "Alterar capa", "Remover capa", "Backups (restaurar)", "Exportar projeto (.zip)", "Salvar agora"};
        int[] icons = {Icons.PENCIL, Icons.IMAGE, Icons.CLOSE, Icons.RESTART, Icons.ZIP, Icons.SAVE};
        U.choose(ctx, session.project.name, items, icons, -1, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                switch (w) {
                    case 0:
                        U.prompt(ctx, "Renomear projeto", session.project.name, "Nome", false, new U.Fn<String>() {
                            @Override public void call(String s) {
                                if (s.trim().isEmpty()) return;
                                session.project.name = s.trim();
                                session.markDirty();
                                act.rebuildTop();
                            }
                        });
                        break;
                    case 1:
                        ProjectActions.pickImage(act, new U.Fn<Uri>() {
                            @Override public void call(Uri uri) {
                                ProjectActions.applyCover(act, session.project, uri, new Runnable() {
                                    @Override public void run() { session.markDirty(); U.toast(ctx, "Capa atualizada"); }
                                });
                            }
                        });
                        break;
                    case 2:
                        session.project.coverFile = "";
                        session.markDirty();
                        U.toast(ctx, "Capa removida");
                        break;
                    case 3:
                        session.saveNow();
                        ProjectActions.showBackups(act, session.project.id, new U.Fn<Project>() {
                            @Override public void call(Project restored) {
                                session = new ProjectSession(restored, act.store);
                                act.rebuildTop();
                            }
                        });
                        break;
                    case 4:
                        session.saveNow();
                        ProjectActions.exportZip(act, session.project.id, session.project.name);
                        break;
                    case 5:
                        session.markDirty();
                        if (session.saveNow()) U.toast(ctx, "Projeto salvo");
                        else U.info(ctx, "Erro ao salvar", session.lastError);
                        break;
                    default: break;
                }
            }
        });
    }

    // ---------------------------------------------------------------- import

    private void importCharts() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        final Intent picker = i;
        U.dialog(ctx).setTitle("Importar chart").setMessage("Selecione o(s) arquivo(s) .json do chart.\n\n• Psych Engine: o arquivo da dificuldade (ex.: musica-hard.json).\n• Codename Engine: charts/<dificuldade>.json junto com o meta.json.\n• V-Slice: <id>-chart.json junto com <id>-metadata.json.\n\nPara selecionar vários arquivos, mantenha o dedo sobre um deles no seletor.")
                .setPositiveButton("Escolher arquivos", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { pickImport(picker); }
                }).setNegativeButton("Cancelar", null).show();
    }

    private void pickImport(Intent i) {
        act.startForResult(i, new U.Fn<Intent>() {
            @Override public void call(Intent data) {
                final List<Uri> uris = new ArrayList<Uri>();
                ClipData cd = data.getClipData();
                if (cd != null) for (int k = 0; k < cd.getItemCount(); k++) uris.add(cd.getItemAt(k).getUri());
                else if (data.getData() != null) uris.add(data.getData());
                if (uris.isEmpty()) return;
                Bg.run(act, "Lendo charts…", new Bg.Task<ImportResult>() {
                    @Override public ImportResult run() throws Exception {
                        List<NamedText> files = new ArrayList<NamedText>();
                        for (Uri u : uris) files.add(new NamedText(Io.displayName(act, u), Io.readText(act, u)));
                        return ImportService.importFiles(files);
                    }
                }, new Bg.Done<ImportResult>() {
                    @Override public void done(ImportResult r) { showImportResult(r); }
                });
            }
        });
    }

    private void showImportResult(final ImportResult r) {
        StringBuilder sb = new StringBuilder();
        for (String d : r.detected) sb.append("• ").append(d).append('\n');
        if (!r.charts.isEmpty()) {
            sb.append("\nCharts encontrados:\n");
            for (Chart c : r.charts) sb.append("  ").append(c.songName).append(" [").append(c.difficultyName).append("] — ").append(c.notes.size()).append(" notas, ").append(Json.formatNumber(c.bpm)).append(" BPM\n");
        }
        if (!r.errors.isEmpty()) {
            sb.append("\nErros:\n");
            for (String e : r.errors) sb.append("✗ ").append(e).append('\n');
        }
        if (!r.warnings.isEmpty()) {
            sb.append("\nAvisos (o que não pôde ser importado ou foi ajustado):\n");
            for (String w : r.warnings) sb.append("! ").append(w).append('\n');
        }
        com.chartmaker.mobile.ui.Sheet b = U.dialog(ctx).setTitle(r.charts.isEmpty() ? "Nada importado" : "Importar " + r.charts.size() + " chart(s)?")
                .setMessage(sb.toString().trim());
        if (!r.charts.isEmpty()) {
            b.setPositiveButton("Adicionar ao projeto", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int w) {
                    for (Chart c : r.charts) {
                        if (hasDiff(c.difficultyName)) c.difficultyName = uniqueDiff(c.difficultyName);
                        session.project.charts.add(c);
                    }
                    session.markDirty();
                    session.saveNow();
                    act.rebuildTop();
                    U.toast(ctx, r.charts.size() + " chart(s) importado(s). Importe a música nas configurações de cada chart.");
                }
            });
            b.setNegativeButton("Cancelar", null);
        } else {
            b.setPositiveButton("OK", null);
        }
        b.show();
    }
}
