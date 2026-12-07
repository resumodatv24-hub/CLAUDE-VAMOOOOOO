# Song spec for scripts/synth.py

A complete example is `example-song-spec.json` (150 BPM, A minor, ~1:45). Copy it and change
the melody; most of the musical quality comes from writing good motifs by hand.

```json
{
  "key": "power-up",               // folder name = formatToSongPath(title)
  "title": "Power Up",
  "bpm": 150,
  "root": 57,                      // MIDI note of scale degree 0 (57 = A3, 60 = C4, 62 = D4)
  "scale": "minor",                // major | minor | harmonic
  "prog": [[0,2,4],[5,7,9],[2,4,6],[6,8,10]],   // 4-bar loop of chords, as scale degrees
  "bass": "saw",                   // chip (soft) | saw | dist (heavy)
  "heavy": false,                  // heavier kick
  "motifs": {                      // 2-bar phrases: [start16th, length16ths, scaleDegree]
    "A": [[0,2,7],[2,2,7],[4,2,9], ...],
    "B": [...], "C": [...], "D": [...]
  },
  "form": [                        // [sectionType, who, motifs|bars, variation]
    ["intro", null, 8, 0],         // instrumental bars
    ["verse", "opp", "AB", 0],     // opponent sings motif A then B (4 bars)
    ["verse", "bf",  "AB", 0],     // player answers with the same melody
    ["chorus", "opp", "CD", 1],    // variation 1 = long notes split into two (busier)
    ["chorus", "bf",  "CD", 2],    // variation 2 = like 1, and the turn ends on the tonic
    ["break", null, 4, 0],         // camera goes to GF (gfSection), lead melody plays
    // ["break", "gf", "AB", 0]    // GF (or her replacement) sings A+B, the player presses the arrows
    ["outro", null, 4, 0]
  ]
}
```

Section types and what the arrangement does:
- `intro` — hats, kick from bar 3, pad, arp; the last 4 intro bars preview motif C as a lead.
- `verse`, `verse2` — kick/snare groove, 8th-note bass, pad.
- `chorus` — four-on-the-floor, claps, off-beat stabs, 16th arps, crash on entry.
- `overdrive` — chorus plus 16th hats, alarm siren on entry, distorted opponent voice.
- `break` — drums drop, pad + lead, snare roll and riser into the next section. With who `"gf"`
  the lead is left out and a higher voice sings the motifs into Voices-Player; the chart marks
  it gfSection + mustHitSection, so the GF character plays the sing animations.
- `transform` — glitch noises and siren (pair with `--transform-to` in make_charts.py).
- `outro` — crash, two more bars of groove, final hit.

Writing motifs that sound good:
- Degrees: 0 = root, 7 = root an octave up; keep the vocal line inside ~10 degrees.
- Put chord tones (the degrees of that bar's chord in `prog`) on beats 1 and 3 (16ths 0, 8, 16, 24).
- Mostly 8ths (length 2) with one or two long notes (4-8) per phrase: long notes become
  sustains, 16ths (length 1) only in hard/fast songs.
- Motif A/B for verses, C/D for the chorus. A turn of 4 bars = two motifs, so it stays in
  step with the 4-bar chord loop. For quick back-and-forth use opponent "C" then player "D".
- Length: 60-75 bars ≈ 1:40-2:10 at 120-175 BPM.

Voices: the player voice is a formant "beep/bop/skee" synth; the opponent voice is a
robotic pulse voice. To change timbre edit `voice_note()` in synth.py (`kind == 'robot'`
branch) — e.g. lower formant shift for a big monster, more vibrato for a singer.

The notes file (`.fnf-build/<key>.notes.json`, next to the mod folder) lists every sung
syllable; pass it to make_charts.py. Don't ship it inside the mod.
