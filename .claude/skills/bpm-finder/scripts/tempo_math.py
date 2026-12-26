#!/usr/bin/env python3
"""Tempo math: BPM from taps, note lengths in ms, bar length.

Usage: python tempo_math.py 120                 (a BPM)
       python tempo_math.py --taps 0 0.52 1.05  (tap times in seconds)
Prints the note-value table at the given BPM and at the whole-number BPM a DAW would use,
with every value labelled exactly (a 1/8 triplet is a third of a beat, a 1/4 triplet two thirds).
"""
import statistics
import sys

NOTES = [  # (label, beats)
    ("1/1 (whole)", 4), ("1/2", 2), ("1/4", 1), ("1/4 dotted", 1.5), ("1/4 triplet", 2 / 3),
    ("1/8", 0.5), ("1/8 dotted", 0.75), ("1/8 triplet", 1 / 3),
    ("1/16", 0.25), ("1/16 dotted", 0.375), ("1/16 triplet", 1 / 6), ("1/32", 0.125),
]


def from_taps(times):
    gaps = [b - a for a, b in zip(times, times[1:])]
    med = statistics.median(gaps)
    kept = [g for g in gaps if abs(g - med) <= 0.25 * med]  # drop missed or double taps
    dropped = len(gaps) - len(kept)
    avg = sum(kept) / len(kept)
    print(f"taps: {len(times)} · intervals used: {len(kept)}" + (f" ({dropped} outliers dropped)" if dropped else ""))
    print(f"average interval: {avg:.4f} s -> BPM = 60 / {avg:.4f} = {60 / avg:.1f}")
    return 60 / avg


def table(bpm):
    beat = 60000 / bpm
    print(f"\nAt {bpm:g} BPM (one beat = 60000 / {bpm:g} = {beat:.2f} ms):")
    for label, beats in NOTES:
        print(f"  {label:<14} {beat * beats:9.2f} ms")
    print(f"  one 4/4 bar     {4 * beat / 1000:9.3f} s")


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    if args[0] == "--taps":
        bpm = from_taps([float(x) for x in args[1:]])
    else:
        bpm = float(args[0])
    print(f"half-time: {bpm / 2:.1f} · double-time: {bpm * 2:.1f} (which one is right depends on the feel)")
    table(round(bpm, 1))
    if abs(bpm - round(bpm)) > 0.05:
        table(round(bpm))


if __name__ == "__main__":
    main()
