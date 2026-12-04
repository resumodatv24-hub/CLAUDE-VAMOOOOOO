package com.chartmaker.mobile.screens;

import android.net.Uri;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.core.model.Project;
import com.chartmaker.core.storage.ProjectStore;
import com.chartmaker.mobile.Images;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.ProjectActions;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.util.List;

/** Home: list of projects (create, open, rename, duplicate, delete, backups, ZIP). */
public class ProjectsScreen extends Screen {
    private LinearLayout list;

    public ProjectsScreen(MainActivity a) { super(a); }

    @Override
    public View build() {
        FrameLayout root = new FrameLayout(ctx);
        root.setBackgroundColor(Theme.bg);
        LinearLayout col = U.vbox(ctx);
        col.addView(topBar("ChartMaker", "Seus projetos", false,
                action(Icons.IMPORT, "Importar projeto (.zip)", new Runnable() { @Override public void run() { importZip(); } }),
                action(Icons.HELP, "Tutorial", new Runnable() { @Override public void run() { act.push(new TutorialScreen(act, false)); } }),
                action(Icons.SETTINGS, "Configurações", new Runnable() { @Override public void run() { act.push(new SettingsScreen(act)); } })));
        ScrollView sv = new ScrollView(ctx);
        list = U.vbox(ctx);
        list.setPadding(U.dp(Theme.SP_M), U.dp(Theme.SP_M), U.dp(Theme.SP_M), U.dp(96));
        sv.addView(list);
        col.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        root.addView(col);

        TextView fab = U.button(ctx, "+  Novo projeto", U.PRIMARY);
        fab.setElevation(U.dp(6));
        fab.setBackground(U.pressable(Theme.accent, Theme.shade(Theme.accent, -0.15f), 28));
        fab.setPadding(U.dp(Theme.SP_XL), 0, U.dp(Theme.SP_XL), 0);
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(U.WRAP, U.dp(56), Gravity.BOTTOM | Gravity.END);
        flp.setMargins(0, 0, U.dp(18), U.dp(18));
        fab.setOnClickListener(U.click(new Runnable() { @Override public void run() { newProject(); } }));
        root.addView(fab, flp);
        refresh();
        return root;
    }

    @Override
    public void onShown() {
        act.setOpenProject("");
        refresh();
    }

    private void refresh() {
        if (list == null) return;
        list.removeAllViews();
        List<ProjectStore.Info> infos = act.store.list();
        if (infos.isEmpty()) {
            LinearLayout empty = U.emptyState(ctx, com.chartmaker.mobile.ui.Illustration.PROJECTS, "Nenhum projeto ainda",
                    "Um projeto guarda os charts de uma música (as dificuldades), o áudio e a capa. Crie o seu ou abra o exemplo, que já vem com música e notas para você praticar.",
                    "Novo projeto", new Runnable() { @Override public void run() { newProject(); } });
            TextView sample = U.button(ctx, "Abrir projeto de exemplo", U.OUTLINE);
            sample.setOnClickListener(U.click(new Runnable() { @Override public void run() { TutorialScreen.openSample(act, Settings.editorTourStep() >= 0); } }));
            empty.addView(sample, U.lpm(U.WRAP, U.WRAP, 0, U.dp(Theme.SP_S), 0, 0));
            list.addView(empty, U.lp(U.MATCH, U.WRAP));
            return;
        }
        // one column on phones, two when there is room
        int widthDp = (int) (ctx.getResources().getDisplayMetrics().widthPixels / ctx.getResources().getDisplayMetrics().density);
        int cols = widthDp >= 600 ? 2 : 1;
        LinearLayout row = null;
        for (int k = 0; k < infos.size(); k++) {
            if (k % cols == 0) {
                row = U.hbox(ctx);
                row.setGravity(Gravity.TOP);
                list.addView(row, U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(Theme.SP_M)));
            }
            View card = card(infos.get(k));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, U.WRAP, 1);
            if (cols == 2) lp.setMargins(k % 2 == 0 ? 0 : U.dp(Theme.SP_S), 0, k % 2 == 0 ? U.dp(Theme.SP_S) : 0, 0);
            row.addView(card, lp);
            card.setAlpha(0f);
            card.setTranslationY(U.dpf(10));
            card.animate().alpha(1f).translationY(0).setStartDelay(Math.min(k, 8) * 30L).setDuration(Theme.ANIM).start();
        }
        if (infos.size() % cols != 0 && row != null) row.addView(new View(ctx), new LinearLayout.LayoutParams(0, 1, 1));
    }

    private View card(final ProjectStore.Info info) {
        LinearLayout card = U.pressCard(ctx);
        card.setPadding(0, 0, 0, 0);
        card.setClipToOutline(true);

        // cover banner (the project image, or a generated one)
        FrameLayout banner = new FrameLayout(ctx);
        ImageView img = new ImageView(ctx);
        img.setScaleType(ImageView.ScaleType.CENTER_CROP);
        File cover = ProjectActions.coverOf(act.store, info.id, info.coverFile);
        if (cover != null) Images.thumb(cover, img, U.dp(360));
        else img.setImageDrawable(new com.chartmaker.mobile.ui.CoverDrawable(info.name));
        banner.addView(img, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));
        View shade = new View(ctx);
        shade.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0x00000000, 0x00000000, 0x8C000000}));
        banner.addView(shade, new FrameLayout.LayoutParams(U.MATCH, U.MATCH));
        TextView count = U.text(ctx, info.chartCount + (info.chartCount == 1 ? " chart" : " charts"), Theme.TS_CAPTION, 0xFFFFFFFF, true);
        count.setBackground(U.rounded(0x66000000, 10));
        count.setPadding(U.dp(Theme.SP_S), U.dp(3), U.dp(Theme.SP_S), U.dp(3));
        FrameLayout.LayoutParams clp = new FrameLayout.LayoutParams(U.WRAP, U.WRAP, Gravity.BOTTOM | Gravity.START);
        clp.setMargins(U.dp(Theme.SP_M), 0, 0, U.dp(Theme.SP_S + 2));
        banner.addView(count, clp);
        // round only the top corners of the card: the card itself clips
        card.addView(banner, U.lp(U.MATCH, U.dp(118)));

        LinearLayout bottom = U.hbox(ctx);
        bottom.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_S + 2), U.dp(Theme.SP_XS), U.dp(Theme.SP_S + 2));
        LinearLayout texts = U.vbox(ctx);
        TextView name = U.text(ctx, info.name, Theme.TS_LARGE + 0.5f, Theme.text, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        texts.addView(name);
        texts.addView(U.text(ctx, "Editado " + ProjectActions.date(info.modified), Theme.TS_SMALL, Theme.textDim, false));
        bottom.addView(texts, U.weight(1));
        IconButton more = new IconButton(ctx, Icons.MENU, null);
        more.setContentDescription("Opções do projeto");
        more.setOnClickListener(U.click(new Runnable() { @Override public void run() { menu(info); } }));
        bottom.addView(more);
        card.addView(bottom, U.lp(U.MATCH, U.WRAP));
        card.setOnClickListener(U.click(new Runnable() { @Override public void run() { open(info.id); } }));
        card.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { U.safe(ctx, new Runnable() { @Override public void run() { menu(info); } }); return true; }
        });
        card.setContentDescription("Projeto " + info.name);
        return card;
    }

    private void open(String id) {
        try {
            act.push(new ProjectScreen(act, act.store.load(id)));
        } catch (Exception e) {
            U.info(ctx, "Não foi possível abrir", e.getMessage());
        }
    }

    private void menu(final ProjectStore.Info info) {
        String[] items = {"Abrir", "Renomear", "Alterar capa", "Remover capa", "Duplicar", "Backups (restaurar)", "Exportar projeto (.zip)", "Excluir"};
        int[] icons = {Icons.FOLDER, Icons.PENCIL, Icons.IMAGE, Icons.CLOSE, Icons.DUPLICATE, Icons.RESTART, Icons.ZIP, Icons.TRASH};
        U.choose(ctx, info.name, items, icons, -1, new U.Fn<Integer>() {
            @Override public void call(Integer w) {
                switch (w) {
                    case 0: open(info.id); break;
                    case 1:
                        U.prompt(ctx, "Renomear projeto", info.name, "Nome", false, new U.Fn<String>() {
                            @Override public void call(String s) {
                                if (s.trim().isEmpty()) { U.toast(ctx, "O nome não pode ficar vazio"); return; }
                                try { act.store.rename(info.id, s); refresh(); } catch (Exception e) { U.info(ctx, "Erro", e.getMessage()); }
                            }
                        });
                        break;
                    case 2:
                        ProjectActions.pickImage(act, new U.Fn<Uri>() {
                            @Override public void call(Uri uri) {
                                try {
                                    final Project p = act.store.load(info.id);
                                    ProjectActions.applyCover(act, p, uri, new Runnable() {
                                        @Override public void run() {
                                            try { act.store.save(p); act.store.pruneUnused(p); } catch (Exception e) { U.info(ctx, "Erro", e.getMessage()); }
                                            refresh();
                                        }
                                    });
                                } catch (Exception e) { U.info(ctx, "Erro", e.getMessage()); }
                            }
                        });
                        break;
                    case 3:
                        try {
                            Project p = act.store.load(info.id);
                            p.coverFile = "";
                            act.store.save(p);
                            act.store.pruneUnused(p);
                            refresh();
                        } catch (Exception e) { U.info(ctx, "Erro", e.getMessage()); }
                        break;
                    case 4:
                        try { act.store.duplicate(info.id); U.toast(ctx, "Projeto duplicado"); refresh(); }
                        catch (Exception e) { U.info(ctx, "Erro ao duplicar", e.getMessage()); }
                        break;
                    case 5:
                        ProjectActions.showBackups(act, info.id, new U.Fn<Project>() { @Override public void call(Project p) { refresh(); } });
                        break;
                    case 6:
                        ProjectActions.exportZip(act, info.id, info.name);
                        break;
                    case 7:
                        U.confirm(ctx, "Excluir projeto?", "\"" + info.name + "\" e todos os seus charts, músicas e backups serão apagados deste aparelho. Esta ação não pode ser desfeita.\n\nDica: use \"Exportar projeto (.zip)\" antes, se quiser guardar uma cópia.", "Excluir", new Runnable() {
                            @Override public void run() { act.store.delete(info.id); U.toast(ctx, "Projeto excluído"); refresh(); }
                        });
                        break;
                    default: break;
                }
            }
        });
    }

    private void newProject() {
        final LinearLayout box = U.vbox(ctx);
        box.setPadding(U.dp(Theme.SP_XL), 0, U.dp(Theme.SP_XL), 0);
        final android.widget.EditText name = U.input(ctx, "", "Nome do projeto", false, false);
        box.addView(U.field(ctx, "Nome", name));
        final Uri[] cover = {null};
        final TextView coverBtn = U.button(ctx, "Escolher capa (opcional)", U.NORMAL);
        coverBtn.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                ProjectActions.pickImage(act, new U.Fn<Uri>() {
                    @Override public void call(Uri u) { cover[0] = u; coverBtn.setText("Capa escolhida ✓  (trocar)"); }
                });
            }
        }));
        box.addView(coverBtn, U.lpm(U.MATCH, U.WRAP, 0, U.dp(4), 0, 0));
        U.dialog(ctx).setTitle("Novo projeto").setView(box)
                .setPositiveButton("Criar", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) {
                        U.safe(ctx, new Runnable() {
                            @Override public void run() {
                                String n = name.getText().toString().trim();
                                if (n.isEmpty()) n = "Novo projeto";
                                try {
                                    final Project p = act.store.create(n);
                                    if (cover[0] != null) {
                                        ProjectActions.applyCover(act, p, cover[0], new Runnable() {
                                            @Override public void run() {
                                                try { act.store.save(p); } catch (Exception ignored) { }
                                                act.push(new ProjectScreen(act, p));
                                            }
                                        });
                                    } else {
                                        act.push(new ProjectScreen(act, p));
                                    }
                                } catch (Exception e) { U.info(ctx, "Erro ao criar", e.getMessage()); }
                            }
                        });
                    }
                })
                .setNegativeButton("Cancelar", null).show();
    }

    private void importZip() {
        ProjectActions.importZip(act, new U.Fn<Project>() { @Override public void call(Project p) { refresh(); } });
    }

    /** Called at startup after an unexpected close. */
    public void showRecovery(final String projectId, String crashLog) {
        StringBuilder msg = new StringBuilder();
        msg.append("O ChartMaker foi encerrado inesperadamente da última vez. Tudo é salvo automaticamente poucos instantes após cada alteração, então seu trabalho deve estar preservado.");
        final boolean hasProject = projectId != null && !projectId.isEmpty() && act.store.projectDir(projectId).isDirectory();
        if (hasProject) msg.append("\n\nVocê pode reabrir o projeto que estava editando ou restaurar um backup dele.");
        if (crashLog != null) {
            String first = crashLog.length() > 600 ? crashLog.substring(0, 600) + "…" : crashLog;
            msg.append("\n\nDetalhes técnicos:\n").append(first);
        }
        com.chartmaker.mobile.ui.Sheet b = U.dialog(ctx).setTitle("Recuperação").setMessage(msg.toString());
        if (hasProject) {
            b.setPositiveButton("Reabrir projeto", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int w) { open(projectId); }
            });
            b.setNeutralButton("Backups", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int w) {
                    ProjectActions.showBackups(act, projectId, new U.Fn<Project>() { @Override public void call(Project p) { refresh(); } });
                }
            });
            b.setNegativeButton("Fechar", null);
        } else {
            b.setPositiveButton("OK", null);
        }
        b.show();
    }
}
