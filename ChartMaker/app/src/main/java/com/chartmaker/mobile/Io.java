package com.chartmaker.mobile;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;

import com.chartmaker.core.export.ExportEntry;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** Storage Access Framework helpers (no storage permission needed). */
public final class Io {
    private Io() {}

    public static final long MAX_JSON_BYTES = 30L * 1024 * 1024;

    public static String displayName(Context c, Uri uri) {
        String name = null;
        Cursor cur = null;
        try {
            cur = c.getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (cur != null && cur.moveToFirst()) name = cur.getString(0);
        } catch (Exception ignored) {
        } finally {
            if (cur != null) cur.close();
        }
        if (name == null) {
            String p = uri.getLastPathSegment();
            name = p == null ? "arquivo" : p.substring(p.lastIndexOf('/') + 1);
        }
        return name;
    }

    public static String readText(Context c, Uri uri) throws IOException {
        InputStream in = c.getContentResolver().openInputStream(uri);
        if (in == null) throw new IOException("Não foi possível abrir o arquivo");
        try {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int r;
            long total = 0;
            while ((r = in.read(buf)) > 0) {
                total += r;
                if (total > MAX_JSON_BYTES) throw new IOException("Arquivo grande demais para ser um chart");
                bo.write(buf, 0, r);
            }
            return new String(bo.toByteArray(), Charset.forName("UTF-8"));
        } finally { in.close(); }
    }

    public static InputStream open(Context c, Uri uri) throws IOException {
        InputStream in = c.getContentResolver().openInputStream(uri);
        if (in == null) throw new IOException("Não foi possível abrir o arquivo");
        return in;
    }

    public static void writeZip(Context c, Uri target, List<ExportEntry> entries) throws IOException {
        OutputStream os = c.getContentResolver().openOutputStream(target, "w");
        if (os == null) throw new IOException("Não foi possível criar o arquivo ZIP");
        ZipOutputStream z = new ZipOutputStream(os);
        try {
            for (ExportEntry e : entries) {
                z.putNextEntry(new ZipEntry(e.path));
                if (e.isText()) z.write(e.bytes);
                else copyInto(new FileInputStream(e.file), z);
                z.closeEntry();
            }
            z.finish();
        } finally {
            z.close();
        }
    }

    private static void copyInto(InputStream in, OutputStream out) throws IOException {
        try {
            byte[] buf = new byte[16384];
            int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
        } finally { in.close(); }
    }

    /**
     * Writes entries into a folder picked with ACTION_OPEN_DOCUMENT_TREE, creating sub-folders as needed.
     * Existing files with the same name are replaced.
     */
    public static int writeToTree(Context c, Uri treeUri, List<ExportEntry> entries) throws IOException {
        ContentResolver cr = c.getContentResolver();
        String rootId = DocumentsContract.getTreeDocumentId(treeUri);
        Uri root = DocumentsContract.buildDocumentUriUsingTree(treeUri, rootId);
        Map<String, Uri> dirs = new HashMap<String, Uri>();
        dirs.put("", root);
        int count = 0;
        for (ExportEntry e : entries) {
            String path = e.path;
            int slash = path.lastIndexOf('/');
            String dirPath = slash < 0 ? "" : path.substring(0, slash);
            String file = slash < 0 ? path : path.substring(slash + 1);
            Uri dir = ensureDir(cr, treeUri, dirs, dirPath);
            Uri existing = findChild(cr, treeUri, dir, file);
            if (existing != null) {
                try { DocumentsContract.deleteDocument(cr, existing); } catch (Exception ignored) { }
            }
            String mime = file.endsWith(".json") ? "application/json" : (file.endsWith(".ogg") ? "audio/ogg" : "application/octet-stream");
            Uri doc = DocumentsContract.createDocument(cr, dir, mime, file);
            if (doc == null) throw new IOException("Não foi possível criar " + path);
            OutputStream os = cr.openOutputStream(doc, "w");
            if (os == null) throw new IOException("Não foi possível gravar " + path);
            try {
                if (e.isText()) os.write(e.bytes);
                else copyInto(new FileInputStream(e.file), os);
            } finally { os.close(); }
            count++;
        }
        return count;
    }

    private static Uri ensureDir(ContentResolver cr, Uri tree, Map<String, Uri> dirs, String dirPath) throws IOException {
        Uri u = dirs.get(dirPath);
        if (u != null) return u;
        int slash = dirPath.lastIndexOf('/');
        String parentPath = slash < 0 ? "" : dirPath.substring(0, slash);
        String name = slash < 0 ? dirPath : dirPath.substring(slash + 1);
        Uri parent = ensureDir(cr, tree, dirs, parentPath);
        Uri found = findChild(cr, tree, parent, name);
        if (found == null) {
            found = DocumentsContract.createDocument(cr, parent, DocumentsContract.Document.MIME_TYPE_DIR, name);
            if (found == null) throw new IOException("Não foi possível criar a pasta " + dirPath);
        }
        dirs.put(dirPath, found);
        return found;
    }

    private static Uri findChild(ContentResolver cr, Uri tree, Uri parent, String name) {
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getDocumentId(parent));
        Cursor cur = null;
        try {
            cur = cr.query(children, new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null);
            if (cur == null) return null;
            while (cur.moveToNext()) {
                if (name.equals(cur.getString(1))) return DocumentsContract.buildDocumentUriUsingTree(tree, cur.getString(0));
            }
        } catch (Exception ignored) {
        } finally {
            if (cur != null) cur.close();
        }
        return null;
    }
}
