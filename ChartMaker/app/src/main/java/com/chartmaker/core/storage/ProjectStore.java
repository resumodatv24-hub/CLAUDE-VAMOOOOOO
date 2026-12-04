package com.chartmaker.core.storage;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Project;
import com.chartmaker.core.util.Slug;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Local storage of projects (pure java.io, no Android dependency).
 *
 * root/projects/&lt;id&gt;/project.json    full project (charts, notes)
 * root/projects/&lt;id&gt;/meta.json       small header used by the project list
 * root/projects/&lt;id&gt;/audio/          imported music
 * root/projects/&lt;id&gt;/cover.jpg       optional cover
 * root/projects/&lt;id&gt;/backups/        rotating copies of project.json
 */
public final class ProjectStore {

    public static final class Info {
        public String id, name, coverFile = "";
        public long created, modified;
        public int chartCount;
    }

    public static final int MAX_BACKUPS = 10;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private final File root;
    private final File projectsDir;

    public ProjectStore(File root) {
        this.root = root;
        this.projectsDir = new File(root, "projects");
        projectsDir.mkdirs();
    }

    public File projectDir(String id) { return new File(projectsDir, id); }
    public File audioDir(String id) { File d = new File(projectDir(id), "audio"); d.mkdirs(); return d; }
    public File coverFile(Project p) { return p.coverFile.isEmpty() ? null : new File(projectDir(p.id), p.coverFile); }

    // ------------------------------------------------------------------ list / create

    public List<Info> list() {
        List<Info> out = new ArrayList<Info>();
        File[] dirs = projectsDir.listFiles();
        if (dirs == null) return out;
        for (File d : dirs) {
            if (!d.isDirectory()) continue;
            Info i = readInfo(d);
            if (i != null) out.add(i);
        }
        Collections.sort(out, new Comparator<Info>() {
            @Override public int compare(Info a, Info b) { return a.modified == b.modified ? 0 : (a.modified < b.modified ? 1 : -1); }
        });
        return out;
    }

    private Info readInfo(File dir) {
        try {
            File meta = new File(dir, "meta.json");
            if (meta.isFile()) {
                Map<String, Object> m = Json.asObject(Json.parse(readText(meta)));
                if (m != null) {
                    Info i = new Info();
                    i.id = Json.str(m.get("id"), dir.getName());
                    i.name = Json.str(m.get("name"), dir.getName());
                    i.created = (long) Json.num(m.get("created"), 0);
                    i.modified = (long) Json.num(m.get("modified"), 0);
                    i.coverFile = Json.str(m.get("cover"), "");
                    i.chartCount = Json.intVal(m.get("charts"), 0);
                    return i;
                }
            }
            File pj = new File(dir, "project.json");
            if (pj.isFile()) {
                Project p = ProjectJson.fromJson(readText(pj));
                writeMeta(dir, p);
                return infoOf(p);
            }
        } catch (Exception e) {
            // corrupted project: try the newest backup silently
            Info i = infoFromBackup(dir);
            if (i != null) return i;
        }
        return null;
    }

    private Info infoFromBackup(File dir) {
        File[] b = new File(dir, "backups").listFiles();
        if (b == null || b.length == 0) return null;
        Arrays.sort(b);
        for (int k = b.length - 1; k >= 0; k--) {
            try {
                Project p = ProjectJson.fromJson(readText(b[k]));
                copyFile(b[k], new File(dir, "project.json"));
                writeMeta(dir, p);
                return infoOf(p);
            } catch (Exception ignored) { }
        }
        return null;
    }

    private static Info infoOf(Project p) {
        Info i = new Info();
        i.id = p.id; i.name = p.name; i.created = p.created; i.modified = p.modified;
        i.coverFile = p.coverFile; i.chartCount = p.charts.size();
        return i;
    }

    public Project create(String name) throws IOException {
        Project p = new Project();
        p.name = (name == null || name.trim().isEmpty()) ? "Novo projeto" : name.trim();
        projectDir(p.id).mkdirs();
        save(p);
        return p;
    }

    // ------------------------------------------------------------------ load / save

    public Project load(String id) throws IOException {
        File dir = projectDir(id);
        File pj = new File(dir, "project.json");
        try {
            Project p = ProjectJson.fromJson(readText(pj));
            p.id = id;
            return p;
        } catch (Exception e) {
            // fall back to the newest readable backup
            File[] b = new File(dir, "backups").listFiles();
            if (b != null) {
                Arrays.sort(b);
                for (int k = b.length - 1; k >= 0; k--) {
                    try {
                        Project p = ProjectJson.fromJson(readText(b[k]));
                        p.id = id;
                        return p;
                    } catch (Exception ignored) { }
                }
            }
            throw new IOException("Não foi possível ler o projeto: " + e.getMessage());
        }
    }

    /** Atomic save: writes to a temp file then renames. Updates the modified time. */
    public synchronized void save(Project p) throws IOException {
        p.modified = System.currentTimeMillis();
        File dir = projectDir(p.id);
        dir.mkdirs();
        writeAtomic(new File(dir, "project.json"), ProjectJson.toJson(p));
        writeMeta(dir, p);
    }

    private void writeMeta(File dir, Project p) {
        try {
            Map<String, Object> m = Json.obj("id", p.id, "name", p.name, "created", Long.valueOf(p.created),
                    "modified", Long.valueOf(p.modified), "cover", p.coverFile, "charts", Long.valueOf(p.charts.size()));
            writeAtomic(new File(dir, "meta.json"), Json.write(m, false));
        } catch (IOException ignored) { }
    }

    public void rename(String id, String newName) throws IOException {
        Project p = load(id);
        p.name = newName.trim().isEmpty() ? p.name : newName.trim();
        save(p);
    }

    public Project duplicate(String id) throws IOException {
        Project p = load(id);
        String oldId = p.id;
        Project copy;
        try {
            copy = ProjectJson.fromJson(ProjectJson.toJson(p));
        } catch (Json.JsonException e) {
            throw new IOException("Falha ao duplicar: " + e.getMessage());
        }
        copy.id = new Project().id;
        copy.name = p.name + " (cópia)";
        copy.created = System.currentTimeMillis();
        File src = projectDir(oldId), dst = projectDir(copy.id);
        copyTree(src, dst, true);
        save(copy);
        return copy;
    }

    public void delete(String id) {
        deleteTree(projectDir(id));
    }

    // ------------------------------------------------------------------ audio / cover

    /** Copies an imported audio stream into the project and returns the stored file name. */
    public String addAudio(String projectId, InputStream in, String originalName, String role) throws IOException {
        String ext = Slug.extension(originalName);
        if (ext.isEmpty()) ext = "ogg";
        String name = role + "_" + Chart.newId().substring(0, 6) + "." + ext;
        File out = new File(audioDir(projectId), name);
        copyStream(in, new FileOutputStream(out));
        return name;
    }

    public String setCover(String projectId, InputStream jpegOrPng, String ext) throws IOException {
        String name = "cover_" + Chart.newId().substring(0, 6) + "." + (ext == null || ext.isEmpty() ? "jpg" : ext);
        copyStream(jpegOrPng, new FileOutputStream(new File(projectDir(projectId), name)));
        return name;
    }

    /** Deletes audio / cover files that no chart (or the project) references anymore. */
    public void pruneUnused(Project p) {
        Set<String> used = new HashSet<String>();
        for (Chart c : p.charts) { if (!c.instFile.isEmpty()) used.add(c.instFile); if (!c.voicesFile.isEmpty()) used.add(c.voicesFile); }
        File[] files = audioDir(p.id).listFiles();
        if (files != null) for (File f : files) if (!used.contains(f.getName())) f.delete();
        File[] top = projectDir(p.id).listFiles();
        if (top != null) for (File f : top) {
            if (f.isFile() && f.getName().startsWith("cover_") && !f.getName().equals(p.coverFile)) f.delete();
        }
    }

    // ------------------------------------------------------------------ backups

    public File backupDir(String id) { File d = new File(projectDir(id), "backups"); d.mkdirs(); return d; }

    public synchronized String createBackup(Project p) throws IOException {
        // names must sort in creation order: milliseconds in the stamp, and a zero-padded "_NNN" for collisions
        // ('_' sorts after '.', so "stamp.json" < "stamp_001.json" < "stamp_002.json")
        String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss-SSS", Locale.US).format(new Date());
        File f = new File(backupDir(p.id), stamp + ".json");
        int n = 1;
        while (f.exists()) f = new File(backupDir(p.id), stamp + String.format(Locale.US, "_%03d", n++) + ".json");
        writeAtomic(f, ProjectJson.toJson(p));
        File[] all = backupDir(p.id).listFiles();
        if (all != null && all.length > MAX_BACKUPS) {
            Arrays.sort(all);
            for (int i = 0; i < all.length - MAX_BACKUPS; i++) all[i].delete();
        }
        return f.getName();
    }

    /** Newest first. */
    public List<File> listBackups(String id) {
        File[] all = backupDir(id).listFiles();
        List<File> l = new ArrayList<File>();
        if (all != null) { Arrays.sort(all); for (int i = all.length - 1; i >= 0; i--) l.add(all[i]); }
        return l;
    }

    public Project restoreBackup(String id, File backup) throws IOException {
        try {
            Project cur = load(id);
            createBackup(cur);
        } catch (IOException ignored) { }
        try {
            Project p = ProjectJson.fromJson(readText(backup));
            p.id = id;
            save(p);
            return p;
        } catch (Json.JsonException e) {
            throw new IOException("Backup inválido: " + e.getMessage());
        }
    }

    // ------------------------------------------------------------------ zip export / import

    public void exportZip(String id, OutputStream out) throws IOException {
        File dir = projectDir(id);
        ZipOutputStream z = new ZipOutputStream(out);
        try {
            addZipFile(z, "project.json", new File(dir, "project.json"));
            File[] audio = new File(dir, "audio").listFiles();
            if (audio != null) for (File f : audio) addZipFile(z, "audio/" + f.getName(), f);
            File[] top = dir.listFiles();
            if (top != null) for (File f : top) if (f.isFile() && f.getName().startsWith("cover_")) addZipFile(z, f.getName(), f);
            z.finish();
        } finally {
            z.flush();
        }
    }

    /** Imports a ZIP produced by exportZip as a NEW project. Entry names are validated (no path traversal). */
    public Project importZip(InputStream in) throws IOException {
        Project fresh = new Project();
        File dir = projectDir(fresh.id);
        dir.mkdirs();
        ZipInputStream z = new ZipInputStream(in);
        boolean foundProject = false;
        try {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                String name = e.getName();
                File target = null;
                if (name.equals("project.json")) { target = new File(dir, "project.json"); foundProject = true; }
                else if (name.startsWith("audio/") && isSafeName(name.substring(6))) target = new File(audioDir(fresh.id), name.substring(6));
                else if (name.startsWith("cover_") && isSafeName(name)) target = new File(dir, name);
                if (target == null || e.isDirectory()) continue;
                FileOutputStream fo = new FileOutputStream(target);
                copyStreamKeepOpen(z, fo);
            }
        } finally {
            try { z.close(); } catch (IOException ignored) { }
        }
        if (!foundProject) { deleteTree(dir); throw new IOException("O ZIP não contém um projeto do ChartMaker (project.json ausente)."); }
        try {
            Project p = ProjectJson.fromJson(readText(new File(dir, "project.json")));
            p.id = fresh.id;
            p.name = p.name + " (importado)";
            save(p);
            return p;
        } catch (Json.JsonException ex) {
            deleteTree(dir);
            throw new IOException("project.json inválido: " + ex.getMessage());
        }
    }

    private static boolean isSafeName(String n) {
        return !n.isEmpty() && n.indexOf('/') < 0 && n.indexOf('\\') < 0 && !n.contains("..");
    }

    private static void addZipFile(ZipOutputStream z, String name, File f) throws IOException {
        if (!f.isFile()) return;
        z.putNextEntry(new ZipEntry(name));
        FileInputStream in = new FileInputStream(f);
        try {
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) z.write(buf, 0, r);
        } finally { in.close(); }
        z.closeEntry();
    }

    // ------------------------------------------------------------------ session lock (crash recovery)

    private File lockFile() { return new File(root, "session.lock"); }

    /** Marks that the app is running; stores the project being edited (empty when none). */
    public void markSession(String openProjectId) {
        try { writeAtomic(lockFile(), openProjectId == null ? "" : openProjectId); } catch (IOException ignored) { }
    }

    public void markCleanExit() { lockFile().delete(); }

    /** @return null when the last session ended cleanly; otherwise the id of the project that was open ("" when none). */
    public String lastUncleanSession() {
        File f = lockFile();
        if (!f.isFile()) return null;
        try { return readText(f).trim(); } catch (IOException e) { return ""; }
    }

    // ------------------------------------------------------------------ io helpers

    public static String readText(File f) throws IOException {
        FileInputStream in = new FileInputStream(f);
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int r;
            while ((r = in.read(buf)) > 0) bo.write(buf, 0, r);
            return new String(bo.toByteArray(), UTF8);
        } finally { in.close(); }
    }

    public static void writeAtomic(File f, String content) throws IOException {
        File parent = f.getParentFile();
        if (parent != null) parent.mkdirs();
        File tmp = new File(parent, f.getName() + ".tmp");
        FileOutputStream out = new FileOutputStream(tmp);
        try {
            out.write(content.getBytes(UTF8));
            out.getFD().sync();
        } finally { out.close(); }
        if (!tmp.renameTo(f)) {
            if (f.exists() && !f.delete()) throw new IOException("Não foi possível substituir " + f.getName());
            if (!tmp.renameTo(f)) throw new IOException("Não foi possível gravar " + f.getName());
        }
    }

    public static void copyStream(InputStream in, OutputStream out) throws IOException {
        try {
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
            out.flush();
        } finally {
            try { in.close(); } catch (IOException ignored) { }
            out.close();
        }
    }

    private static void copyStreamKeepOpen(InputStream in, OutputStream out) throws IOException {
        try {
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
            out.flush();
        } finally { out.close(); }
    }

    public static void copyFile(File src, File dst) throws IOException {
        copyStream(new FileInputStream(src), new FileOutputStream(dst));
    }

    private static void copyTree(File src, File dst, boolean skipBackups) throws IOException {
        if (src.isDirectory()) {
            if (skipBackups && src.getName().equals("backups")) return;
            dst.mkdirs();
            File[] kids = src.listFiles();
            if (kids != null) for (File k : kids) copyTree(k, new File(dst, k.getName()), skipBackups);
        } else {
            copyFile(src, dst);
        }
    }

    private static void deleteTree(File f) {
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) for (File k : kids) deleteTree(k);
        }
        f.delete();
    }
}
