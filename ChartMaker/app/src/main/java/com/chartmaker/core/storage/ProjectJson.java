package com.chartmaker.core.storage;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Project;
import com.chartmaker.core.model.Section;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Serialization of the internal project format (independent from any engine). */
public final class ProjectJson {
    private ProjectJson() {}

    public static final int SCHEMA = 1;

    public static String toJson(Project p) {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("schema", Long.valueOf(SCHEMA));
        o.put("id", p.id);
        o.put("name", p.name);
        o.put("created", Long.valueOf(p.created));
        o.put("modified", Long.valueOf(p.modified));
        o.put("cover", p.coverFile);
        List<Object> charts = new ArrayList<Object>();
        for (Chart c : p.charts) charts.add(chartToMap(c));
        o.put("charts", charts);
        return Json.write(o, true);
    }

    public static Map<String, Object> chartToMap(Chart c) {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("id", c.id);
        m.put("songName", c.songName);
        m.put("artist", c.artist);
        m.put("difficultyName", c.difficultyName);
        m.put("difficultyRating", Long.valueOf(c.difficultyRating));
        m.put("bpm", c.bpm);
        m.put("speed", c.speed);
        m.put("opponent", c.opponent);
        m.put("player", c.player);
        m.put("gf", c.gf);
        m.put("stage", c.stage);
        m.put("instFile", c.instFile);
        m.put("voicesFile", c.voicesFile);
        m.put("audioOffsetMs", c.audioOffsetMs);
        m.put("audioLengthMs", c.audioLengthMs);
        List<Object> secs = new ArrayList<Object>();
        for (Section s : c.sections) {
            List<Object> a = new ArrayList<Object>();
            a.add(s.beats);
            a.add(Long.valueOf(s.mustHit ? 1 : 0));
            a.add(Long.valueOf(s.gf ? 1 : 0));
            a.add(Long.valueOf(s.altAnim ? 1 : 0));
            secs.add(a);
        }
        m.put("sections", secs);
        List<Object> notes = new ArrayList<Object>();
        for (Note n : c.notes) {
            List<Object> a = new ArrayList<Object>();
            a.add(Double.valueOf(Math.rint(n.time * 1000.0) / 1000.0));
            a.add(Long.valueOf(n.data));
            a.add(Double.valueOf(Math.rint(n.length * 1000.0) / 1000.0));
            if (!n.type.isEmpty()) a.add(n.type);
            notes.add(a);
        }
        m.put("notes", notes);
        return m;
    }

    public static Project fromJson(String text) throws Json.JsonException {
        Map<String, Object> o = Json.asObject(Json.parse(text));
        if (o == null) throw new Json.JsonException("Arquivo de projeto inválido");
        Project p = new Project();
        p.id = Json.str(o.get("id"), p.id);
        p.name = Json.str(o.get("name"), "Projeto");
        p.created = (long) Json.num(o.get("created"), System.currentTimeMillis());
        p.modified = (long) Json.num(o.get("modified"), p.created);
        p.coverFile = Json.str(o.get("cover"), "");
        List<Object> charts = Json.asArray(o.get("charts"));
        if (charts != null) for (Object co : charts) {
            Map<String, Object> m = Json.asObject(co);
            if (m != null) p.charts.add(chartFromMap(m));
        }
        return p;
    }

    public static Chart chartFromMap(Map<String, Object> m) {
        Chart c = new Chart();
        c.id = Json.str(m.get("id"), c.id);
        c.songName = Json.str(m.get("songName"), c.songName);
        c.artist = Json.str(m.get("artist"), "");
        c.difficultyName = Json.str(m.get("difficultyName"), "normal");
        c.difficultyRating = Json.intVal(m.get("difficultyRating"), 1);
        c.bpm = Json.num(m.get("bpm"), 120);
        if (!(c.bpm > 0)) c.bpm = 120;
        c.speed = Json.num(m.get("speed"), 2.0);
        c.opponent = Json.str(m.get("opponent"), "dad");
        c.player = Json.str(m.get("player"), "bf");
        c.gf = Json.str(m.get("gf"), "gf");
        c.stage = Json.str(m.get("stage"), "stage");
        c.instFile = Json.str(m.get("instFile"), "");
        c.voicesFile = Json.str(m.get("voicesFile"), "");
        c.audioOffsetMs = Json.num(m.get("audioOffsetMs"), 0);
        c.audioLengthMs = Json.num(m.get("audioLengthMs"), 0);
        c.sections = new ArrayList<Section>();
        List<Object> secs = Json.asArray(m.get("sections"));
        if (secs != null) for (Object so : secs) {
            List<Object> a = Json.asArray(so);
            if (a == null || a.isEmpty()) continue;
            c.sections.add(new Section(Json.num(a.get(0), 4),
                    a.size() > 1 ? Json.intVal(a.get(1), 1) != 0 : true,
                    a.size() > 2 && Json.intVal(a.get(2), 0) != 0,
                    a.size() > 3 && Json.intVal(a.get(3), 0) != 0));
        }
        if (c.sections.isEmpty()) c.sections.add(new Section(4, true));
        c.notes = new ArrayList<Note>();
        List<Object> notes = Json.asArray(m.get("notes"));
        if (notes != null) for (Object no : notes) {
            List<Object> a = Json.asArray(no);
            if (a == null || a.size() < 2) continue;
            int d = Json.intVal(a.get(1), 0);
            if (d < 0 || d > 7) continue;
            c.notes.add(new Note(Json.num(a.get(0), 0), d, a.size() > 2 ? Json.num(a.get(2), 0) : 0, a.size() > 3 ? Json.str(a.get(3), "") : ""));
        }
        c.sortNotes();
        c.ensureSections();
        return c;
    }
}
