package com.chartmaker.core.export;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Section;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Psych Engine 0.7.3 and older ("legacy" format).
 *
 * Format facts (from Psych Engine 0.7.3 source: backend/Song.hx, backend/Section.hx, PlayState.generateSong,
 * ChartingState): file is {"song": {...}} with sections; each note is [timeMs, noteData, sustainMs, noteType];
 * noteData 0..3 belongs to the side in focus of the section (mustHitSection ? player : opponent), 4..7 to the other side.
 */
public class PsychV073Exporter implements Exporter {

    @Override public String id() { return "psych_073"; }
    @Override public String label() { return "Psych Engine 0.7.3 ou inferior"; }
    @Override public String layoutHint() { return "data/<música>/<música>[-dificuldade].json + songs/<música>/Inst.ogg, Voices.ogg"; }

    @Override
    public ExportResult export(List<Chart> charts, ExportOptions o) {
        ExportResult res = new ExportResult();
        if (!ExportSupport.precheck(charts, res)) return res;
        ExportSupport.commonWarnings(charts, o, res, false, "o Psych Engine 0.7.3");
        String root = ExportSupport.prefix(o);
        String id = ExportSupport.songId(charts, o);
        for (Chart c : charts) {
            Map<String, Object> song = buildSong(c);
            Map<String, Object> wrapper = Json.obj("song", song);
            res.entries.add(ExportEntry.text(root + "data/" + id + "/" + id + PsychSupport.diffSuffix(c, o) + ".json", ExportSupport.json(wrapper, o)));
        }
        ExportSupport.audioEntries(charts, o, res, root + "songs/" + id + "/", "Inst", "Voices");
        PsychSupport.warnDroppedSideInfo(charts, res);
        return res;
    }

    /** Builds the "song" object for one chart. */
    static Map<String, Object> buildSong(Chart c) {
        Map<String, Object> song = new LinkedHashMap<String, Object>();
        song.put("song", c.songName);
        song.put("notes", PsychSupport.sections(c, false));
        song.put("events", new ArrayList<Object>());
        song.put("bpm", c.bpm);
        song.put("needsVoices", !c.voicesFile.isEmpty());
        song.put("speed", c.speed);
        song.put("player1", c.player);
        song.put("player2", c.opponent);
        song.put("gfVersion", c.gf);
        song.put("stage", c.stage);
        return song;
    }
}

/** Shared by both Psych exporters. */
final class PsychSupport {
    private PsychSupport() {}

    static String diffSuffix(Chart c, ExportOptions o) {
        String k = ExportSupport.diffKey(c);
        if (k.equals("normal") && !o.psychSuffixOnNormal) return "";
        return "-" + k;
    }

    /**
     * @param absoluteLanes true for psych_v1 (0..3 = player, 4..7 = opponent regardless of section);
     *                      false for legacy (relative to the section's mustHitSection)
     */
    static List<Object> sections(Chart c, boolean absoluteLanes) {
        Chart copy = c.copy(false);
        copy.sortNotes();
        copy.ensureSections();
        double[] starts = copy.sectionStarts();
        int n = copy.sections.size();
        List<List<Object>> perSection = new ArrayList<List<Object>>();
        for (int i = 0; i < n; i++) perSection.add(new ArrayList<Object>());
        for (Note note : copy.notes) {
            int si = ExportSupport.sectionFor(starts, note.time);
            Section s = copy.sections.get(si);
            int lane;
            if (absoluteLanes) {
                lane = note.data;
            } else {
                boolean isPlayer = note.data < 4;
                lane = (note.data & 3) + (isPlayer == s.mustHit ? 0 : 4);
            }
            List<Object> arr = new ArrayList<Object>();
            arr.add(Double.valueOf(ExportSupport.r3(note.time)));
            arr.add(Long.valueOf(lane));
            arr.add(Double.valueOf(ExportSupport.r3(note.length)));
            arr.add(note.type); // the official editor always writes the type string ("" for default)
            perSection.get(si).add(arr);
        }
        List<Object> out = new ArrayList<Object>();
        for (int i = 0; i < n; i++) {
            Section s = copy.sections.get(i);
            Map<String, Object> sec = new LinkedHashMap<String, Object>();
            sec.put("sectionNotes", perSection.get(i));
            sec.put("sectionBeats", s.beats);
            sec.put("mustHitSection", s.mustHit);
            sec.put("gfSection", s.gf);
            sec.put("bpm", copy.bpm);
            sec.put("changeBPM", false);
            sec.put("altAnim", s.altAnim);
            out.add(sec);
        }
        return out;
    }

    static void warnDroppedSideInfo(List<Chart> charts, ExportResult res) {
        // nothing is dropped for Psych: sections carry mustHit/gf/alt flags. Kept as a hook for future fields.
    }
}
