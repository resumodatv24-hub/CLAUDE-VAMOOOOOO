package com.chartmaker.mobile.screens;

import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.export.ExportEntry;
import com.chartmaker.core.export.ExportOptions;
import com.chartmaker.core.export.ExportResult;
import com.chartmaker.core.export.Exporter;
import com.chartmaker.core.export.Exporters;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.util.Slug;
import com.chartmaker.mobile.Bg;
import com.chartmaker.mobile.Io;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectSession;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.util.ArrayList;
import java.util.List;

/** Export step 1: choose the engine. */
public class ExportScreen extends Screen {
    final ProjectSession session;
    final Chart only;

    public ExportScreen(MainActivity a, ProjectSession s, Chart only) {
        super(a);
        session = s;
        this.only = only;
    }

    @Override
    public View build() {
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Exportar", "Escolha a engine de destino", true));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout list = U.vbox(ctx);
        list.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_M), U.dp(Theme.SP_L), U.dp(Theme.SP_XL));
        sv.addView(list);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        list.addView(U.header(ctx, "Engine de destino"));
        list.addView(engineCard("Psych Engine", "Charts .json por dificuldade. Na próxima tela você escolhe a versão (1.0+ ou 0.7.3 e anteriores).", new Runnable() {
            @Override public void run() { act.push(new PsychVersionScreen(act, ExportScreen.this)); }
        }, true));
        list.addView(engineCard("Codename Engine", "songs/<música>/charts/<dificuldade>.json + meta.json, com strumLines de oponente, jogador e GF.", new Runnable() {
            @Override public void run() { act.push(new ExportOptionsScreen(act, ExportScreen.this, Exporters.byId("codename"))); }
        }, true));
        list.addView(engineCard("FNF V-Slice", "<id>-chart.json (todas as dificuldades) + <id>-metadata.json, no formato de dados do Friday Night Funkin' 0.5+.", new Runnable() {
            @Override public void run() { act.push(new ExportOptionsScreen(act, ExportScreen.this, Exporters.byId("vslice"))); }
        }, true));
        list.addView(engineCard("Outras engines", "Ainda não disponíveis. O app foi organizado em módulos de exportação para que novas engines possam ser adicionadas em atualizações futuras.", null, false));
        list.addView(U.note(ctx, "Eventos não são exportados (o app não tem editor de eventos). Nenhuma engine recebe campos inventados: os formatos seguem o código-fonte oficial de cada uma."));
        return root;
    }

    private View engineCard(String title, String desc, Runnable onClick, boolean enabled) {
        return optionCard(ctx, title, desc, onClick, enabled);
    }

    /** Option card shared by the export steps: accent bar, title, description and a chevron. */
    static View optionCard(android.content.Context ctx, String title, String desc, Runnable onClick, boolean enabled) {
        LinearLayout card;
        if (enabled) {
            card = U.pressCard(ctx);
            card.setOnClickListener(U.click(onClick));
        } else {
            card = U.vbox(ctx);
            card.setBackground(U.outlined(Theme.bg, Theme.line, Theme.R_L));
            card.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_M + 2), U.dp(Theme.SP_L), U.dp(Theme.SP_M + 2));
        }
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(android.view.Gravity.CENTER_VERTICAL);
        View bar = new View(ctx);
        bar.setBackground(U.rounded(enabled ? Theme.accent : Theme.line, 2));
        card.addView(bar, U.lpm(U.dp(4), U.dp(40), 0, 0, U.dp(Theme.SP_M + 2), 0));
        LinearLayout texts = U.vbox(ctx);
        texts.addView(U.text(ctx, title, Theme.TS_LARGE + 0.5f, enabled ? Theme.text : Theme.textDim, true));
        TextView d = U.text(ctx, desc, Theme.TS_SMALL, Theme.textDim, false);
        d.setPadding(0, U.dp(Theme.SP_XS), 0, 0);
        d.setLineSpacing(U.dpf(1.5f), 1f);
        texts.addView(d);
        card.addView(texts, U.weight(1));
        if (enabled) {
            View chev = new com.chartmaker.mobile.ui.Sheet.IconView(ctx, com.chartmaker.mobile.ui.Icons.CHEVRON, Theme.textDim, 20);
            card.addView(chev, U.lpm(U.dp(22), U.dp(22), U.dp(Theme.SP_S), 0, 0, 0));
        }
        LinearLayout wrap = U.vbox(ctx);
        wrap.setPadding(0, 0, 0, U.dp(Theme.SP_S + 2));
        wrap.addView(card);
        return wrap;
    }
}

/** Export step 1b (Psych only): choose the Psych Engine version. */
class PsychVersionScreen extends Screen {
    private final ExportScreen parent;

    PsychVersionScreen(MainActivity a, ExportScreen p) { super(a); parent = p; }

    @Override
    public View build() {
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Psych Engine", "Qual versão você usa?", true));
        LinearLayout list = U.vbox(ctx);
        list.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_M), U.dp(Theme.SP_L), U.dp(Theme.SP_XL));
        ScrollView sv = new ScrollView(ctx);
        sv.addView(list);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        list.addView(card("Psych Engine 1.0.0 ou superior", "Formato \"psych_v1\": as colunas das notas são absolutas (0-3 jogador, 4-7 oponente) e o arquivo inclui o offset da música.", "psych_1"));
        list.addView(card("Psych Engine 0.7.3 ou inferior", "Formato antigo {\"song\": {...}}: as colunas são relativas ao lado em foco de cada seção (mustHitSection). Sem campo de offset.", "psych_073"));
        return root;
    }

    private View card(String title, String desc, final String id) {
        return ExportScreen.optionCard(ctx, title, desc, new Runnable() {
            @Override public void run() { act.replace(new ExportOptionsScreen(act, parent, Exporters.byId(id))); }
        }, true);
    }
}

/** Export step 2: options, validation and writing (folder or ZIP). */
class ExportOptionsScreen extends Screen {
    private final ExportScreen parent;
    private final Exporter exporter;
    private final List<Chart> selected = new ArrayList<Chart>();
    private EditText songId, rootFolder;
    private boolean includeAudio = true, pretty = true, suffixNormal = false;

    ExportOptionsScreen(MainActivity a, ExportScreen p, Exporter e) {
        super(a);
        parent = p;
        exporter = e;
        List<Chart> all = p.session.project.charts;
        if (p.only != null) selected.add(p.only);
        else if (!all.isEmpty()) {
            String song = all.get(0).songName;
            for (Chart c : all) if (c.songName.equals(song)) selected.add(c);
        }
    }

    @Override
    public View build() {
        String vSong = songId != null ? songId.getText().toString() : (selected.isEmpty() ? "" : Slug.songPath(selected.get(0).songName));
        String vRoot = rootFolder != null ? rootFolder.getText().toString() : Slug.fileName(parent.session.project.name, "mod");

        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Exportar: " + exporter.label(), exporter.layoutHint(), true));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout f = U.vbox(ctx);
        f.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_S), U.dp(Theme.SP_L), U.dp(Theme.SP_XXL));
        sv.addView(f);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        f.addView(header("Charts (dificuldades) a exportar"));
        for (final Chart c : parent.session.project.charts) {
            CheckBox cb = new CheckBox(ctx);
            cb.setText(c.songName + "  [" + c.difficultyName + "]  ·  " + c.notes.size() + " notas");
            cb.setTextColor(Theme.text);
            cb.setChecked(selected.contains(c));
            cb.setMinHeight(U.dp(Theme.TOUCH));
            cb.setTextSize(Theme.TS_BODY);
            if (android.os.Build.VERSION.SDK_INT >= 21) cb.setButtonTintList(android.content.res.ColorStateList.valueOf(Theme.accent));
            cb.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
                @Override public void onCheckedChanged(CompoundButton b, boolean v) {
                    if (v) { if (!selected.contains(c)) selected.add(c); } else selected.remove(c);
                }
            });
            f.addView(cb);
        }

        f.addView(header("Arquivos"));
        songId = U.input(ctx, vSong, "nome-da-musica", false, false);
        songId.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        f.addView(U.field(ctx, "Nome da música (pasta e nome dos arquivos)", songId));
        rootFolder = U.input(ctx, vRoot, "(vazio = sem pasta raiz)", false, false);
        rootFolder.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        f.addView(U.field(ctx, "Pasta raiz (ex.: nome do mod)", rootFolder));
        f.addView(U.switchRow(ctx, "Incluir áudio (Inst/Voices)", "Copia os arquivos de música do projeto para a pasta certa da engine", includeAudio, new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { includeAudio = v; }
        }));
        f.addView(U.switchRow(ctx, "JSON formatado", "Desligue para arquivos menores (uma linha só)", pretty, new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { pretty = v; }
        }));
        if (exporter.id().startsWith("psych")) {
            f.addView(U.switchRow(ctx, "Sufixo também no \"normal\"", "Psych usa musica.json para a dificuldade padrão (normal) e musica-hard.json para as outras. Ligue para gerar musica-normal.json.", suffixNormal, new U.Fn<Boolean>() {
                @Override public void call(Boolean v) { suffixNormal = v; }
            }));
        }

        TextView validate = U.button(ctx, "Validar e ver arquivos", U.NORMAL);
        validate.setOnClickListener(U.click(new Runnable() { @Override public void run() { preview(); } }));
        f.addView(validate, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_XL), 0, 0));
        TextView toFolder = U.button(ctx, "Salvar em uma pasta…", U.PRIMARY);
        toFolder.setOnClickListener(U.click(new Runnable() { @Override public void run() { exportTo(false); } }));
        f.addView(toFolder, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S + 2), 0, 0));
        TextView toZip = U.button(ctx, "Salvar como ZIP…", U.OUTLINE);
        toZip.setOnClickListener(U.click(new Runnable() { @Override public void run() { exportTo(true); } }));
        f.addView(toZip, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S + 2), 0, 0));
        return root;
    }

    private TextView header(String s) { return U.header(ctx, s); }

    private ExportOptions options() {
        ExportOptions o = new ExportOptions();
        o.songId = songId.getText().toString().trim();
        o.rootFolder = Slug.fileName(rootFolder.getText().toString().trim(), "");
        o.includeAudio = includeAudio;
        o.prettyJson = pretty;
        o.psychSuffixOnNormal = suffixNormal;
        o.audioDir = act.store.audioDir(parent.session.project.id);
        return o;
    }

    /** Selected charts in project order. */
    private List<Chart> charts() {
        List<Chart> l = new ArrayList<Chart>();
        for (Chart c : parent.session.project.charts) if (selected.contains(c)) l.add(c);
        return l;
    }

    private ExportResult run() {
        List<Chart> cs = charts();
        ExportResult r = exporter.export(cs, options());
        if (!cs.isEmpty()) {
            String s0 = cs.get(0).songName;
            for (Chart c : cs) if (!c.songName.equals(s0)) {
                r.warnings.add(0, "Os charts selecionados têm nomes de música diferentes (\"" + s0 + "\" e \"" + c.songName + "\"). Todos serão gravados na mesma pasta de música.");
                break;
            }
        }
        return r;
    }

    private String report(ExportResult r, boolean files) {
        StringBuilder sb = new StringBuilder();
        if (!r.errors.isEmpty()) {
            sb.append("Corrija antes de exportar:\n");
            for (String e : r.errors) sb.append("✗ ").append(e).append('\n');
        }
        if (!r.warnings.isEmpty()) {
            if (sb.length() > 0) sb.append('\n');
            sb.append("Avisos:\n");
            for (String w : r.warnings) sb.append("! ").append(w).append('\n');
        }
        if (files && r.ok()) {
            if (sb.length() > 0) sb.append('\n');
            sb.append("Arquivos que serão gerados:\n");
            for (ExportEntry e : r.entries) sb.append("• ").append(e.path).append('\n');
        }
        return sb.toString().trim();
    }

    private void preview() {
        ExportResult r = run();
        U.info(ctx, r.ok() ? "Validação OK ✓" : "Problemas encontrados", report(r, true));
    }

    private void exportTo(final boolean zip) {
        final ExportResult r = run();
        if (!r.ok()) { U.info(ctx, "Não é possível exportar", report(r, false)); return; }
        Runnable go = new Runnable() { @Override public void run() { pickTarget(zip, r); } };
        if (!r.warnings.isEmpty()) {
            final Runnable fgo = go;
            U.dialog(ctx).setTitle("Avisos").setMessage(report(r, false))
                    .setPositiveButton("Exportar mesmo assim", new android.content.DialogInterface.OnClickListener() {
                        @Override public void onClick(android.content.DialogInterface d, int w) { U.safe(ctx, fgo); }
                    }).setNegativeButton("Cancelar", null).show();
        } else go.run();
    }

    private void pickTarget(boolean zip, final ExportResult r) {
        if (zip) {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("application/zip");
            String base = options().rootFolder.isEmpty() ? Slug.fileName(songId.getText().toString(), "chart") : options().rootFolder;
            i.putExtra(Intent.EXTRA_TITLE, base + "-" + exporter.id() + ".zip");
            act.startForResult(i, new U.Fn<Intent>() {
                @Override public void call(Intent data) {
                    final Uri uri = data.getData();
                    if (uri == null) return;
                    Bg.run(act, "Gerando ZIP…", new Bg.Task<Integer>() {
                        @Override public Integer run() throws Exception { Io.writeZip(act, uri, r.entries); return r.entries.size(); }
                    }, new Bg.Done<Integer>() {
                        @Override public void done(Integer n) { ExportOptionsScreen.this.done(n, "ZIP salvo"); }
                    });
                }
            });
        } else {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            act.startForResult(i, new U.Fn<Intent>() {
                @Override public void call(Intent data) {
                    final Uri tree = data.getData();
                    if (tree == null) return;
                    Bg.run(act, "Gravando arquivos…", new Bg.Task<Integer>() {
                        @Override public Integer run() throws Exception { return Io.writeToTree(act, tree, r.entries); }
                    }, new Bg.Done<Integer>() {
                        @Override public void done(Integer n) { ExportOptionsScreen.this.done(n, "Arquivos gravados na pasta escolhida"); }
                    });
                }
            });
        }
    }

    private void done(int n, String title) {
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(" arquivo(s):\n");
        for (int i = 0; i < Math.min(30, lastEntries().size()); i++) sb.append("• ").append(lastEntries().get(i)).append('\n');
        U.info(ctx, title + " ✓", sb.toString().trim());
    }

    private List<String> lastEntries() {
        List<String> l = new ArrayList<String>();
        for (ExportEntry e : run().entries) l.add(e.path);
        return l;
    }
}
