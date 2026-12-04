package com.chartmaker.core.util;

import java.util.Locale;

public final class Slug {
    private Slug() {}

    /** Mirrors Psych Engine's Paths.formatToSongPath: spaces -> '-', strip punctuation, lowercase. */
    public static String songPath(String s) {
        if (s == null) return "";
        String p = s.replace(' ', '-');
        p = p.replaceAll("[~&\\\\;:<>#]", "-");
        p = p.replaceAll("[.,'\"%?!]", "");
        return p.toLowerCase(Locale.ROOT);
    }

    /** Safe file/folder name: keeps letters, digits, '-', '_' and spaces collapsed to '-'. */
    public static String fileName(String s, String fallback) {
        if (s == null) return fallback;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isLetterOrDigit(c) || c == '-' || c == '_') sb.append(c);
            else if (c == ' ' || c == '.') sb.append('-');
        }
        String r = sb.toString().replaceAll("-{2,}", "-");
        r = r.replaceAll("^-+|-+$", "");
        return r.isEmpty() ? fallback : r;
    }

    public static String extension(String name) {
        if (name == null) return "";
        int i = name.lastIndexOf('.');
        return i < 0 ? "" : name.substring(i + 1).toLowerCase(Locale.ROOT);
    }
}
