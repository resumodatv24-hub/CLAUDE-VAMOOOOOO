package com.chartmaker.core.model;

/**
 * Immutable chart note. Instances are shared between undo snapshots, so they must never be mutated.
 *
 * data: 0..3 = player side (LEFT, DOWN, UP, RIGHT), 4..7 = opponent side.
 * time / length are in milliseconds of chart time. type is "" for the default note type.
 */
public final class Note implements Comparable<Note> {
    public static final int PLAYER = 0;
    public static final int OPPONENT = 1;

    public final double time;
    public final int data;
    public final double length;
    public final String type;

    public Note(double time, int data, double length, String type) {
        this.time = time;
        this.data = data;
        this.length = length < 0 ? 0 : length;
        this.type = type == null ? "" : type;
    }

    public Note(double time, int data) { this(time, data, 0, ""); }

    public int direction() { return data & 3; }
    /** 0 = player, 1 = opponent. */
    public int side() { return data >> 2; }
    public boolean isHold() { return length > 0; }
    public double end() { return time + length; }

    public Note withTime(double t) { return new Note(t, data, length, type); }
    public Note withData(int d) { return new Note(time, d, length, type); }
    public Note withLength(double l) { return new Note(time, data, l, type); }
    public Note withType(String t) { return new Note(time, data, length, t); }

    @Override
    public int compareTo(Note o) {
        if (time != o.time) return time < o.time ? -1 : 1;
        if (data != o.data) return data < o.data ? -1 : 1;
        return 0;
    }

    @Override
    public String toString() {
        return "Note(" + time + "ms, d=" + data + (length > 0 ? ", len=" + length : "") + (type.length() > 0 ? ", " + type : "") + ")";
    }
}
