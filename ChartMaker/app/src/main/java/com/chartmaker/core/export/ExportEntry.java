package com.chartmaker.core.export;

import java.io.File;
import java.nio.charset.Charset;

/** One file of an export package: either in-memory bytes (JSON) or a source file to copy (audio). */
public final class ExportEntry {
    public final String path;   // relative, '/' separated
    public final byte[] bytes;  // non-null for generated files
    public final File file;     // non-null for copied files

    public ExportEntry(String path, byte[] bytes, File file) {
        this.path = path; this.bytes = bytes; this.file = file;
    }

    public static ExportEntry text(String path, String content) {
        return new ExportEntry(path, content.getBytes(Charset.forName("UTF-8")), null);
    }

    public static ExportEntry copy(String path, File src) {
        return new ExportEntry(path, null, src);
    }

    public boolean isText() { return bytes != null; }
}
