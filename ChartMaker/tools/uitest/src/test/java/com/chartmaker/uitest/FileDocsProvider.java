package com.chartmaker.uitest;

import android.database.Cursor;
import android.database.MatrixCursor;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract.Document;
import android.provider.DocumentsContract.Root;
import android.provider.DocumentsProvider;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Minimal file-backed DocumentsProvider so the app's "save to folder" (SAF tree) path can run in tests. */
public class FileDocsProvider extends DocumentsProvider {
    public static final String AUTHORITY = "com.chartmaker.test.docs";
    public static File base;

    private static final String[] DOC_COLS = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE,
            Document.COLUMN_FLAGS, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};

    @Override public boolean onCreate() { return true; }

    private File file(String id) { return id.equals("root") ? base : new File(base, id); }
    private String idOf(File f) {
        String p = f.getAbsolutePath().substring(base.getAbsolutePath().length());
        while (p.startsWith("/")) p = p.substring(1);
        return p.isEmpty() ? "root" : p;
    }

    private void row(MatrixCursor c, File f) {
        int flags = Document.FLAG_SUPPORTS_WRITE | Document.FLAG_SUPPORTS_DELETE | (f.isDirectory() ? Document.FLAG_DIR_SUPPORTS_CREATE : 0);
        c.addRow(new Object[]{idOf(f), f.getName(), f.isDirectory() ? Document.MIME_TYPE_DIR : "application/octet-stream", flags, f.length(), f.lastModified()});
    }

    @Override public Cursor queryRoots(String[] projection) {
        MatrixCursor c = new MatrixCursor(new String[]{Root.COLUMN_ROOT_ID, Root.COLUMN_DOCUMENT_ID, Root.COLUMN_TITLE, Root.COLUMN_FLAGS});
        c.addRow(new Object[]{"root", "root", "Teste", Root.FLAG_SUPPORTS_CREATE});
        return c;
    }

    @Override public Cursor queryDocument(String documentId, String[] projection) throws FileNotFoundException {
        MatrixCursor c = new MatrixCursor(projection != null ? projection : DOC_COLS);
        MatrixCursor full = new MatrixCursor(DOC_COLS);
        row(full, file(documentId));
        return project(full, projection);
    }

    @Override public Cursor queryChildDocuments(String parentId, String[] projection, String sortOrder) {
        MatrixCursor full = new MatrixCursor(DOC_COLS);
        File[] kids = file(parentId).listFiles();
        if (kids != null) for (File k : kids) row(full, k);
        return project(full, projection);
    }

    private static Cursor project(MatrixCursor full, String[] projection) {
        if (projection == null) return full;
        MatrixCursor out = new MatrixCursor(projection);
        full.moveToPosition(-1);
        while (full.moveToNext()) {
            Object[] r = new Object[projection.length];
            for (int i = 0; i < projection.length; i++) {
                int ci = full.getColumnIndex(projection[i]);
                r[i] = ci < 0 ? null : (full.getType(ci) == Cursor.FIELD_TYPE_INTEGER ? (Object) full.getLong(ci) : full.getString(ci));
            }
            out.addRow(r);
        }
        return out;
    }

    @Override public ParcelFileDescriptor openDocument(String documentId, String mode, CancellationSignal signal) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(documentId), ParcelFileDescriptor.parseMode(mode));
    }

    @Override public String createDocument(String parentId, String mimeType, String displayName) throws FileNotFoundException {
        File f = new File(file(parentId), displayName);
        try {
            if (Document.MIME_TYPE_DIR.equals(mimeType)) { if (!f.mkdirs() && !f.isDirectory()) throw new IOException("mkdir"); }
            else if (!f.createNewFile() && !f.isFile()) throw new IOException("create");
        } catch (IOException e) { throw new FileNotFoundException(e.getMessage()); }
        return idOf(f);
    }

    @Override public void deleteDocument(String documentId) { file(documentId).delete(); }

    @Override public boolean isChildDocument(String parentId, String docId) { return docId.startsWith(parentId.equals("root") ? "" : parentId); }
}
