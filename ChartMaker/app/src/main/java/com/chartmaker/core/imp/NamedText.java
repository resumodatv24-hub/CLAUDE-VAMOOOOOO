package com.chartmaker.core.imp;

/** A file selected for import: name plus its full text content. */
public final class NamedText {
    public final String name;
    public final String text;
    public NamedText(String name, String text) { this.name = name; this.text = text; }
}
