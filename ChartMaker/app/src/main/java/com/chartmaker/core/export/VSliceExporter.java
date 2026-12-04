package com.chartmaker.core.export;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * FNF V-Slice (Friday Night Funkin' 0.5+ data format).
 *
 * Format facts (FunkinCrew/Funkin: funkin/data/song/SongData.hx, SongRegistry.hx, Paths.hx and the stock bopeebo files):
 *  - data/songs/&lt;id&gt;/&lt;id&gt;-chart.json: {version:"2.0.0", scrollSpeed:{diff:float}, events:[], notes:{diff:[{t,d,l?,k?}]}, generatedBy}
 *    t = ms, d = 0..3 player lanes (LEFT,DOWN,UP,RIGHT), 4..7 opponent lanes, l = hold length ms (omitted when 0), k = note kind
 *  - data/songs/&lt;id&gt;/&lt;id&gt;-metadata.json: version "2.2.4", songName, artist, offsets, playData{...}, timeFormat, timeChanges
 *  - audio: songs/&lt;id&gt;/Inst.ogg and Voices.ogg (the game falls back to Voices.ogg when no Voices-&lt;character&gt;.ogg exists)
 */
public class VSliceExporter implements Exporter {
    static final String CHART_VERSION = "2.0.0";
    static final String METADATA_VERSION = "2.2.4";

    @Override public String id() { return "vslice"; }
    @Override public String label() { return "FNF V-Slice"; }
    @Override public String layoutHint() { return "data/songs/<id>/<id>-chart.json + <id>-metadata.json; songs/<id>/Inst.ogg, Voices.ogg"; }

    @Override
    public ExportResult export(List<Chart> charts, ExportOptions o) {
        ExportResult res = new ExportResult();
        if (!ExportSupport.precheck(charts, res)) return res;
        ExportSupport.commonWarnings(charts, o, res, true, "o V-Slice");
        String root = ExportSupport.prefix(o);
        String id = ExportSupport.songId(charts, o);
        Chart first = charts.get(0);

        Map<String, Object> speeds = new LinkedHashMap<String, Object>();
        Map<String, Object> notes = new LinkedHashMap<String, Object>();
        Map<String, Object> ratings = new LinkedHashMap<String, Object>();
        List<Object> diffs = new ArrayList<Object>();
        boolean sectionInfo = false;
        for (Chart c : charts) {
            String k = ExportSupport.diffKey(c);
            speeds.put(k, c.speed);
            List<Object> list = new ArrayList<Object>();
            for (Note n : ExportSupport.sorted(c)) {
                Map<String, Object> m = new LinkedHashMap<String, Object>();
                m.put("t", Double.valueOf(ExportSupport.r3(n.time)));
                m.put("d", Long.valueOf(n.data));
                if (n.length > 0) m.put("l", Double.valueOf(ExportSupport.r3(n.length)));
                if (!n.type.isEmpty()) m.put("k", n.type);
                list.add(m);
            }
            notes.put(k, list);
            ratings.put(k, Long.valueOf(Math.max(0, c.difficultyRating)));
            diffs.add(k);
            if (ExportSupport.sectionsNonUniform(c)) sectionInfo = true;
        }
        if (sectionInfo)
            res.warnings.add("O lado em foco das seções (e as flags GF/alt) não é exportado: o V-Slice usa eventos de câmera para isso, e este app não exporta eventos.");

        Map<String, Object> chart = new LinkedHashMap<String, Object>();
        chart.put("version", CHART_VERSION);
        chart.put("scrollSpeed", speeds);
        chart.put("events", new ArrayList<Object>());
        chart.put("notes", notes);
        chart.put("generatedBy", ExportSupport.GENERATED_BY);

        Map<String, Object> offsets = new LinkedHashMap<String, Object>();
        if (first.audioOffsetMs != 0) offsets.put("instrumental", first.audioOffsetMs);

        Map<String, Object> characters = new LinkedHashMap<String, Object>();
        characters.put("player", first.player);
        characters.put("girlfriend", first.gf);
        characters.put("opponent", first.opponent);
        characters.put("instrumental", "");

        Map<String, Object> playData = new LinkedHashMap<String, Object>();
        playData.put("songVariations", new ArrayList<Object>());
        playData.put("difficulties", diffs);
        playData.put("characters", characters);
        playData.put("stage", first.stage);
        playData.put("noteStyle", "funkin");
        playData.put("ratings", ratings);

        List<Object> timeChanges = new ArrayList<Object>();
        Map<String, Object> tc = new LinkedHashMap<String, Object>();
        tc.put("t", Long.valueOf(0));
        tc.put("b", Long.valueOf(0));
        tc.put("bpm", first.bpm);
        tc.put("n", Long.valueOf(4));
        tc.put("d", Long.valueOf(4));
        List<Object> bt = new ArrayList<Object>();
        for (int i = 0; i < 4; i++) bt.add(Long.valueOf(4));
        tc.put("bt", bt);
        timeChanges.add(tc);

        Map<String, Object> meta = new LinkedHashMap<String, Object>();
        meta.put("version", METADATA_VERSION);
        meta.put("songName", first.songName);
        meta.put("artist", first.artist.isEmpty() ? "Unknown" : first.artist);
        meta.put("offsets", offsets);
        meta.put("playData", playData);
        meta.put("generatedBy", ExportSupport.GENERATED_BY);
        meta.put("timeFormat", "ms");
        meta.put("timeChanges", timeChanges);

        String dataDir = root + "data/songs/" + id + "/";
        res.entries.add(ExportEntry.text(dataDir + id + "-chart.json", ExportSupport.json(chart, o)));
        res.entries.add(ExportEntry.text(dataDir + id + "-metadata.json", ExportSupport.json(meta, o)));
        ExportSupport.audioEntries(charts, o, res, root + "songs/" + id + "/", "Inst", "Voices");
        return res;
    }
}
