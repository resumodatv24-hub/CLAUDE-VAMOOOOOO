package com.chartmaker.core.export;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Psych Engine 1.0.0 or newer ("psych_v1" format).
 *
 * Format facts (Psych Engine main: backend/Song.hx, PlayState.generateSong, ChartingState.openNewChart):
 *  - top level object has song, notes, events, bpm, needsVoices, speed, offset, player1, player2, gfVersion, stage, format:"psych_v1"
 *  - notes are [timeMs, noteData, sustainMs, noteType] where noteData 0..3 = player, 4..7 = opponent, ABSOLUTE
 *    (not relative to mustHitSection like 0.7.3)
 *  - the loader accepts the object with or without a {"song": ...} wrapper; this exporter writes it unwrapped.
 */
public class PsychV1Exporter implements Exporter {

    @Override public String id() { return "psych_1"; }
    @Override public String label() { return "Psych Engine 1.0.0 ou superior"; }
    @Override public String layoutHint() { return "data/<música>/<música>[-dificuldade].json (format psych_v1) + songs/<música>/Inst.ogg, Voices.ogg"; }

    @Override
    public ExportResult export(List<Chart> charts, ExportOptions o) {
        ExportResult res = new ExportResult();
        if (!ExportSupport.precheck(charts, res)) return res;
        ExportSupport.commonWarnings(charts, o, res, true, "o Psych Engine 1.0");
        String root = ExportSupport.prefix(o);
        String id = ExportSupport.songId(charts, o);
        for (Chart c : charts) {
            Map<String, Object> song = new LinkedHashMap<String, Object>();
            song.put("song", c.songName);
            song.put("notes", PsychSupport.sections(c, true));
            song.put("events", new ArrayList<Object>());
            song.put("bpm", c.bpm);
            song.put("needsVoices", !c.voicesFile.isEmpty());
            song.put("speed", c.speed);
            song.put("offset", c.audioOffsetMs);
            song.put("player1", c.player);
            song.put("player2", c.opponent);
            song.put("gfVersion", c.gf);
            song.put("stage", c.stage);
            song.put("format", "psych_v1");
            res.entries.add(ExportEntry.text(root + "data/" + id + "/" + id + PsychSupport.diffSuffix(c, o) + ".json", ExportSupport.json(song, o)));
        }
        ExportSupport.audioEntries(charts, o, res, root + "songs/" + id + "/", "Inst", "Voices");
        return res;
    }
}
