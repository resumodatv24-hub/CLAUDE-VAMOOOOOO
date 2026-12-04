package com.chartmaker.core.export;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Codename Engine.
 *
 * Format facts (CodenameEngine main: funkin/backend/chart/ChartData.hx + Chart.hx, and the stock bopeebo chart):
 *  - songs/&lt;song&gt;/charts/&lt;difficulty&gt;.json: {events, codenameChart:true, strumLines, scrollSpeed, chartVersion, stage, noteTypes}
 *  - a strumLine is {keyCount, position, notes, characters, type, visible}; type 0 = opponent, 1 = player, 2 = additional
 *  - notes are {id, sLen, time, type}: id = lane inside the strumline, time/sLen in ms, type = 1-based index into noteTypes (0 = default)
 *  - songs/&lt;song&gt;/meta.json: displayName, bpm, icon, color, coopAllowed, opponentModeAllowed, difficulties ...
 *  - audio: songs/&lt;song&gt;/song/Inst.ogg and Voices.ogg
 */
public class CodenameExporter implements Exporter {
    static final String CHART_VERSION = "1.6.0";

    @Override public String id() { return "codename"; }
    @Override public String label() { return "Codename Engine"; }
    @Override public String layoutHint() { return "songs/<música>/charts/<dificuldade>.json + meta.json + song/Inst.ogg, Voices.ogg"; }

    @Override
    public ExportResult export(List<Chart> charts, ExportOptions o) {
        ExportResult res = new ExportResult();
        if (!ExportSupport.precheck(charts, res)) return res;
        ExportSupport.commonWarnings(charts, o, res, false, "a Codename Engine");
        String root = ExportSupport.prefix(o);
        String id = ExportSupport.songId(charts, o);
        String base = root + "songs/" + id + "/";

        boolean sectionInfo = false;
        List<Object> diffs = new ArrayList<Object>();
        for (Chart c : charts) {
            res.entries.add(ExportEntry.text(base + "charts/" + ExportSupport.diffKey(c) + ".json", ExportSupport.json(buildChart(c), o)));
            diffs.add(ExportSupport.diffKey(c));
            if (ExportSupport.sectionsNonUniform(c)) sectionInfo = true;
        }
        if (sectionInfo)
            res.warnings.add("O lado em foco das seções (e as flags GF/alt) não é exportado: a Codename Engine usa eventos de câmera para isso, e este app não exporta eventos.");

        Chart first = charts.get(0);
        Map<String, Object> meta = new LinkedHashMap<String, Object>();
        meta.put("displayName", first.songName);
        meta.put("bpm", first.bpm);
        meta.put("icon", first.opponent);
        meta.put("coopAllowed", Boolean.TRUE);
        meta.put("opponentModeAllowed", Boolean.TRUE);
        meta.put("difficulties", diffs);
        if (first.voicesFile.isEmpty()) meta.put("needsVoices", Boolean.FALSE);
        res.entries.add(ExportEntry.text(base + "meta.json", ExportSupport.json(meta, o)));

        ExportSupport.audioEntries(charts, o, res, base + "song/", "Inst", "Voices");
        return res;
    }

    static Map<String, Object> buildChart(Chart c) {
        List<String> types = new ArrayList<String>();
        for (Note n : c.notes) if (!n.type.isEmpty() && !types.contains(n.type)) types.add(n.type);

        List<Object> opp = new ArrayList<Object>();
        List<Object> ply = new ArrayList<Object>();
        for (Note n : ExportSupport.sorted(c)) {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("id", Long.valueOf(n.data & 3));
            m.put("sLen", Double.valueOf(ExportSupport.r3(n.length)));
            m.put("time", Double.valueOf(ExportSupport.r3(n.time)));
            m.put("type", Long.valueOf(n.type.isEmpty() ? 0 : types.indexOf(n.type) + 1));
            (n.data >= 4 ? opp : ply).add(m);
        }
        List<Object> strums = new ArrayList<Object>();
        strums.add(strum(c.opponent, "dad", 0, opp, true));
        strums.add(strum(c.player, "boyfriend", 1, ply, true));
        strums.add(strum(c.gf, "girlfriend", 2, new ArrayList<Object>(), false));

        Map<String, Object> chart = new LinkedHashMap<String, Object>();
        chart.put("events", new ArrayList<Object>());
        chart.put("codenameChart", Boolean.TRUE);
        chart.put("strumLines", strums);
        chart.put("scrollSpeed", c.speed);
        chart.put("chartVersion", CHART_VERSION);
        chart.put("stage", c.stage);
        chart.put("noteTypes", new ArrayList<Object>(types));
        return chart;
    }

    private static Map<String, Object> strum(String character, String position, int type, List<Object> notes, boolean visible) {
        Map<String, Object> s = new LinkedHashMap<String, Object>();
        s.put("keyCount", Long.valueOf(4));
        s.put("position", position);
        s.put("notes", notes);
        List<Object> chars = new ArrayList<Object>();
        chars.add(character);
        s.put("characters", chars);
        s.put("type", Long.valueOf(type));
        s.put("visible", Boolean.valueOf(visible));
        return s;
    }
}
