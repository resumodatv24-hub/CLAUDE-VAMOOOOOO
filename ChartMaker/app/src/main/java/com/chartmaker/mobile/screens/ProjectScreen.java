package com.chartmaker.mobile.screens;

import android.content.Intent;
import android.content.ClipData;
import android.net.Uri;
import android.view.Gravity;
import android.view.View;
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
import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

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
        list.setPadding(U.dp(12), U.dp(10), U.dp(12), U.dp(96));
        sv.addView(list);
        col.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        root.addView(col);
        TextView fab = U.button(ctx, "+  Novo chart", U.PRIMARY);
        fab.setElevation(U.dp(6));
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(U.WRAP, U.dp(54), Gravity.BOTTOM | Gravity.END);
        flp.setMargins(0, 0, U.dp(18), U.dp(18));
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
        if (p.charts.isEmpty()) {
            TextView t = U.text(ctx, "Este projeto ainda não tem charts.\n\nToque em \"+ Novo chart\" para criar um (você vai escolher o nome da música, BPM, dificuldade e importar o áudio), ou use o botão de importar no topo para trazer um chart de Psych Engine, Codename Engine ou V-Slice.", 15, Theme.textDim, false);
            t.setPadding(U.dp(8), U.dp(40), U.dp(8), 0);
            t.setGravity(Gravity.CENTER);
            list.addView(t);
            return;
        }
        for (final Chart c : p.charts) list.addView(card(c), U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(10)));
    }

    private View card(final Chart c) {
        LinearLayout card = U.hbox(ctx);
        card.setBackground(U.pressable(Theme.surface, U.blend(Theme.surface, Theme.light ? 0xFF000000 : 0xFFFFFFFF, 0.08f), 14));
        card.setPadding(U.dp(14), U.dp(12), U.dp(4), U.dp(12));
        card.setClickable(true);
        View stripe = new View(ctx);
        stripe.setBackground(U.rounded(Theme.NOTE[Math.abs(c.difficultyName.hashCode()) % 4], 3));
        card.addView(stripe, U.lpm(U.dp(5), U.dp(44), 0, 0, U.dp(12), 0));
        LinearLayout texts = U.vbox(ctx);
        TextView name = U.text(ctx, c.songName, 17, Theme.text, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        texts.addView(name);
        String audio = c.instFile.isEmpty() ? "sem música" : "música ✓";
        texts.addView(U.text(ctx, c.difficultyName + "  ·  " + Json.formatNumber(c.bpm) + " BPM  ·  " + c.notes.size() + " notas  ·  " + audio, 13, Theme.textDim, false));
        card.addView(texts, U.weight(1));
        IconButton more = new IconButton(ctx, Icons.MENU, null);
        more.setContentDescription("Opções do chart");
        more.setOnClickListener(U.click(new Runnable() { @Override public void run() { chartMenu(c); } }));
        card.addView(more);
        card.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new EditorScreen(act, session, c)); } }));
        card.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { U.safe(ctx, new Runnable() { @Override public void run() { chartMenu(c); } }); return true; }
        });
        return card;
    }

    private void chartMenu(final Chart c) {
        String[] items = {"Abrir no editor", "Configurações do chart", "Duplicar chart", "Exportar este chart", "Excluir chart"};
        U.choose(ctx, c.songName + " [" + c.difficultyName + "]", items, new U.Fn<Integer>() {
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
        U.choose(ctx, session.project.name, items, new U.Fn<Integer>() {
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
        android.app.AlertDialog.Builder b = U.dialog(ctx).setTitle(r.charts.isEmpty() ? "Nada importado" : "Importar " + r.charts.size() + " chart(s)?")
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
