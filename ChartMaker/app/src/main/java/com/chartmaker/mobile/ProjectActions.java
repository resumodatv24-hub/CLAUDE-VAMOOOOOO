package com.chartmaker.mobile;

import android.content.Intent;
import android.net.Uri;

import com.chartmaker.core.model.Project;
import com.chartmaker.core.storage.ProjectStore;
import com.chartmaker.core.util.Slug;
import com.chartmaker.mobile.ui.U;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Project-level operations shared by the project list and the project screen. */
public final class ProjectActions {
    private ProjectActions() {}

    public static String date(long ms) {
        return new SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault()).format(new Date(ms));
    }

    public static void pickImage(MainActivity a, U.Fn<Uri> cb) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        a.startForResult(i, wrapUri(cb));
    }

    static U.Fn<Intent> wrapUri(final U.Fn<Uri> cb) {
        return new U.Fn<Intent>() {
            @Override public void call(Intent data) { if (data.getData() != null) cb.call(data.getData()); }
        };
    }

    /** Stores the picked image as cover of {@code p} (caller saves the project afterwards in done). */
    public static void applyCover(final MainActivity a, final Project p, final Uri uri, final Runnable done) {
        Bg.run(a, "Processando imagem…", new Bg.Task<String>() {
            @Override public String run() throws Exception {
                byte[] jpg = Images.coverJpeg(a, uri, 512);
                return a.store.setCover(p.id, new ByteArrayInputStream(jpg), "jpg");
            }
        }, new Bg.Done<String>() {
            @Override public void done(String name) { p.coverFile = name; done.run(); }
        });
    }

    public static void showBackups(final MainActivity a, final String projectId, final U.Fn<Project> onRestored) {
        final List<File> backups = a.store.listBackups(projectId);
        if (backups.isEmpty()) {
            U.info(a, "Backups", "Ainda não há backups deste projeto. Eles são criados automaticamente ao abrir o projeto e a cada 5 minutos de edição (pode ser desligado nas Configurações).");
            return;
        }
        String[] items = new String[backups.size()];
        for (int i = 0; i < items.length; i++) items[i] = ProjectActions.date(backups.get(i).lastModified());
        U.choose(a, "Restaurar backup", items, new U.Fn<Integer>() {
            @Override public void call(final Integer which) {
                U.confirm(a, "Restaurar backup?", "O projeto voltará ao estado de " + ProjectActions.date(backups.get(which).lastModified())
                        + ". O estado atual também é guardado como backup antes da restauração.", "Restaurar", new Runnable() {
                    @Override public void run() {
                        try {
                            Project p = a.store.restoreBackup(projectId, backups.get(which));
                            U.toast(a, "Backup restaurado");
                            onRestored.call(p);
                        } catch (Exception e) {
                            U.info(a, "Erro", e.getMessage());
                        }
                    }
                });
            }
        });
    }

    public static void exportZip(final MainActivity a, final String projectId, String name) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/zip");
        i.putExtra(Intent.EXTRA_TITLE, Slug.fileName(name, "projeto") + ".chartmaker.zip");
        a.startForResult(i, wrapUri(new U.Fn<Uri>() {
            @Override public void call(final Uri uri) {
                Bg.run(a, "Exportando projeto…", new Bg.Task<Boolean>() {
                    @Override public Boolean run() throws Exception {
                        OutputStream os = a.getContentResolver().openOutputStream(uri, "w");
                        if (os == null) throw new Exception("Não foi possível criar o arquivo");
                        try { a.store.exportZip(projectId, os); } finally { os.close(); }
                        return true;
                    }
                }, new Bg.Done<Boolean>() {
                    @Override public void done(Boolean r) { U.toast(a, "Projeto exportado como ZIP"); }
                });
            }
        }));
    }

    public static void importZip(final MainActivity a, final U.Fn<Project> done) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        a.startForResult(i, wrapUri(new U.Fn<Uri>() {
            @Override public void call(final Uri uri) {
                Bg.run(a, "Importando projeto…", new Bg.Task<Project>() {
                    @Override public Project run() throws Exception {
                        InputStream in = Io.open(a, uri);
                        try { return a.store.importZip(in); } finally { in.close(); }
                    }
                }, new Bg.Done<Project>() {
                    @Override public void done(Project p) { U.toast(a, "Projeto importado: " + p.name); done.call(p); }
                });
            }
        }));
    }

    public static File coverOf(ProjectStore store, String id, String coverFile) {
        if (coverFile == null || coverFile.isEmpty()) return null;
        File f = new File(store.projectDir(id), coverFile);
        return f.isFile() ? f : null;
    }
}
