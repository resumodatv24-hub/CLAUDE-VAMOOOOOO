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
        list.setPadding(U.dp(12), U.dp(10), U.dp(12), U.dp(96));
        sv.addView(list);
        col.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));
        root.addView(col);

        TextView fab = U.button(ctx, "+  Novo projeto", U.PRIMARY);
        fab.setElevation(U.dp(6));
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(U.WRAP, U.dp(54), Gravity.BOTTOM | Gravity.END);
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
            LinearLayout empty = U.vbox(ctx);
            empty.setGravity(Gravity.CENTER_HORIZONTAL);
            empty.setPadding(U.dp(16), U.dp(60), U.dp(16), U.dp(16));
            TextView t = U.text(ctx, "Nenhum projeto ainda", 20, Theme.text, true);
            t.setGravity(Gravity.CENTER);
            empty.addView(t);
            TextView d = U.text(ctx, "Toque em \"+ Novo projeto\" para começar. Dentro do projeto você cria os charts, importa a música e monta as notas com os dedos.", 15, Theme.textDim, false);
            d.setGravity(Gravity.CENTER);
            d.setPadding(0, U.dp(8), 0, U.dp(16));
            empty.addView(d);
            TextView tut = U.button(ctx, "Ver tutorial", U.NORMAL);
            tut.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new TutorialScreen(act, false)); } }));
            empty.addView(tut, U.lp(U.WRAP, U.WRAP));
            list.addView(empty, U.lp(U.MATCH, U.WRAP));
            return;
        }
        for (final ProjectStore.Info i : infos) list.addView(card(i), U.lpm(U.MATCH, U.WRAP, 0, 0, 0, U.dp(10)));
    }

    private View card(final ProjectStore.Info info) {
        LinearLayout card = U.hbox(ctx);
        card.setBackground(U.pressable(Theme.surface, U.blend(Theme.surface, Theme.light ? 0xFF000000 : 0xFFFFFFFF, 0.08f), 14));
        card.setPadding(U.dp(10), U.dp(10), U.dp(4), U.dp(10));
        card.setClickable(true);

        ImageView img = new ImageView(ctx);
        img.setScaleType(ImageView.ScaleType.CENTER_CROP);
        img.setBackground(U.rounded(Theme.surface2, 10));
        img.setClipToOutline(true);
        File cover = ProjectActions.coverOf(act.store, info.id, info.coverFile);
        if (cover != null) Images.thumb(cover, img, U.dp(64));
        card.addView(img, U.lp(U.dp(60), U.dp(60)));
        if (cover == null) {
            img.setImageDrawable(new android.graphics.drawable.Drawable() {
                @Override public void draw(android.graphics.Canvas c) {
                    android.graphics.Rect b = getBounds();
                    Icons.draw(c, Icons.MUSIC, b.exactCenterX(), b.exactCenterY(), U.dp(26), Theme.alpha(Theme.accent, 0.8f));
                }
                @Override public void setAlpha(int a) { }
                @Override public void setColorFilter(android.graphics.ColorFilter f) { }
                @Override public int getOpacity() { return android.graphics.PixelFormat.TRANSLUCENT; }
            });
        }

        LinearLayout texts = U.vbox(ctx);
        texts.setPadding(U.dp(12), 0, U.dp(4), 0);
        TextView name = U.text(ctx, info.name, 17, Theme.text, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        texts.addView(name);
        texts.addView(U.text(ctx, info.chartCount + (info.chartCount == 1 ? " chart" : " charts") + "  ·  editado " + ProjectActions.date(info.modified), 13, Theme.textDim, false));
        card.addView(texts, U.weight(1));

        IconButton more = new IconButton(ctx, Icons.MENU, null);
        more.setContentDescription("Opções do projeto");
        more.setOnClickListener(U.click(new Runnable() { @Override public void run() { menu(info); } }));
        card.addView(more);
        card.setOnClickListener(U.click(new Runnable() { @Override public void run() { open(info.id); } }));
        card.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { U.safe(ctx, new Runnable() { @Override public void run() { menu(info); } }); return true; }
        });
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
        U.choose(ctx, info.name, items, new U.Fn<Integer>() {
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
        box.setPadding(U.dp(20), U.dp(8), U.dp(20), 0);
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
        android.app.AlertDialog.Builder b = U.dialog(ctx).setTitle("Recuperação").setMessage(msg.toString());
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
