package com.chartmaker.core.model;

/** Immutable chart section: a slot of time measured in beats, with the side that is "in focus". */
public final class Section {
    public final double beats;
    /** true = the player's side is in focus (Psych "mustHitSection"). */
    public final boolean mustHit;
    /** Psych "gfSection" flag (preserved on import/export, not used by the editor grid). */
    public final boolean gf;
    /** Psych "altAnim" flag (preserved on import/export). */
    public final boolean altAnim;

    public Section(double beats, boolean mustHit, boolean gf, boolean altAnim) {
        this.beats = beats <= 0 ? 4 : beats;
        this.mustHit = mustHit;
        this.gf = gf;
        this.altAnim = altAnim;
    }

    public Section(double beats, boolean mustHit) { this(beats, mustHit, false, false); }

    public Section withBeats(double b) { return new Section(b, mustHit, gf, altAnim); }
    public Section withMustHit(boolean m) { return new Section(beats, m, gf, altAnim); }
    public Section withGf(boolean g) { return new Section(beats, mustHit, g, altAnim); }
    public Section withAlt(boolean a) { return new Section(beats, mustHit, gf, a); }

    public int steps() { return (int) Math.round(beats * 4); }
}
