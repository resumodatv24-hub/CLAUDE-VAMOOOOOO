package com.chartmaker.core.edit;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Section;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;

/**
 * All edits of a chart go through this class so that every change is undoable.
 * Notes and sections are immutable, so a snapshot is just two small arrays of references.
 */
public final class ChartEditor {

    public interface Listener { void onChartChanged(); }

    private static final int MAX_UNDO = 100;
    public static final double DUP_EPSILON_MS = 0.5;

    private static final class State {
        final Note[] notes;
        final Section[] sections;
        final double bpm;
        State(Chart c) {
            notes = c.notes.toArray(new Note[c.notes.size()]);
            sections = c.sections.toArray(new Section[c.sections.size()]);
            bpm = c.bpm;
        }
    }

    public final Chart chart;
    private final ArrayList<State> undo = new ArrayList<State>();
    private final ArrayList<State> redo = new ArrayList<State>();
    private Listener listener;

    /** Clipboard shared by all editors: notes with time relative to the first note. */
    private static List<Note> clipboard = new ArrayList<Note>();

    public ChartEditor(Chart chart) {
        this.chart = chart;
        chart.sortNotes();
        chart.ensureSections();
    }

    public void setListener(Listener l) { listener = l; }

    // ------------------------------------------------------------------ undo / redo

    private void push() {
        undo.add(new State(chart));
        if (undo.size() > MAX_UNDO) undo.remove(0);
        redo.clear();
    }

    private void changed() {
        chart.revision++;
        if (listener != null) listener.onChartChanged();
    }

    private void restore(State s) {
        chart.notes = new ArrayList<Note>(java.util.Arrays.asList(s.notes));
        chart.sections = new ArrayList<Section>(java.util.Arrays.asList(s.sections));
        chart.bpm = s.bpm;
    }

    public boolean canUndo() { return !undo.isEmpty(); }
    public boolean canRedo() { return !redo.isEmpty(); }

    public boolean undo() {
        if (undo.isEmpty()) return false;
        redo.add(new State(chart));
        restore(undo.remove(undo.size() - 1));
        changed();
        return true;
    }

    public boolean redo() {
        if (redo.isEmpty()) return false;
        undo.add(new State(chart));
        restore(redo.remove(redo.size() - 1));
        changed();
        return true;
    }

    // ------------------------------------------------------------------ note queries

    public Note findNoteAt(int data, double time, double toleranceMs) {
        Note best = null;
        double bestD = toleranceMs;
        for (Note n : chart.notes) {
            if (n.time > time + toleranceMs) break;
            if (n.data != data) continue;
            double d = Math.abs(n.time - time);
            if (d <= bestD) { best = n; bestD = d; }
        }
        return best;
    }

    private boolean hasDuplicate(List<Note> list, Note n) {
        for (Note o : list) {
            if (o.data == n.data && Math.abs(o.time - n.time) < DUP_EPSILON_MS) return true;
        }
        return false;
    }

    private static double clean(double v) { return Math.rint(v * 1000.0) / 1000.0; }

    private Note normalize(Note n) {
        double t = Math.max(0, clean(n.time));
        int d = Math.max(0, Math.min(7, n.data));
        return new Note(t, d, clean(n.length), n.type);
    }

    // ------------------------------------------------------------------ note edits

    /** Adds a note; returns null when an equal note (same lane and time) already exists. */
    public Note addNote(double time, int data, double length, String type) {
        Note n = normalize(new Note(time, data, length, type));
        if (hasDuplicate(chart.notes, n)) return null;
        push();
        chart.notes.add(n);
        chart.sortNotes();
        chart.ensureSections();
        changed();
        return n;
    }

    public void removeNotes(Collection<Note> sel) {
        if (sel.isEmpty()) return;
        IdentityHashMap<Note, Boolean> set = identitySet(sel);
        push();
        ArrayList<Note> keep = new ArrayList<Note>(chart.notes.size());
        for (Note n : chart.notes) if (!set.containsKey(n)) keep.add(n);
        chart.notes = keep;
        changed();
    }

    private static IdentityHashMap<Note, Boolean> identitySet(Collection<Note> c) {
        IdentityHashMap<Note, Boolean> m = new IdentityHashMap<Note, Boolean>();
        for (Note n : c) m.put(n, Boolean.TRUE);
        return m;
    }

    /**
     * Replaces {@code old} notes by {@code neu} notes in a single undo step.
     * Replacement notes that would collide with an existing note (same lane/time) are skipped.
     * Returns the notes that were actually inserted.
     */
    public List<Note> replaceNotes(Collection<Note> old, Collection<Note> neu) {
        IdentityHashMap<Note, Boolean> set = identitySet(old);
        push();
        ArrayList<Note> keep = new ArrayList<Note>(chart.notes.size());
        for (Note n : chart.notes) if (!set.containsKey(n)) keep.add(n);
        ArrayList<Note> added = new ArrayList<Note>();
        for (Note raw : neu) {
            Note n = normalize(raw);
            if (hasDuplicate(keep, n)) continue;
            keep.add(n);
            added.add(n);
        }
        chart.notes = keep;
        chart.sortNotes();
        chart.ensureSections();
        changed();
        return added;
    }

    /** Inserts new notes (paste / duplicate). */
    public List<Note> insertNotes(Collection<Note> neu) {
        return replaceNotes(Collections.<Note>emptyList(), neu);
    }

    public List<Note> moveNotes(Collection<Note> sel, double dtMs, int dData) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(new Note(n.time + dtMs, n.data + dData, n.length, n.type));
        return replaceNotes(sel, neu);
    }

    public List<Note> duplicateNotes(Collection<Note> sel, double dtMs) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(new Note(n.time + dtMs, n.data, n.length, n.type));
        return insertNotes(neu);
    }

    public List<Note> setLength(Collection<Note> sel, double lengthMs) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(n.withLength(lengthMs));
        return replaceNotes(sel, neu);
    }

    public List<Note> addLength(Collection<Note> sel, double deltaMs) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(n.withLength(Math.max(0, n.length + deltaMs)));
        return replaceNotes(sel, neu);
    }

    public List<Note> setType(Collection<Note> sel, String type) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(n.withType(type));
        return replaceNotes(sel, neu);
    }

    /** Swaps player and opponent sides (data +4 mod 8). */
    public List<Note> swapSides(Collection<Note> sel) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(n.withData((n.data + 4) & 7));
        return replaceNotes(sel, neu);
    }

    /** Mirrors directions horizontally (LEFT<->RIGHT, DOWN<->UP) keeping the side. */
    public List<Note> mirrorDirections(Collection<Note> sel) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : sel) neu.add(n.withData((n.data & 4) | (3 - (n.data & 3))));
        return replaceNotes(sel, neu);
    }

    public int removeDuplicates() {
        ArrayList<Note> keep = new ArrayList<Note>();
        int removed = 0;
        for (Note n : chart.notes) {
            boolean dup = false;
            for (int i = keep.size() - 1; i >= 0; i--) {
                Note o = keep.get(i);
                if (n.time - o.time >= DUP_EPSILON_MS) break;
                if (o.data == n.data) { dup = true; break; }
            }
            if (dup) removed++; else keep.add(n);
        }
        if (removed > 0) {
            push();
            chart.notes = keep;
            changed();
        }
        return removed;
    }

    /**
     * Fixes notes that start inside a hold of the same lane by shortening the hold so it ends half a step
     * (1/32 of a beat at least) before the next note. Holds that would become shorter than {@code minHoldMs} turn into
     * normal notes. Returns how many holds were changed (one undo step).
     */
    public int fixNotesInsideHolds(double minHoldMs) {
        double gap = chart.msPerBeat() / 8;
        ArrayList<Note> out = new ArrayList<Note>(chart.notes);
        int changedCount = 0;
        int[] lastIdx = new int[8];
        java.util.Arrays.fill(lastIdx, -1);
        for (int i = 0; i < out.size(); i++) {
            Note n = out.get(i);
            if (n.data < 0 || n.data > 7) continue;
            int pi = lastIdx[n.data];
            if (pi >= 0) {
                Note p = out.get(pi);
                if (p.isHold() && n.time - p.time >= DUP_EPSILON_MS && n.time < p.end() - DUP_EPSILON_MS) {
                    double len = clean(n.time - p.time - gap);
                    if (len < minHoldMs) len = 0;
                    out.set(pi, p.withLength(len));
                    changedCount++;
                }
            }
            lastIdx[n.data] = i;
        }
        if (changedCount > 0) {
            push();
            chart.notes = out;
            changed();
        }
        return changedCount;
    }

    /** Turns holds shorter than {@code minHoldMs} into normal notes. Returns how many were changed (one undo step). */
    public int fixTinyHolds(double minHoldMs) {
        ArrayList<Note> out = new ArrayList<Note>(chart.notes.size());
        int n = 0;
        for (Note x : chart.notes) {
            if (x.isHold() && x.length < minHoldMs) { out.add(x.withLength(0)); n++; } else out.add(x);
        }
        if (n > 0) {
            push();
            chart.notes = out;
            changed();
        }
        return n;
    }

    /**
     * Copies the notes of section {@code idx} into the next section (same position inside the section), without
     * moving anything else. Positions already taken are skipped. When {@code swapSides} is true the copies go to the
     * other side (opponent ↔ player). A section is appended when idx is the last one. Returns the inserted notes.
     */
    public List<Note> copySectionToNext(int idx, boolean swapSides) {
        if (idx < 0 || idx >= chart.sections.size()) return new ArrayList<Note>();
        double[] st = chart.sectionStarts();
        double dt = st[idx + 1] - st[idx];
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : chart.notes) {
            if (n.time >= st[idx + 1]) break;
            if (n.time < st[idx]) continue;
            int d = swapSides ? (n.data ^ 4) : n.data;
            neu.add(new Note(n.time + dt, d, n.length, n.type));
        }
        push();
        if (idx == chart.sections.size() - 1) {
            Section last = chart.sections.get(idx);
            chart.sections.add(new Section(last.beats, last.mustHit));
        }
        ArrayList<Note> added = new ArrayList<Note>();
        for (Note x : neu) {
            Note nn = normalize(x);
            if (hasDuplicate(chart.notes, nn)) continue;
            chart.notes.add(nn);
            added.add(nn);
        }
        chart.sortNotes();
        chart.ensureSections();
        changed();
        return added;
    }

    // ------------------------------------------------------------------ clipboard

    public static void copyToClipboard(Collection<Note> sel) {
        ArrayList<Note> l = new ArrayList<Note>(sel);
        Collections.sort(l);
        clipboard = new ArrayList<Note>();
        if (l.isEmpty()) return;
        double t0 = l.get(0).time;
        for (Note n : l) clipboard.add(new Note(n.time - t0, n.data, n.length, n.type));
    }

    public static boolean clipboardEmpty() { return clipboard.isEmpty(); }
    public static int clipboardSize() { return clipboard.size(); }

    public List<Note> pasteClipboard(double atTime) {
        ArrayList<Note> neu = new ArrayList<Note>();
        for (Note n : clipboard) neu.add(new Note(atTime + n.time, n.data, n.length, n.type));
        return insertNotes(neu);
    }

    // ------------------------------------------------------------------ sections

    public List<Note> notesInRange(double fromMs, double toMs) {
        ArrayList<Note> r = new ArrayList<Note>();
        for (Note n : chart.notes) {
            if (n.time >= toMs) break;
            if (n.time >= fromMs) r.add(n);
        }
        return r;
    }

    /** Changes a section's settings WITHOUT moving notes (only the section boundaries move). */
    public void setSection(int idx, Section s) {
        if (idx < 0 || idx >= chart.sections.size()) return;
        push();
        chart.sections.set(idx, s);
        changed();
    }

    /** Inserts an empty section after idx; notes after it are shifted later (ripple). */
    public void insertSectionAfter(int idx) {
        if (idx < 0 || idx >= chart.sections.size()) idx = chart.sections.size() - 1;
        push();
        double[] st = chart.sectionStarts();
        Section ref = chart.sections.get(idx);
        Section neu = new Section(ref.beats, ref.mustHit);
        double dur = neu.beats * chart.msPerBeat();
        chart.sections.add(idx + 1, neu);
        shiftNotesFrom(st[idx + 1], dur);
        changed();
    }

    /** Duplicates section idx (settings and notes) right after it; later notes are shifted (ripple). */
    public void duplicateSection(int idx) {
        if (idx < 0 || idx >= chart.sections.size()) return;
        push();
        double[] st = chart.sectionStarts();
        Section ref = chart.sections.get(idx);
        double dur = ref.beats * chart.msPerBeat();
        ArrayList<Note> copies = new ArrayList<Note>();
        for (Note n : chart.notes) {
            if (n.time >= st[idx] && n.time < st[idx + 1]) copies.add(new Note(n.time + dur, n.data, n.length, n.type));
        }
        chart.sections.add(idx + 1, new Section(ref.beats, ref.mustHit, ref.gf, ref.altAnim));
        shiftNotesFrom(st[idx + 1], dur);
        chart.notes.addAll(copies);
        chart.sortNotes();
        changed();
    }

    /** Deletes a section and its notes; later notes move earlier (ripple). The last section cannot be deleted. */
    public boolean deleteSection(int idx) {
        if (chart.sections.size() <= 1 || idx < 0 || idx >= chart.sections.size()) return false;
        push();
        double[] st = chart.sectionStarts();
        double dur = st[idx + 1] - st[idx];
        ArrayList<Note> keep = new ArrayList<Note>();
        for (Note n : chart.notes) {
            if (n.time >= st[idx] && n.time < st[idx + 1]) continue;
            if (n.time >= st[idx + 1]) keep.add(n.withTime(clean(n.time - dur))); else keep.add(n);
        }
        chart.notes = keep;
        chart.sections.remove(idx);
        changed();
        return true;
    }

    private void shiftNotesFrom(double fromMs, double dt) {
        ArrayList<Note> out = new ArrayList<Note>(chart.notes.size());
        for (Note n : chart.notes) out.add(n.time >= fromMs ? n.withTime(clean(n.time + dt)) : n);
        chart.notes = out;
    }

    /** Appends empty sections at the end (no notes affected). */
    public void appendSection() {
        push();
        Section last = chart.sections.get(chart.sections.size() - 1);
        chart.sections.add(new Section(last.beats, last.mustHit));
        changed();
    }

    // ------------------------------------------------------------------ timing

    /** Changes the BPM. When rescale is true notes keep their beat position (their ms times are scaled). */
    public void setBpm(double newBpm, boolean rescale) {
        if (newBpm <= 0 || newBpm == chart.bpm) return;
        push();
        if (rescale) {
            double f = chart.bpm / newBpm;
            ArrayList<Note> out = new ArrayList<Note>(chart.notes.size());
            for (Note n : chart.notes) out.add(new Note(clean(n.time * f), n.data, clean(n.length * f), n.type));
            chart.notes = out;
        }
        chart.bpm = newBpm;
        chart.ensureSections();
        changed();
    }

    /** Snaps a time to the grid defined by divisions-per-beat. */
    public static double snap(double timeMs, double bpm, int divisionsPerBeat) {
        double step = 60000.0 / bpm / divisionsPerBeat;
        return Math.rint(timeMs / step) * step;
    }
}
