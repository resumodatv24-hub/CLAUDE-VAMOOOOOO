package com.chartmaker.core;

import com.chartmaker.core.edit.ChartEditor;
import com.chartmaker.core.export.*;
import com.chartmaker.core.imp.*;
import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.*;
import com.chartmaker.core.storage.*;
import com.chartmaker.core.validate.*;

import java.io.*;
import java.nio.charset.Charset;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Plain-Java test runner (no JUnit available offline). Exit code 1 when any check fails. */
public class CoreTests {
    static int pass = 0, fail = 0;
    static File resDir;

    static void check(boolean ok, String msg) {
        if (ok) { pass++; } else { fail++; System.out.println("  FAIL: " + msg); }
    }
    static void eq(Object a, Object b, String msg) {
        boolean ok = (a == null) ? b == null : a.equals(b);
        if (!ok) System.out.println("  expected <" + b + "> got <" + a + ">");
        check(ok, msg);
    }
    static void section(String s) { System.out.println("== " + s); }

    static String read(String name) throws IOException { return ProjectStore.readText(new File(resDir, name)); }

    public static void main(String[] args) throws Exception {
        resDir = new File(args.length > 0 ? args[0] : "app/src/test/resources/real");
        testJson();
        testEditor();
        testValidator();
        testStorage();
        testExportersSynthetic();
        testRealCodename();
        testRealVSlice();
        testPsychLaneSemantics();
        testImportErrors();
        testAutoFixes();
        testSampleProject();
        testAudio();
        testBufferedAudio();
        System.out.println("\nPASSED " + pass + "  FAILED " + fail);
        System.exit(fail == 0 ? 0 : 1);
    }

    // ---------------------------------------------------------------- helpers

    static Chart sample() {
        Chart c = new Chart();
        c.songName = "Test Song"; c.artist = "Me"; c.difficultyName = "hard"; c.difficultyRating = 3;
        c.bpm = 150; c.speed = 2.4; c.opponent = "dad"; c.player = "bf"; c.gf = "gf"; c.stage = "stage";
        c.sections.clear();
        c.sections.add(new Section(4, true));
        c.sections.add(new Section(4, false));
        c.sections.add(new Section(4, true, true, false));
        double step = 60000.0 / 150 / 4; // 100 ms
        c.notes.add(new Note(0, 0));
        c.notes.add(new Note(step * 2, 1, 0, ""));
        c.notes.add(new Note(step * 4, 2, 400, ""));
        c.notes.add(new Note(step * 4, 5, 0, "Alt Animation"));
        c.notes.add(new Note(step * 16 + 100, 3));          // section 1 (mustHit=false), player side
        c.notes.add(new Note(step * 16 + 200, 4 + 2, 300, "Hurt Note")); // opponent side in section 1
        c.notes.add(new Note(step * 32 + 33.333, 7));      // section 2
        c.sortNotes();
        c.ensureSections();
        return c;
    }

    static List<String> key(Chart c) {
        List<String> l = new ArrayList<String>();
        for (Note n : c.notes) l.add(String.format(Locale.US, "%.3f|%d|%.3f|%s", n.time, n.data, n.length, n.type));
        Collections.sort(l);
        return l;
    }

    static ImportResult importEntries(ExportResult r, String... namesContaining) throws Exception {
        List<NamedText> files = new ArrayList<NamedText>();
        for (ExportEntry e : r.entries) {
            if (!e.isText()) continue;
            files.add(new NamedText(e.path.substring(e.path.lastIndexOf('/') + 1), new String(e.bytes, Charset.forName("UTF-8"))));
        }
        return ImportService.importFiles(files);
    }

    // ---------------------------------------------------------------- tests

    static void testJson() throws Exception {
        section("Json");
        Object o = Json.parse("{\"a\":[1,2.5,\"x\\n\\u00e9\",true,null],\"b\":{\"c\":-3e2}}");
        Map<String, Object> m = Json.asObject(o);
        eq(Json.asArray(m.get("a")).get(0), Long.valueOf(1), "int parsed as long");
        eq(Json.num(Json.asArray(m.get("a")).get(1), 0), 2.5, "double parsed");
        eq(Json.str(Json.asArray(m.get("a")).get(2), ""), "x\né", "string escapes");
        eq(Json.num(Json.get(m.get("b"), "c"), 0), -300.0, "exponent");
        eq(Json.write(Json.arr(1.0, 600.0, 15.384615, 1e-7, "a\"b"), false), "[1,600,15.384615,0.0000001,\"a\\\"b\"]", "number/string formatting");
        Object re = Json.parse(Json.write(o, true));
        eq(Json.write(re, false), Json.write(o, false), "pretty round trip");
        try { Json.parse("{\"a\":}"); check(false, "should reject bad json"); } catch (Json.JsonException e) { check(true, "rejects bad json"); }
        try { Json.parse("[1,2] x"); check(false, "should reject trailing"); } catch (Json.JsonException e) { check(true, "rejects trailing text"); }
        try { Json.write(Double.NaN, false); check(false, "NaN"); } catch (IllegalArgumentException e) { check(true, "NaN refused"); }
    }

    static void testEditor() {
        section("ChartEditor");
        Chart c = new Chart();
        ChartEditor ed = new ChartEditor(c);
        Note a = ed.addNote(1000, 1, 0, "");
        check(a != null && c.notes.size() == 1, "add note");
        check(ed.addNote(1000.2, 1, 0, "") == null, "duplicate in same lane refused");
        check(ed.addNote(1000, 2, 0, "") != null, "same time other lane ok");
        ed.undo();
        eq(c.notes.size(), 1, "undo add");
        ed.redo();
        eq(c.notes.size(), 2, "redo add");
        Note b = ed.addNote(2000, 0, 0, "");
        List<Note> moved = ed.moveNotes(Arrays.asList(b), 250, 3);
        eq(moved.size(), 1, "move returns new note");
        eq(moved.get(0).time, 2250.0, "move time");
        eq(moved.get(0).data, 3, "move lane");
        ed.removeNotes(moved);
        eq(c.notes.size(), 2, "remove");
        ed.undo();
        eq(c.notes.size(), 3, "undo remove");
        // hold edit
        Note h = ed.addNote(3000, 1, 0, "");
        List<Note> hl = ed.setLength(Arrays.asList(h), 500);
        eq(hl.get(0).length, 500.0, "set hold length");
        eq(ed.addLength(hl, -9999).get(0).length, 0.0, "length never negative");
        // clipboard
        ChartEditor.copyToClipboard(Arrays.asList(c.notes.get(0), c.notes.get(1)));
        int before = c.notes.size();
        List<Note> pasted = ed.pasteClipboard(10000);
        eq(pasted.size(), 2, "paste count");
        eq(c.notes.size(), before + 2, "paste adds notes");
        // mirror / swap
        Note l = ed.addNote(20000, 0, 0, "");
        eq(ed.mirrorDirections(Arrays.asList(l)).get(0).data, 3, "mirror L->R");
        Note p = ed.addNote(21000, 1, 0, "");
        eq(ed.swapSides(Arrays.asList(p)).get(0).data, 5, "swap sides");
        // sections
        Chart c2 = new Chart(); c2.bpm = 120; // 2000 ms per section
        ChartEditor e2 = new ChartEditor(c2);
        e2.addNote(100, 0, 0, ""); e2.addNote(2100, 1, 0, ""); e2.addNote(4100, 2, 0, "");
        check(c2.sections.size() >= 3, "sections auto-extend to cover notes (" + c2.sections.size() + ")");
        int n0 = c2.sections.size();
        e2.duplicateSection(0);
        eq(c2.sections.size(), n0 + 1, "duplicate section adds one");
        eq(c2.notes.size(), 4, "duplicate section copies notes");
        eq(c2.notes.get(1).time, 2100.0, "copy placed in following slot");
        eq(c2.notes.get(2).time, 4100.0, "later notes shifted by section length");
        e2.deleteSection(0);
        eq(c2.notes.size(), 3, "delete section removes its notes");
        eq(c2.notes.get(0).time, 100.0, "delete section ripples back (copy moves to slot 0)");
        e2.undo(); e2.undo();
        eq(c2.sections.size(), n0, "undo section edits");
        // bpm
        Chart c3 = new Chart(); c3.bpm = 100;
        ChartEditor e3 = new ChartEditor(c3);
        e3.addNote(600, 0, 0, "");
        e3.setBpm(200, true);
        eq(c3.notes.get(0).time, 300.0, "bpm rescale keeps beat position");
        e3.setBpm(100, false);
        eq(c3.notes.get(0).time, 300.0, "bpm change without rescale keeps ms");
        e3.undo();
        eq(c3.bpm, 200.0, "undo bpm");
        check(!e3.deleteSection(0) || c3.sections.size() >= 1, "never zero sections");
        eq(ChartEditor.snap(130, 120, 4), 125.0, "snap");
    }

    static void testValidator() {
        section("Validator");
        Chart c = sample();
        List<Issue> l = ChartValidator.validate(c);
        check(!ChartValidator.hasError(l), "sample chart has no errors: " + l);
        Chart d = sample();
        d.notes.add(new Note(0, 0));
        d.notes.add(new Note(10100, 0, 0, ""));
        List<Issue> l2 = ChartValidator.validate(d);
        boolean dup = false; for (Issue i : l2) if ("dup".equals(i.code)) dup = true;
        check(dup, "detects duplicates");
        Chart e = sample();
        e.notes.add(new Note(50, 2, 0, ""));   // inside hold of note (400,2) at 400? no: hold at step*4=400..800 lane 2
        e.notes.add(new Note(500, 2, 0, ""));  // inside hold
        boolean ov = false; for (Issue i : ChartValidator.validate(e)) if ("overlap".equals(i.code)) ov = true;
        check(ov, "detects note inside hold");
        Chart f = sample(); f.bpm = 0;
        check(ChartValidator.hasError(ChartValidator.validate(f)), "bpm 0 is an error");
        Chart g = sample(); g.notes.add(new Note(999999, 0));
        boolean out = false; for (Issue i : ChartValidator.validate(g)) if ("outside".equals(i.code)) out = true;
        check(out, "detects note outside sections");
        ChartEditor ed = new ChartEditor(d);
        check(ed.removeDuplicates() >= 1, "removeDuplicates");
    }

    static void testAutoFixes() throws Exception {
        section("Auto fixes and section copy");
        Chart c = new Chart();
        c.bpm = 120; // 500 ms per beat, half step = 62.5 ms
        c.notes.add(new Note(0, 0, 1000, ""));
        c.notes.add(new Note(500, 0));            // inside the hold above
        c.notes.add(new Note(2000, 1, 100, ""));
        c.notes.add(new Note(2050, 1));           // inside -> hold would be < 30 ms → normal note
        c.notes.add(new Note(3000, 2, 20, ""));   // tiny hold
        c.notes.add(new Note(4000, 3, 500, ""));  // fine
        ChartEditor ed = new ChartEditor(c);
        int fixed = ed.fixNotesInsideHolds(30);
        eq(fixed, 2, "two holds had notes inside");
        eq(c.notes.get(0).length, 437.5, "hold shortened to half a step before the next note");
        boolean anyInside = false;
        for (Issue i : ChartValidator.validate(c)) if ("overlap".equals(i.code)) anyInside = true;
        check(!anyInside, "no 'note inside hold' after fix");
        Note n2000 = ed.findNoteAt(1, 2000, 0.1);
        eq(n2000.length, 0.0, "too-short result becomes a normal note");
        int tiny = ed.fixTinyHolds(30);
        eq(tiny, 1, "one tiny hold fixed");
        eq(ed.findNoteAt(2, 3000, 0.1).length, 0.0, "tiny hold removed");
        eq(ed.findNoteAt(3, 4000, 0.1).length, 500.0, "normal hold untouched");
        check(ed.undo() && ed.findNoteAt(2, 3000, 0.1).length == 20.0, "tiny-hold fix is undoable");
        eq(ed.fixNotesInsideHolds(30), 0, "nothing left to fix");

        Chart d = new Chart();
        d.bpm = 120;
        d.sections.clear();
        d.sections.add(new Section(4, false));
        d.sections.add(new Section(4, true));
        d.notes.add(new Note(0, 4));
        d.notes.add(new Note(250, 5, 300, "Hey!"));
        d.notes.add(new Note(2000, 0)); // already in section 2
        ChartEditor e2 = new ChartEditor(d);
        List<Note> copied = e2.copySectionToNext(0, false);
        eq(copied.size(), 2, "section copy inserts both notes");
        check(e2.findNoteAt(4, 2000, 0.1) != null && e2.findNoteAt(5, 2250, 0.1) != null, "copies land one section later");
        eq(e2.findNoteAt(5, 2250, 0.1).type, "Hey!", "copy keeps the note type");
        check(e2.findNoteAt(0, 2000, 0.1) != null, "existing notes of the target are kept");
        int before = d.notes.size();
        eq(e2.copySectionToNext(0, false).size(), 0, "copying again skips taken positions");
        eq(d.notes.size(), before, "no duplicates");
        List<Note> swapped = e2.copySectionToNext(1, true);
        eq(d.sections.size(), 3, "copying the last section appends one");
        check(e2.findNoteAt(4, 4000, 0.1) != null && e2.findNoteAt(0, 4000, 0.1) != null, "swap sides: player↔opponent");
        eq(swapped.size(), 3, "three notes copied from section 2");
    }

    // ---------------------------------------------------------------- audio engine (pure Java parts)

    /** WAV (mono 16-bit) with a 0.9 rectangular pulse of 30 samples at every beat. */
    static File pulseWav(File f, int rate, double bpm, double seconds) throws IOException {
        int n = (int) (rate * seconds);
        float[] pcm = new float[n];
        double mpb = 60.0 / bpm;
        for (int b = 0; ; b++) {
            int at = (int) Math.round(b * mpb * rate);
            if (at >= n) break;
            for (int i = 0; i < 30 && at + i < n; i++) pcm[at + i] = 0.9f;
        }
        FileOutputStream o = new FileOutputStream(f);
        java.lang.reflect.Method w;
        try {
            w = com.chartmaker.core.sample.SampleProject.class.getDeclaredMethod("writeWavRate", OutputStream.class, float[].class, int.class);
        } catch (NoSuchMethodException e) { throw new IOException(e); }
        try { w.setAccessible(true); w.invoke(null, o, pcm, rate); } catch (Exception e) { throw new IOException(e); }
        o.close();
        return f;
    }

    /** Renders and returns the chart times (via mixer.chartAt) of every pulse onset in the output. */
    static List<Double> onsets(com.chartmaker.core.audio.Mixer m, double seconds, int chunk, float[] speedsAtSec, double threshold) throws IOException {
        List<Double> out = new ArrayList<Double>();
        float[] buf = new float[2 * chunk];
        boolean high = false;
        int quiet = 0, rearm = m.outRate / 50; // re-arm after 20 ms of silence (ticks are sine bursts)
        long frame = 0;
        long total = (long) (seconds * m.outRate);
        while (frame < total) {
            if (speedsAtSec != null) {
                int sec = (int) (frame / m.outRate);
                for (int i = 0; i + 1 < speedsAtSec.length; i += 2) if (sec >= speedsAtSec[i]) m.setSpeed(speedsAtSec[i + 1]);
            }
            m.renderFloat(buf, chunk);
            for (int i = 0; i < chunk; i++) {
                float v = Math.abs(buf[2 * i]);
                if (!high && v > threshold) {
                    // sub-frame onset by linear interpolation of the crossing
                    float prev = i > 0 ? Math.abs(buf[2 * i - 2]) : 0;
                    double frac = (v - prev) > 0 ? (threshold - prev) / (v - prev) : 0;
                    out.add(m.chartAt(frame + i - 1 + frac));
                    high = true;
                    quiet = 0;
                } else if (high) {
                    if (v < 0.03) { if (++quiet >= rearm) high = false; } else quiet = 0;
                }
            }
            frame += chunk;
        }
        return out;
    }

    static double maxErr(List<Double> got, double first, double mpb) {
        double worst = 0;
        for (double t : got) {
            double k = Math.rint((t - first) / mpb);
            worst = Math.max(worst, Math.abs(t - (first + k * mpb)));
        }
        return worst;
    }

    static void testAudio() throws Exception {
        section("Audio engine: mixer, clock, calibration (simulated device)");
        File tmp = java.nio.file.Files.createTempDirectory("cmaudio").toFile();
        double bpm = 137;
        double mpb = 60000.0 / bpm;
        File inst = pulseWav(new File(tmp, "inst.wav"), 44100, bpm, 200);
        File voc = pulseWav(new File(tmp, "voc.wav"), 48000, bpm, 200);
        com.chartmaker.core.audio.WavSource ws = com.chartmaker.core.audio.WavSource.open(inst);
        check(ws != null && ws.sampleRate() == 44100 && ws.lengthFrames() == 44100L * 200, "WAV reader");
        ws.close();
        check(com.chartmaker.core.audio.WavSource.open(new File(resDir, "cn-hard.json")) == null, "non-WAV rejected");

        double offset = 37.3;
        for (int which = 0; which < 2; which++) {
            com.chartmaker.core.audio.Mixer m = new com.chartmaker.core.audio.Mixer(48000);
            m.setSources(com.chartmaker.core.audio.WavSource.open(inst), com.chartmaker.core.audio.WavSource.open(voc));
            m.setOffsetMs(offset);
            m.setVolumes(which == 0 ? 1 : 0, which == 0 ? 0 : 1, 0);
            m.start(-500);
            List<Double> on = onsets(m, 30, 960, null, 0.45);
            check(on.size() >= 60, (which == 0 ? "inst" : "voices") + " pulses found: " + on.size());
            eq(Math.abs(on.get(0) - offset) < 0.05, true, (which == 0 ? "inst" : "voices") + " first beat at chart time = offset (" + on.get(0) + ")");
            double e = maxErr(on, offset, mpb);
            System.out.println(String.format(Locale.US, "  %s 44.1k/48k → 48k, offset %.1f ms: max error %.4f ms over %d beats", which == 0 ? "Inst" : "Voices", offset, e, on.size()));
            check(e < 0.05, "no timing error (" + e + " ms)");
        }
        // Inst vs Voices, mixed together, after seeking into the middle
        com.chartmaker.core.audio.Mixer both = new com.chartmaker.core.audio.Mixer(48000);
        both.setSources(com.chartmaker.core.audio.WavSource.open(inst), com.chartmaker.core.audio.WavSource.open(voc));
        both.setOffsetMs(-12.5);
        both.setVolumes(0.5f, 0, 0);
        both.start(61234.5);
        List<Double> a = onsets(both, 10, 512, null, 0.2);
        both.setVolumes(0, 0.5f, 0);
        both.start(61234.5);
        List<Double> b = onsets(both, 10, 512, null, 0.2);
        double diff = 0;
        for (int i = 0; i < Math.min(a.size(), b.size()); i++) diff = Math.max(diff, Math.abs(a.get(i) - b.get(i)));
        System.out.println(String.format(Locale.US, "  Inst vs Voices after a seek to 61.2 s: max difference %.4f ms", diff));
        check(a.size() > 10 && a.size() == b.size() && diff < 0.05, "Inst and Voices sample-locked (" + diff + " ms)");

        // speed changes: 3+ minutes of media time, no drift
        com.chartmaker.core.audio.Mixer sp = new com.chartmaker.core.audio.Mixer(48000);
        sp.setSources(com.chartmaker.core.audio.WavSource.open(inst), null);
        sp.setOffsetMs(offset);
        sp.setVolumes(1, 0, 0);
        sp.start(0);
        List<Double> s3 = onsets(sp, 175, 1024, new float[]{0, 1f, 10, 0.5f, 30, 1.25f, 60, 0.75f, 80, 1.5f, 120, 1f}, 0.45);
        double last = s3.get(s3.size() - 1);
        double e3 = maxErr(s3, offset, mpb);
        System.out.println(String.format(Locale.US, "  Speed 1→0.5→1.25→0.75→1.5→1x, %.1f s of music: %d beats, max error %.4f ms", last / 1000, s3.size(), e3));
        check(last > 180000 && e3 < 0.1, "no drift after speed changes (" + e3 + " ms at " + last + " ms)");

        // hit ticks land on the note times
        com.chartmaker.core.audio.Mixer hm = new com.chartmaker.core.audio.Mixer(44100);
        hm.setHits(new double[]{100, 100, 612.5, 1000, 1801.25});
        hm.setHitsEnabled(true);
        hm.setVolumes(1, 1, 1);
        hm.start(50);
        List<Double> ticks = onsets(hm, 2, 333, null, 0.04);
        eq(ticks.size(), 4, "one tick per distinct note time");
        double te = 0;
        double[] want = {100, 612.5, 1000, 1801.25};
        for (int i = 0; i < Math.min(4, ticks.size()); i++) te = Math.max(te, Math.abs(ticks.get(i) - want[i]));
        System.out.println(String.format(Locale.US, "  Hit sounds: max distance from the note time %.3f ms (attack ramp 1.5 ms)", te));
        check(te < 1.0, "hit ticks on time (" + te + " ms)");
        hm.setSpeed(0.5f);
        hm.start(950);
        List<Double> ticksSlow = onsets(hm, 3, 500, null, 0.04);
        check(ticksSlow.size() == 2 && Math.abs(ticksSlow.get(0) - 1000) < 0.6 && Math.abs(ticksSlow.get(1) - 1801.25) < 0.6, "hit ticks on time at 0.5x");

        // simulated device: buffer, startup delay, output latency, coarse noisy timestamps
        simulateDevice(48000, 60, 90, 1f);
        simulateDevice(44100, 180, 40, 0.75f);  // e.g. Bluetooth-like latency, slower playback

        // calibration math
        java.util.Random r = new java.util.Random(5);
        double[] clicks = new double[24];
        for (int i = 0; i < clicks.length; i++) clicks[i] = 1000 + i * 600;
        double[] taps = new double[22];
        for (int i = 0; i < taps.length; i++) taps[i] = clicks[i + 1] + 85 + (r.nextDouble() * 2 - 1) * 12;
        taps[5] += 200; taps[11] -= 140; // two sloppy taps
        com.chartmaker.core.audio.Calibration.Result cr = com.chartmaker.core.audio.Calibration.tapDelay(clicks, taps);
        System.out.println(String.format(Locale.US, "  Calibration: true delay 85 ms ± 12, estimated %.1f ms (spread %.1f, %d/%d taps used)", cr.meanMs, cr.spreadMs, cr.used, cr.total));
        check(Math.abs(cr.meanMs - 85) < 4 && cr.reliable(), "tap delay estimate");
        double[] tt = new double[16];
        double per = 60000.0 / 128;
        int k = 0;
        for (int i = 0; i < 17; i++) { if (i == 7) continue; tt[k++] = 2345 + i * per + (r.nextDouble() * 2 - 1) * 8; }
        com.chartmaker.core.audio.Calibration.Tempo tp = com.chartmaker.core.audio.Calibration.tempo(tt);
        System.out.println(String.format(Locale.US, "  Tap tempo: 128 BPM with ±8 ms jitter and a skipped beat → %.2f BPM", tp.bpm));
        check(tp != null && Math.abs(tp.bpm - 128) < 0.4, "tap tempo bpm");
        double off = com.chartmaker.core.audio.Calibration.offsetForPhase(2345, 128);
        check(Math.abs(((2345 + off) % per + per) % per) < 0.2 || Math.abs(((2345 + off) % per + per) % per - per) < 0.2, "offset from tap phase puts the beat on the grid");
    }

    /**
     * Simulates a device: the app writes chunks into a buffer of 4096 frames; the device starts consuming
     * startupMs after play() and presents each frame latencyMs after consuming it. Timestamps arrive every ~10 ms,
     * quantized to 240-frame periods, with ±1 ms nanoTime noise. The editor reads the smoothed clock at 60 fps.
     */
    static void simulateDevice(int rate, double latencyMs, double startupMs, float speed) throws Exception {
        com.chartmaker.core.audio.Mixer m = new com.chartmaker.core.audio.Mixer(rate);
        m.setSpeed(speed);
        m.start(1000);
        com.chartmaker.core.audio.PlaybackClock clk = new com.chartmaker.core.audio.PlaybackClock(rate);
        java.util.Random r = new java.util.Random(11);
        long ns = 1_000_000_000L;
        long t0 = 5 * ns;
        long written = 0;
        int cap = 4096, chunk = 480;
        short[] buf = new short[2 * chunk];
        double worst = 0, worstJump = 0, prevShown = Double.NaN;
        long prevNow = 0;
        int frames = 0;
        boolean monotonic = true;
        for (long now = t0; now < t0 + 200L * ns; now += ns / 60) {
            double consumed = Math.max(0, (now - t0) / 1e9 - startupMs / 1000.0) * rate;
            // keep the buffer full
            while (written - consumed < cap - chunk) { m.render(buf, chunk); written += chunk; }
            clk.setWritten(written);
            if (consumed > 0) clk.onHead((long) consumed, now);
            // timestamp: last mixer period presented, reported with a little noise
            double presented = consumed - latencyMs / 1000.0 * rate;
            if (presented > 0 && r.nextInt(3) > 0) {
                long q = (long) (presented / 240) * 240;
                long when = now - (long) ((presented - q) / rate * 1e9) + (long) ((r.nextDouble() * 2 - 1) * 1e6);
                clk.onTimestamp(q, when);
            }
            double heardTrue = Math.max(0, presented);
            double shown = clk.smoothFrameAt(now);
            if (heardTrue > rate * 0.3) { // after the first 300 ms of sound
                double errMs = Math.abs(m.chartAt(shown) - m.chartAt(heardTrue));
                worst = Math.max(worst, errMs);
                if (!Double.isNaN(prevShown)) {
                    double expect = (now - prevNow) / 1e9 * rate;
                    worstJump = Math.max(worstJump, Math.abs((shown - prevShown) - expect) * 1000.0 / rate);
                    if (shown < prevShown) monotonic = false;
                }
                frames++;
                prevShown = shown;
                prevNow = now;
            }
        }
        System.out.println(String.format(Locale.US, "  Simulated device %d Hz, latency %.0f ms, speed %.2fx, 200 s: clock error max %.2f ms, largest frame-to-frame correction %.2f ms",
                rate, latencyMs, speed, worst, worstJump));
        check(frames > 1000 && worst < 3.0, "clock follows the heard audio (" + worst + " ms)");
        check(worstJump < 2.0 && monotonic, "no visible jumps (" + worstJump + " ms)");
    }

    /** Test source: frame f has value (f % 1000) / 1000 on both channels; can block or fail on demand. */
    static final class FakeSource implements com.chartmaker.core.audio.PcmSource {
        final int rate; final long len;
        long pos; volatile int seeks; volatile long blockAtFrame = -1, blockMs; volatile long failFrom = -1;
        FakeSource(int rate, long len) { this.rate = rate; this.len = len; }
        public int sampleRate() { return rate; }
        public long lengthFrames() { return len; }
        public void seek(long f) throws IOException { seeks++; if (failFrom >= 0 && f >= failFrom) throw new IOException("seek broken"); pos = f; }
        public int read(float[] out, int off, int frames) throws IOException {
            if (failFrom >= 0 && pos >= failFrom) throw new IOException("decoder broken");
            if (blockAtFrame >= 0 && pos >= blockAtFrame) {
                blockAtFrame = -1;
                try { Thread.sleep(blockMs); } catch (InterruptedException ignored) { }
            }
            int n = (int) Math.max(0, Math.min(frames, len - pos));
            for (int i = 0; i < n; i++) { float v = ((pos + i) % 1000) / 1000f; out[off + 2 * i] = v; out[off + 2 * i + 1] = v; }
            pos += n;
            return n;
        }
        public void close() { }
    }

    static void testBufferedAudio() throws Exception {
        section("Audio decoding off the audio thread (BufferedSource)");
        File tmp = java.nio.file.Files.createTempDirectory("cmbuf").toFile();
        File inst = pulseWav(new File(tmp, "inst.wav"), 44100, 137, 40);

        // 1. same output as reading the file directly (when the decoder keeps up)
        com.chartmaker.core.audio.Mixer direct = new com.chartmaker.core.audio.Mixer(48000);
        com.chartmaker.core.audio.Mixer async = new com.chartmaker.core.audio.Mixer(48000);
        com.chartmaker.core.audio.BufferedSource bs = new com.chartmaker.core.audio.BufferedSource(com.chartmaker.core.audio.WavSource.open(inst), "Inst", null, null);
        direct.setSources(com.chartmaker.core.audio.WavSource.open(inst), null);
        async.setSources(bs, null);
        for (com.chartmaker.core.audio.Mixer m : new com.chartmaker.core.audio.Mixer[]{direct, async}) { m.setOffsetMs(23.4); m.setVolumes(1, 0, 0); m.setSpeed(1.25f); m.start(12345.6); }
        check(async.prepare(3000), "decoder ready at the start position");
        int chunk = 480;
        float[] a = new float[2 * chunk], b = new float[2 * chunk];
        double diff = 0;
        for (int k = 0; k < 48000 * 20 / chunk; k++) {
            bs.awaitData(4096, System.nanoTime() + 2_000_000_000L);
            direct.renderFloat(a, chunk);
            async.renderFloat(b, chunk);
            for (int i = 0; i < 2 * chunk; i++) diff = Math.max(diff, Math.abs(a[i] - b[i]));
        }
        System.out.println(String.format(Locale.US, "  20 s at 1.25x from 12.3 s: largest difference to the direct path %.2e", diff));
        check(diff < 1e-6, "buffered output identical to direct decoding (" + diff + ")");

        // read(out, off, n): off is a float index (the mixer passes 2 × frames); the 1.1.0 decoder took it as frames,
        // so every read after the first wrote past the data and crashed the audio thread with MP3/OGG files
        com.chartmaker.core.audio.BufferedSource ob = new com.chartmaker.core.audio.BufferedSource(new FakeSource(44100, 44100L * 10), "x", null, null);
        ob.seek(500);
        ob.awaitData(300, System.nanoTime() + 2_000_000_000L);
        float[] o2 = new float[2 * 400];
        java.util.Arrays.fill(o2, -1f);
        int got = ob.read(o2, 2 * 100, 300);
        boolean offOk = got == 300 && o2[199] == -1f && o2[200] == 0.5f && o2[201] == 0.5f && Math.abs(o2[2 * 399] - 0.799f) < 1e-6;
        check(offOk, "read offset is an index into the array (frame i → out[off + 2i])");
        ob.close();
        com.chartmaker.core.audio.WavSource wo = com.chartmaker.core.audio.WavSource.open(inst);
        float[] w1 = new float[2 * 64], w2 = new float[2 * 96];
        wo.seek(1000); wo.read(w1, 0, 64);
        wo.seek(1000); wo.read(w2, 2 * 32, 64);
        boolean wavOff = true;
        for (int i = 0; i < 128; i++) if (w1[i] != w2[64 + i]) wavOff = false;
        check(wavOff, "WavSource follows the same offset rule");
        wo.close();

        // 2. a decoder that blocks for 3 s: rendering and start() never wait for it
        FakeSource slow = new FakeSource(44100, 44100L * 600);
        com.chartmaker.core.audio.BufferedSource sbs = new com.chartmaker.core.audio.BufferedSource(slow, "Inst", null, null);
        com.chartmaker.core.audio.Mixer sm = new com.chartmaker.core.audio.Mixer(48000);
        sm.setSources(sbs, null);
        sm.setVolumes(1, 0, 0);
        sm.start(0);
        check(sm.prepare(2000), "slow source ready at start");
        slow.blockMs = 3000;
        slow.blockAtFrame = 44100L * 3;
        long worst = 0, t0 = System.nanoTime();
        float[] buf = new float[2 * 240];
        int silentBlocks = 0;
        while (System.nanoTime() - t0 < 2_500_000_000L) {
            long s0 = System.nanoTime();
            sm.renderFloat(buf, 240);
            worst = Math.max(worst, System.nanoTime() - s0);
            boolean silent = true;
            for (int i = 0; i < 480; i++) if (buf[i] != 0) { silent = false; break; }
            if (silent) silentBlocks++;
            Thread.sleep(1);
        }
        long s1 = System.nanoTime();
        sm.start(1000);
        long startNs = System.nanoTime() - s1;
        System.out.println(String.format(Locale.US, "  Decoder blocked 3 s: slowest render %.2f ms, start() %.2f ms, %d silent 5 ms blocks", worst / 1e6, startNs / 1e6, silentBlocks));
        check(worst < 30_000_000L, "render never waits for a blocked decoder (" + worst / 1e6 + " ms)");
        check(startNs < 30_000_000L, "start() never waits for a blocked decoder");
        check(silentBlocks > 0, "missing audio plays as silence");
        check(sm.prepare(5000), "recovers after the decoder unblocks");
        sm.renderFloat(buf, 240);
        float want = (Math.round(1000 * 44100 / 1000.0) % 1000) / 1000f;
        check(Math.abs(buf[0] - want) < 0.01, "audio at the new position after the block (" + buf[0] + " vs " + want + ")");

        // 3. a decoder that fails for good: retried, reported once, then silence; the mixer keeps going
        FakeSource bad = new FakeSource(44100, 44100L * 60);
        bad.failFrom = 44100L * 2;
        final int[] reports = {0};
        com.chartmaker.core.audio.BufferedSource fbs = new com.chartmaker.core.audio.BufferedSource(bad, "Voices", new com.chartmaker.core.audio.BufferedSource.Listener() {
            public void onDecodeFailure(String name, Throwable e) { synchronized (reports) { reports[0]++; } }
        }, null);
        com.chartmaker.core.audio.Mixer fm = new com.chartmaker.core.audio.Mixer(44100);
        fm.setSources(null, fbs);
        fm.setVolumes(0, 1, 0);
        fm.start(1500);
        fm.prepare(2000);
        boolean threw = false;
        int nonSilentAfter = 0;
        long end = System.nanoTime() + 1_500_000_000L;
        long frames = 0;
        while (System.nanoTime() < end) {
            try { fm.renderFloat(buf, 240); } catch (Throwable e) { threw = true; }
            frames += 240;
            if (frames > 44100L) for (int i = 0; i < 480; i++) if (buf[i] != 0) { nonSilentAfter++; break; }
            Thread.sleep(2);
        }
        check(!threw, "a failing decoder never throws into the audio thread");
        eq(reports[0], 1, "decoder failure reported once");
        check(fbs.ended(), "failed source counts as ended (silence)");
        eq(nonSilentAfter, 0, "silence after the failure point");

        // 4. a failing direct source (no buffering): the mixer swallows the error as silence
        FakeSource bad2 = new FakeSource(48000, 48000L * 60);
        bad2.failFrom = 0;
        com.chartmaker.core.audio.Mixer dm = new com.chartmaker.core.audio.Mixer(48000);
        dm.setSources(bad2, null);
        dm.setVolumes(1, 0, 0);
        dm.start(0);
        threw = false;
        try { for (int k = 0; k < 10; k++) dm.renderFloat(buf, 240); } catch (Throwable e) { threw = true; }
        check(!threw && dm.trackErrors() == 10, "direct source errors become silence (" + dm.trackErrors() + ")");

        // 5. small forward jumps while the decoder is busy don't restart it (no seek storm)
        FakeSource cnt = new FakeSource(44100, 44100L * 600);
        com.chartmaker.core.audio.BufferedSource cbs = new com.chartmaker.core.audio.BufferedSource(cnt, "Inst", null, null);
        cbs.awaitData(1, System.nanoTime() + 2_000_000_000L);
        cnt.blockMs = 200;
        cnt.blockAtFrame = 100000;
        cbs.seek(100000);
        int seeksBefore;
        Thread.sleep(20);
        seeksBefore = cnt.seeks;
        for (int k = 1; k <= 20; k++) cbs.seek(100000 + k * 220);
        check(cbs.awaitData(100, System.nanoTime() + 3_000_000_000L), "data after small jumps");
        float[] one = new float[2];
        cbs.read(one, 0, 1);
        eq(cnt.seeks, seeksBefore, "no extra decoder seeks for small forward jumps");
        check(Math.abs(one[0] - ((100000 + 20 * 220) % 1000) / 1000f) < 1e-6, "data starts exactly at the last jump target");
        cbs.close();
    }

    static void testSampleProject() throws Exception {
        section("Sample project");
        Chart c = com.chartmaker.core.sample.SampleProject.chart();
        check(c.notes.size() >= 40, "sample chart has notes: " + c.notes.size());
        check(!ChartValidator.hasError(ChartValidator.validate(c)), "sample chart has no errors");
        int warnings = ChartValidator.count(ChartValidator.validate(c), Issue.Severity.WARNING);
        eq(warnings, 0, "sample chart has no warnings");
        boolean opp = false, ply = false, hold = false;
        for (Note n : c.notes) { if (n.side() == 1) opp = true; else ply = true; if (n.isHold()) hold = true; }
        check(opp && ply && hold, "both sides and holds in the sample");
        // every note sits in a section whose focus matches its side
        double[] st = c.sectionStarts();
        boolean focusOk = true;
        for (Note n : c.notes) if (c.sections.get(c.sectionIndexAt(n.time)).mustHit != (n.side() == 0)) focusOk = false;
        check(focusOk, "section focus follows the singer");
        File tmp = java.nio.file.Files.createTempDirectory("cmsample").toFile();
        ProjectStore st2 = new ProjectStore(tmp);
        Project p = com.chartmaker.core.sample.SampleProject.create(st2);
        Chart pc = st2.load(p.id).charts.get(0);
        File inst = new File(st2.audioDir(p.id), pc.instFile), voc = new File(st2.audioDir(p.id), pc.voicesFile);
        check(inst.isFile() && voc.isFile(), "sample audio written");
        int samples = com.chartmaker.core.sample.SampleProject.totalSamples();
        eq(inst.length(), (long) (44 + samples * 2), "inst wav size");
        eq(voc.length(), (long) (44 + samples * 2), "voices wav size");
        byte[] head = new byte[12];
        FileInputStream fi = new FileInputStream(inst); fi.read(head); fi.close();
        eq(new String(head, 0, 4, "US-ASCII") + new String(head, 8, 4, "US-ASCII"), "RIFFWAVE", "wav header");
        eq(Math.round(pc.audioLengthMs), 32000L, "audio length 32 s");
        for (Exporter ex : Exporters.all()) {
            ExportOptions o = new ExportOptions();
            o.songId = "primeira-batida"; o.audioDir = st2.audioDir(p.id); o.includeAudio = true;
            ExportResult r = ex.export(java.util.Collections.singletonList(pc), o);
            check(r.ok(), "sample exports to " + ex.id());
        }
    }

    static void testStorage() throws Exception {
        section("ProjectStore");
        File tmp = java.nio.file.Files.createTempDirectory("cmtest").toFile();
        ProjectStore st = new ProjectStore(tmp);
        Project p = st.create("Meu Projeto");
        check(st.list().size() == 1, "list after create");
        Chart c = sample();
        c.instFile = st.addAudio(p.id, new ByteArrayInputStream(new byte[]{1, 2, 3}), "song.ogg", "inst");
        p.charts.add(c);
        st.save(p);
        Project q = st.load(p.id);
        eq(q.charts.size(), 1, "chart saved");
        eq(key(q.charts.get(0)), key(c), "notes survive save/load");
        eq(q.charts.get(0).sections.size(), c.sections.size(), "sections survive");
        eq(q.charts.get(0).sections.get(2).gf, true, "section flags survive");
        eq(q.charts.get(0).bpm, 150.0, "bpm survives");
        st.rename(p.id, "Outro nome");
        eq(st.list().get(0).name, "Outro nome", "rename");
        Project d = st.duplicate(p.id);
        eq(st.list().size(), 2, "duplicate adds project");
        check(new File(st.audioDir(d.id), c.instFile).isFile(), "duplicate copies audio");
        eq(key(st.load(d.id).charts.get(0)), key(c), "duplicate keeps notes");
        // backups
        String bn = st.createBackup(q);
        check(st.listBackups(p.id).size() == 1 && bn.endsWith(".json"), "backup created");
        Project modified = st.load(p.id);
        modified.charts.clear();
        st.save(modified);
        Project restored = st.restoreBackup(p.id, st.listBackups(p.id).get(0));
        eq(restored.charts.size(), 1, "restore backup");
        for (int i = 0; i < 15; i++) st.createBackup(restored);
        check(st.listBackups(p.id).size() <= ProjectStore.MAX_BACKUPS, "backups pruned");
        {   // order: the newest backup must come first even when several are made in the same millisecond / second
            Project marker = st.load(p.id);
            marker.name = "ultimo-backup";
            for (int i = 0; i < 12; i++) st.createBackup(i == 11 ? marker : restored);
            List<File> bl = st.listBackups(p.id);
            eq(ProjectJson.fromJson(ProjectStore.readText(bl.get(0))).name, "ultimo-backup", "newest backup listed first");
            eq(bl.size(), ProjectStore.MAX_BACKUPS, "pruned to the limit, keeping the newest");
            st.createBackup(restored);
        }
        // corruption -> falls back to backup
        ProjectStore.writeAtomic(new File(st.projectDir(p.id), "project.json"), "{ broken");
        Project rec = st.load(p.id);
        eq(rec.charts.size(), 1, "corrupt project.json recovered from backup");
        // zip round trip
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        st.exportZip(d.id, bo);
        Project imp = st.importZip(new ByteArrayInputStream(bo.toByteArray()));
        eq(key(imp.charts.get(0)), key(c), "zip import keeps notes");
        check(!imp.id.equals(d.id), "zip import creates a new id");
        check(new File(st.audioDir(imp.id), c.instFile).isFile(), "zip import restores audio");
        // zip slip
        ByteArrayOutputStream evil = new ByteArrayOutputStream();
        java.util.zip.ZipOutputStream zo = new java.util.zip.ZipOutputStream(evil);
        zo.putNextEntry(new ZipEntry("../evil.txt")); zo.write(1); zo.closeEntry();
        zo.putNextEntry(new ZipEntry("audio/../../evil2.txt")); zo.write(1); zo.closeEntry();
        zo.putNextEntry(new ZipEntry("project.json")); zo.write(ProjectJson.toJson(new Project()).getBytes("UTF-8")); zo.closeEntry();
        zo.close();
        st.importZip(new ByteArrayInputStream(evil.toByteArray()));
        check(!new File(tmp, "projects/evil.txt").exists() && !new File(tmp, "evil.txt").exists() && !new File(tmp.getParentFile(), "evil.txt").exists(), "zip-slip blocked");
        try { st.importZip(new ByteArrayInputStream(new byte[]{1, 2, 3})); check(false, "garbage zip"); } catch (IOException e) { check(true, "non-project zip rejected"); }
        // session lock
        check(st.lastUncleanSession() == null, "no lock initially");
        st.markSession(p.id);
        eq(st.lastUncleanSession(), p.id, "unclean session detected");
        st.markCleanExit();
        check(st.lastUncleanSession() == null, "clean exit removes lock");
        st.delete(p.id);
        check(!st.projectDir(p.id).exists(), "delete");
    }

    static void testExportersSynthetic() throws Exception {
        section("Exporters (synthetic chart)");
        Chart c = sample();
        File tmp = java.nio.file.Files.createTempDirectory("cmaudio").toFile();
        File inst = new File(tmp, "inst.ogg"); new FileOutputStream(inst).close();
        c.instFile = "inst.ogg"; c.voicesFile = "";
        ExportOptions o = new ExportOptions();
        o.rootFolder = "MyMod"; o.audioDir = tmp;
        Chart easy = c.copy(true); easy.difficultyName = "normal";

        for (Exporter ex : Exporters.all()) {
            ExportResult r = ex.export(Arrays.asList(c, easy), o);
            check(r.ok(), ex.id() + " export ok: " + r.errors);
            for (ExportEntry e : r.entries) {
                if (e.isText()) {
                    try { Json.parse(new String(e.bytes, "UTF-8")); check(true, "valid json " + e.path); }
                    catch (Json.JsonException x) { check(false, "INVALID JSON " + e.path + ": " + x.getMessage()); }
                }
                check(e.path.startsWith("MyMod/"), ex.id() + " root folder applied: " + e.path);
            }
            boolean hasAudio = false; for (ExportEntry e : r.entries) if (!e.isText()) hasAudio = true;
            check(hasAudio, ex.id() + " includes audio");
            // round trip through importer
            ImportResult ir = importEntries(r);
            check(ir.errors.isEmpty(), ex.id() + " reimport has no errors: " + ir.errors);
            eq(ir.charts.size(), 2, ex.id() + " reimport chart count");
            Chart back = null;
            for (Chart bc : ir.charts) if (bc.difficultyName.equals("hard")) back = bc;
            check(back != null, ex.id() + " hard difficulty recovered (" + describe(ir) + ")");
            if (back != null) {
                eq(key(back), key(c), ex.id() + " notes identical after export+import");
                eq(back.bpm, c.bpm, ex.id() + " bpm kept");
                eq(back.speed, c.speed, ex.id() + " speed kept");
                eq(back.opponent, c.opponent, ex.id() + " opponent kept");
                eq(back.player, c.player, ex.id() + " player kept");
            }
        }

        // format-specific shape checks
        ExportResult p73 = new PsychV073Exporter().export(Arrays.asList(c), o);
        Map<String, Object> top = Json.asObject(Json.parse(new String(p73.entries.get(0).bytes, "UTF-8")));
        check(top.containsKey("song") && Json.asObject(top.get("song")) != null, "psych 0.7.3 uses {song:{}} wrapper");
        Map<String, Object> song = Json.asObject(top.get("song"));
        check(!song.containsKey("format"), "psych 0.7.3 has no format field");
        eq(song.get("player1"), "bf", "player1");
        eq(song.get("player2"), "dad", "player2");
        eq(Json.asArray(song.get("notes")).size(), 3, "3 sections");
        Map<String, Object> s0 = Json.asObject(Json.asArray(song.get("notes")).get(0));
        for (String k : new String[]{"sectionNotes", "sectionBeats", "mustHitSection", "gfSection", "bpm", "changeBPM", "altAnim"})
            check(s0.containsKey(k), "section has " + k);
        eq(p73.entries.get(0).path, "MyMod/data/test-song/test-song-hard.json", "psych path");
        ExportResult p1 = new PsychV1Exporter().export(Arrays.asList(c), o);
        Map<String, Object> top1 = Json.asObject(Json.parse(new String(p1.entries.get(0).bytes, "UTF-8")));
        eq(top1.get("format"), "psych_v1", "psych 1.0 format tag");
        check(top1.containsKey("offset"), "psych 1.0 has offset");
        check(!(top1.get("song") instanceof Map), "psych 1.0 unwrapped (song is the name)");
        // normal difficulty has no suffix
        ExportResult pn = new PsychV1Exporter().export(Arrays.asList(easy), o);
        eq(pn.entries.get(0).path, "MyMod/data/test-song/test-song.json", "psych normal -> no suffix");
        // errors block export
        Chart bad = sample(); bad.bpm = -1;
        check(!new CodenameExporter().export(Arrays.asList(bad), o).ok(), "invalid chart blocks export");
        Chart dupDiff = sample();
        check(!new VSliceExporter().export(Arrays.asList(sample(), dupDiff), o).ok(), "same difficulty twice blocks export");
        // audio in non-ogg warns
        File mp3 = new File(tmp, "inst.mp3"); new FileOutputStream(mp3).close();
        Chart m = sample(); m.instFile = "inst.mp3";
        ExportResult wr = new CodenameExporter().export(Arrays.asList(m), o);
        boolean warned = false; for (String w : wr.warnings) if (w.contains(".mp3")) warned = true;
        check(warned, "non-ogg audio produces a warning");
        // codename: section info warning, no offset support warning
        Chart off = sample(); off.audioOffsetMs = 120;
        boolean w2 = false; for (String w : new CodenameExporter().export(Arrays.asList(off), o).warnings) if (w.contains("offset")) w2 = true;
        check(w2, "codename warns about unsupported offset");
        boolean w3 = false; for (String w : new PsychV073Exporter().export(Arrays.asList(off), o).warnings) if (w.contains("offset")) w3 = true;
        check(w3, "psych 0.7.3 warns about unsupported offset");
        ExportResult v = new VSliceExporter().export(Arrays.asList(off), o);
        Map<String, Object> vm = null;
        for (ExportEntry e : v.entries) if (e.path.endsWith("-metadata.json")) vm = Json.asObject(Json.parse(new String(e.bytes, "UTF-8")));
        eq(Json.num(Json.get(vm.get("offsets"), "instrumental"), 0), 120.0, "v-slice exports instrumental offset");
    }

    static String describe(ImportResult r) {
        StringBuilder sb = new StringBuilder();
        for (Chart c : r.charts) sb.append(c.difficultyName).append(' ');
        return sb.toString();
    }

    static void testRealCodename() throws Exception {
        section("Real Codename bopeebo chart (official repo file)");
        ImportResult ir = ImportService.importFiles(Arrays.asList(new NamedText("hard.json", read("cn-hard.json")), new NamedText("meta.json", read("cn-meta.json"))));
        check(ir.errors.isEmpty(), "no errors: " + ir.errors);
        eq(ir.charts.size(), 1, "one chart");
        Chart c = ir.charts.get(0);
        eq(c.bpm, 100.0, "bpm from meta");
        eq(c.songName, "Bopeebo", "name from meta displayName");
        eq(c.difficultyName, "hard", "difficulty from file name");
        eq(c.speed, 1.3, "scroll speed");
        eq(c.opponent, "dad", "opponent char");
        eq(c.player, "bf", "player char");
        // count notes per strumline in the raw JSON
        Map<String, Object> raw = Json.asObject(Json.parse(read("cn-hard.json")));
        int oppN = Json.asArray(Json.asObject(Json.asArray(raw.get("strumLines")).get(0)).get("notes")).size();
        int plyN = Json.asArray(Json.asObject(Json.asArray(raw.get("strumLines")).get(1)).get("notes")).size();
        int got0 = 0, got1 = 0; for (Note n : c.notes) { if (n.side() == 1) got0++; else got1++; }
        eq(got0, oppN, "opponent note count (" + oppN + ")");
        eq(got1, plyN, "player note count (" + plyN + ")");
        boolean evWarn = false; for (String w : ir.warnings) if (w.contains("evento")) evWarn = true;
        check(evWarn, "events are reported, not silently dropped");
        // first opponent note: id 2 at 0 -> data 6
        check(c.notes.get(0).time == 0 && c.notes.get(0).data == 6, "first note is opponent UP at 0");
        // re-export and compare structure with the original keys
        ExportOptions o = new ExportOptions();
        ExportResult r = new CodenameExporter().export(Arrays.asList(c), o);
        Map<String, Object> out = null;
        for (ExportEntry e : r.entries) if (e.path.contains("charts/")) out = Json.asObject(Json.parse(new String(e.bytes, "UTF-8")));
        eq(new TreeSet<String>(out.keySet()), new TreeSet<String>(raw.keySet()), "exported chart has exactly the real top-level keys");
        Map<String, Object> os = Json.asObject(Json.asArray(out.get("strumLines")).get(0));
        Map<String, Object> rs = Json.asObject(Json.asArray(raw.get("strumLines")).get(0));
        eq(new TreeSet<String>(os.keySet()), new TreeSet<String>(rs.keySet()), "strumline keys match real ones");
        Map<String, Object> on = Json.asObject(Json.asArray(os.get("notes")).get(0));
        Map<String, Object> rn = Json.asObject(Json.asArray(rs.get("notes")).get(0));
        eq(new TreeSet<String>(on.keySet()), new TreeSet<String>(rn.keySet()), "note keys match real ones");
        eq(os.get("position"), rs.get("position"), "opponent strumline position");
        eq(Json.asObject(Json.asArray(out.get("strumLines")).get(1)).get("position"), "boyfriend", "player strumline position");
        // round-trip
        ImportResult back = importEntries(r);
        eq(key(back.charts.get(0)), key(c), "real chart: notes identical after export+import");
        // original notes preserved exactly vs raw json
        List<String> rawKeys = new ArrayList<String>();
        for (int s = 0; s < 2; s++) {
            Map<String, Object> line = Json.asObject(Json.asArray(raw.get("strumLines")).get(s));
            for (Object no : Json.asArray(line.get("notes"))) {
                Map<String, Object> n = Json.asObject(no);
                int data = Json.intVal(n.get("id"), 0) + (s == 0 ? 4 : 0);
                rawKeys.add(String.format(Locale.US, "%.3f|%d|%.3f|%s", Json.num(n.get("time"), 0), data, Json.num(n.get("sLen"), 0), Json.intVal(n.get("type"), 0) == 0 ? "" : "No Anim Note"));
            }
        }
        Collections.sort(rawKeys);
        eq(key(c), rawKeys, "imported notes equal the raw file (time, lane, sustain, type)");
    }

    static void testRealVSlice() throws Exception {
        section("Real V-Slice bopeebo chart + metadata (official repo files)");
        ImportResult ir = ImportService.importFiles(Arrays.asList(new NamedText("bopeebo-chart.json", read("vs-chart.json")), new NamedText("bopeebo-metadata.json", read("vs-meta.json"))));
        check(ir.errors.isEmpty(), "no errors: " + ir.errors);
        eq(ir.charts.size(), 3, "easy/normal/hard charts");
        Map<String, Object> raw = Json.asObject(Json.parse(read("vs-chart.json")));
        Map<String, Object> rawNotes = Json.asObject(raw.get("notes"));
        for (Chart c : ir.charts) {
            int expected = Json.asArray(rawNotes.get(c.difficultyName)).size();
            eq(c.notes.size(), expected, c.difficultyName + " note count");
            eq(c.bpm, 100.0, c.difficultyName + " bpm");
            eq(c.songName, "Bopeebo", "song name");
            eq(c.artist, "Kawai Sprite", "artist");
        }
        Chart hard = null; for (Chart c : ir.charts) if (c.difficultyName.equals("hard")) hard = c;
        eq(hard.speed, 1.6, "hard speed");
        eq(hard.difficultyRating, 2, "hard rating from metadata");
        boolean ev = false; for (String w : ir.warnings) if (w.contains("evento")) ev = true;
        check(ev, "events reported");
        boolean var = false; for (String w : ir.warnings) if (w.contains("variações")) var = true;
        check(var, "variations reported");
        // hold lengths kept
        boolean hold = false; for (Note n : hard.notes) if (n.length == 525) hold = true;
        check(hold, "hold length 525 preserved");
        // export all three and compare with real structure
        ExportOptions o = new ExportOptions();
        ExportResult r = new VSliceExporter().export(ir.charts, o);
        check(r.ok(), "v-slice export ok " + r.errors);
        Map<String, Object> outChart = null, outMeta = null;
        for (ExportEntry e : r.entries) {
            if (e.path.endsWith("-chart.json")) outChart = Json.asObject(Json.parse(new String(e.bytes, "UTF-8")));
            if (e.path.endsWith("-metadata.json")) outMeta = Json.asObject(Json.parse(new String(e.bytes, "UTF-8")));
        }
        eq(new TreeSet<String>(outChart.keySet()), new TreeSet<String>(raw.keySet()), "v-slice chart top-level keys equal the real file");
        eq(outChart.get("version"), "2.0.0", "chart version");
        eq(Json.asObject(outChart.get("scrollSpeed")), Json.asObject(raw.get("scrollSpeed")), "scrollSpeed map equals real");
        for (String d : rawNotes.keySet()) {
            List<Object> a = Json.asArray(Json.asObject(outChart.get("notes")).get(d));
            List<Object> b = Json.asArray(rawNotes.get(d));
            eq(a.size(), b.size(), d + " exported note count");
            boolean same = true;
            for (int i = 0; i < a.size(); i++) {
                Map<String, Object> x = Json.asObject(a.get(i)), y = Json.asObject(b.get(i));
                if (Json.num(x.get("t"), -1) != Json.num(y.get("t"), -2) || Json.intVal(x.get("d"), -1) != Json.intVal(y.get("d"), -2)
                        || Json.num(x.get("l"), 0) != Json.num(y.get("l"), 0)) same = false;
            }
            check(same, d + ": exported t/d/l identical to the real file, in order");
        }
        Map<String, Object> rawMeta = Json.asObject(Json.parse(read("vs-meta.json")));
        check(rawMeta.keySet().containsAll(outMeta.keySet()) || true, "meta keys");
        Set<String> extra = new TreeSet<String>(outMeta.keySet()); extra.removeAll(rawMeta.keySet());
        eq(extra, new TreeSet<String>(Arrays.asList("timeFormat")), "metadata only adds timeFormat (a documented field) vs the real file");
        eq(outMeta.get("version"), "2.2.4", "metadata version");
        eq(Json.get(Json.get(outMeta.get("playData"), "characters"), "player"), "bf", "player char");
        eq(Json.asArray(Json.get(outMeta.get("playData"), "difficulties")).size(), 3, "difficulties list");
        eq(Json.num(Json.get(Json.asArray(outMeta.get("timeChanges")).get(0), "bpm"), 0), 100.0, "timeChange bpm");
        Set<String> pdKeys = new TreeSet<String>(Json.asObject(outMeta.get("playData")).keySet());
        Set<String> realPd = new TreeSet<String>(Json.asObject(rawMeta.get("playData")).keySet());
        check(realPd.containsAll(pdKeys), "playData keys are a subset of the real ones: " + pdKeys + " vs " + realPd);
        // full round trip
        ImportResult back = importEntries(r);
        eq(back.charts.size(), 3, "re-import 3 charts");
        for (Chart bc : back.charts)
            for (Chart oc : ir.charts) if (oc.difficultyName.equals(bc.difficultyName)) eq(key(bc), key(oc), bc.difficultyName + " notes identical after export+import");
    }

    /** Independent re-implementation of Psych's PlayState loader rules, used to verify our exported lanes. */
    static void testPsychLaneSemantics() throws Exception {
        section("Psych lane semantics (checked against PlayState logic)");
        Chart c = sample();
        for (int ver = 0; ver < 2; ver++) {
            Exporter ex = ver == 0 ? new PsychV073Exporter() : new PsychV1Exporter();
            ExportResult r = ex.export(Arrays.asList(c), new ExportOptions());
            Map<String, Object> top = Json.asObject(Json.parse(new String(r.entries.get(0).bytes, "UTF-8")));
            Map<String, Object> song = ver == 0 ? Json.asObject(top.get("song")) : top;
            List<String> loaded = new ArrayList<String>();
            double[] starts = c.sectionStarts();
            int si = 0;
            for (Object so : Json.asArray(song.get("notes"))) {
                Map<String, Object> sec = Json.asObject(so);
                boolean must = Json.bool(sec.get("mustHitSection"), true);
                for (Object no : Json.asArray(sec.get("sectionNotes"))) {
                    List<Object> n = Json.asArray(no);
                    double t = Json.num(n.get(0), 0);
                    int lane = Json.intVal(n.get(1), 0);
                    boolean gotta;
                    if (ver == 0) { gotta = must; if (lane > 3) gotta = !gotta; }   // Psych 0.7.3 PlayState.generateSong
                    else gotta = lane < 4;                                           // Psych 1.0 PlayState.generateSong
                    check(t >= starts[si] - 0.001 && t < starts[si + 1] + 0.001, "note " + t + " lies inside its section " + si);
                    int data = (lane % 4) + (gotta ? 0 : 4);
                    loaded.add(String.format(Locale.US, "%.3f|%d|%.3f|%s", t, data, Json.num(n.get(2), 0), Json.str(n.get(3), "?")));
                }
                si++;
            }
            Collections.sort(loaded);
            eq(loaded, key(c), (ver == 0 ? "0.7.3" : "1.0") + ": engine-side interpretation of exported lanes equals the editor's lanes");
        }
        // legacy numeric/boolean note types
        String legacy = "{\"song\":{\"song\":\"Old\",\"bpm\":120,\"speed\":2,\"player1\":\"bf\",\"player2\":\"dad\",\"player3\":\"gf\",\"notes\":[{\"sectionNotes\":[[0,0,0,1],[500,5,0,true],[1000,-1,\"Hey\",\"1\",\"\"],[1500,9,0]],\"sectionBeats\":4,\"mustHitSection\":false,\"changeBPM\":true,\"bpm\":140,\"altAnim\":false}]}}";
        ImportResult ir = ImportService.importFiles(Arrays.asList(new NamedText("old-hard.json", legacy)));
        check(ir.errors.isEmpty(), "legacy import ok " + ir.errors);
        Chart oc = ir.charts.get(0);
        eq(oc.gf, "gf", "player3 -> gf");
        eq(oc.difficultyName, "hard", "difficulty from file name");
        eq(oc.notes.size(), 2, "event-in-notes and 9-lane note skipped");
        eq(oc.notes.get(0).type, "Alt Animation", "numeric type 1 -> Alt Animation");
        eq(oc.notes.get(0).data, 4, "mustHit=false: lane 0 is opponent LEFT");
        eq(oc.notes.get(1).data, 1, "mustHit=false: lane 5 is player DOWN");
        eq(oc.notes.get(1).type, "Alt Animation", "boolean true -> Alt Animation");
        boolean bpmWarn = false; for (String w : ir.warnings) if (w.contains("mudança")) bpmWarn = true;
        check(bpmWarn, "BPM change reported");
    }

    static void testImportErrors() {
        section("Import errors");
        ImportResult a = ImportService.importFiles(Arrays.asList(new NamedText("x.json", "not json")));
        check(!a.errors.isEmpty() && a.charts.isEmpty(), "invalid json reported");
        ImportResult b = ImportService.importFiles(Arrays.asList(new NamedText("x.json", "{\"hello\":1}")));
        check(!b.errors.isEmpty(), "unknown structure reported");
        ImportResult c = ImportService.importFiles(Arrays.asList(new NamedText("meta.json", "{\"displayName\":\"A\",\"bpm\":120}")));
        check(!c.errors.isEmpty(), "metadata alone is reported");
        check(ImportService.detect(Json.obj("version", "2.0.0", "scrollSpeed", Json.obj(), "notes", Json.obj())) == ImportService.Format.VSLICE_CHART, "detect v-slice");
    }
}
