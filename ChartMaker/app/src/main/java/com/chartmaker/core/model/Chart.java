package com.chartmaker.core.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * Engine-agnostic chart (the "internal format"). Exporters/importers translate to and from this model.
 * Notes are kept sorted by (time, data).
 */
public final class Chart {
    public String id = newId();

    // --- metadata
    public String songName = "Nova música";
    public String artist = "";
    /** Key used in file names / difficulty lists, e.g. "hard". */
    public String difficultyName = "normal";
    /** Numeric difficulty rating (stars). Exported where the engine has such a field. */
    public int difficultyRating = 1;

    public double bpm = 120;
    public double speed = 2.0;

    public String opponent = "dad";
    public String player = "bf";
    public String gf = "gf";
    public String stage = "stage";

    // --- audio (file names relative to the project's audio folder)
    public String instFile = "";
    public String voicesFile = "";
    /** Positive = audio starts later than the chart (same convention as Psych 1.0 / V-Slice). */
    public double audioOffsetMs = 0;
    /** Length of the loaded audio in ms (0 = unknown). Informational. */
    public double audioLengthMs = 0;

    public List<Section> sections = new ArrayList<Section>();
    public List<Note> notes = new ArrayList<Note>();

    /** Incremented by editing operations (lets views cache derived data). */
    public int revision = 0;

    public static String newId() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    public Chart() {
        sections.add(new Section(4, true));
    }

    public double msPerBeat() { return 60000.0 / bpm; }

    /** Start time (ms) of each section; array has sections.size()+1 entries (last = end of chart). */
    public double[] sectionStarts() {
        double mpb = msPerBeat();
        double[] st = new double[sections.size() + 1];
        double t = 0;
        for (int i = 0; i < sections.size(); i++) {
            st[i] = t;
            t += sections.get(i).beats * mpb;
        }
        st[sections.size()] = t;
        return st;
    }

    public double durationMs() { return sectionStarts()[sections.size()]; }

    /** Index of the section that contains time t (clamped to the valid range). */
    public int sectionIndexAt(double t) {
        double[] st = sectionStarts();
        int n = sections.size();
        if (t < 0 || n == 0) return 0;
        for (int i = 0; i < n; i++) if (t < st[i + 1]) return i;
        return n - 1;
    }

    public void sortNotes() { Collections.sort(notes); }

    /** Adds default sections until the whole note list and (if known) audio are covered. */
    public void ensureSections() {
        if (sections.isEmpty()) sections.add(new Section(4, true));
        double need = audioLengthMs;
        for (Note n : notes) need = Math.max(need, n.end());
        boolean lastSide = sections.get(sections.size() - 1).mustHit;
        int guard = 0;
        while (durationMs() <= need && guard++ < 5000) {
            sections.add(new Section(4, lastSide));
        }
    }

    public Chart copy(boolean newId) {
        Chart c = new Chart();
        c.id = newId ? newId() : id;
        c.songName = songName; c.artist = artist;
        c.difficultyName = difficultyName; c.difficultyRating = difficultyRating;
        c.bpm = bpm; c.speed = speed;
        c.opponent = opponent; c.player = player; c.gf = gf; c.stage = stage;
        c.instFile = instFile; c.voicesFile = voicesFile;
        c.audioOffsetMs = audioOffsetMs; c.audioLengthMs = audioLengthMs;
        c.sections = new ArrayList<Section>(sections);
        c.notes = new ArrayList<Note>(notes);
        c.revision = revision;
        return c;
    }
}
