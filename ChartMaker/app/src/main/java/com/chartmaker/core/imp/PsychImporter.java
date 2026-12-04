package com.chartmaker.core.imp;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Section;
import com.chartmaker.core.util.Slug;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Psych Engine charts: legacy (0.7.x and older) lanes are relative to mustHitSection, psych_v1 lanes are absolute. */
final class PsychImporter {
    private PsychImporter() {}

    static void importPsych(String fileName, Map<String, Object> root, boolean v1, ImportResult res) {
        Map<String, Object> s = ImportService.unwrapPsych(root);
        Chart c = new Chart();
        c.songName = Json.str(s.get("song"), ImportService.baseName(fileName));
        c.bpm = Json.num(s.get("bpm"), 120);
        if (!(c.bpm > 0)) { res.warnings.add(fileName + ": BPM inválido no arquivo; usando 120."); c.bpm = 120; }
        c.speed = Json.num(s.get("speed"), 2.0);
        c.player = Json.str(s.get("player1"), "bf");
        c.opponent = Json.str(s.get("player2"), "dad");
        Object gfv = s.containsKey("gfVersion") ? s.get("gfVersion") : s.get("player3");
        c.gf = Json.str(gfv, "gf");
        c.stage = Json.str(s.get("stage"), "stage");
        c.audioOffsetMs = Json.num(s.get("offset"), 0);
        // needsVoices has no equivalent in the editor: voices are attached manually

        // difficulty is not stored in the file: deduce from the file name (song-hard.json -> hard)
        String base = ImportService.baseName(fileName);
        String slug = Slug.songPath(c.songName);
        String diff = "normal";
        if (base.toLowerCase(Locale.ROOT).startsWith(slug + "-") && base.length() > slug.length() + 1) {
            diff = base.substring(slug.length() + 1);
        }
        c.difficultyName = ImportService.clampDiff(diff);
        res.warnings.add(fileName + ": dificuldade deduzida do nome do arquivo (\"" + c.difficultyName + "\"); o arquivo do Psych não guarda esse dado. Ajuste nas configurações do chart se necessário.");

        List<Object> secs = Json.asArray(s.get("notes"));
        if (secs == null) secs = new ArrayList<Object>();
        c.sections = new ArrayList<Section>();
        int ignoredLanes = 0, negative = 0, bpmChanges = 0, altOrGf = 0;
        for (Object so : secs) {
            Map<String, Object> sec = Json.asObject(so);
            if (sec == null) continue;
            double beats = Json.num(sec.get("sectionBeats"), 4);
            if (!(beats > 0)) beats = 4;
            boolean must = Json.bool(sec.get("mustHitSection"), true);
            boolean gfS = Json.bool(sec.get("gfSection"), false);
            boolean alt = Json.bool(sec.get("altAnim"), false);
            if (Json.bool(sec.get("changeBPM"), false) && Json.num(sec.get("bpm"), c.bpm) != c.bpm) bpmChanges++;
            c.sections.add(new Section(beats, must, gfS, alt));
            List<Object> sn = Json.asArray(sec.get("sectionNotes"));
            if (sn == null) continue;
            for (Object no : sn) {
                List<Object> n = Json.asArray(no);
                if (n == null || n.size() < 2) continue;
                double time = Json.num(n.get(0), -1);
                int lane = Json.intVal(n.get(1), -1);
                double len = n.size() > 2 ? Json.num(n.get(2), 0) : 0;
                String type = noteType(n.size() > 3 ? n.get(3) : null);
                if (lane < 0) { negative++; continue; }   // old-format events stored as notes
                if (lane > 7) { ignoredLanes++; continue; }
                int data;
                if (v1) {
                    data = lane;
                } else {
                    boolean isPlayer = lane < 4 ? must : !must;
                    data = (lane & 3) + (isPlayer ? 0 : 4);
                }
                if (time < 0) { res.warnings.add(fileName + ": nota com tempo negativo ignorada (" + time + " ms)."); continue; }
                c.notes.add(new Note(time, data, len, type));
            }
        }
        if (c.sections.isEmpty()) ImportService.addDefaultSections(c);

        List<Object> events = Json.asArray(s.get("events"));
        if (events != null && !events.isEmpty())
            res.warnings.add(fileName + ": " + events.size() + " evento(s) não importado(s) — este app não tem editor de eventos.");
        if (negative > 0)
            res.warnings.add(fileName + ": " + negative + " evento(s) em formato antigo (coluna negativa) não importado(s).");
        if (ignoredLanes > 0)
            res.warnings.add(fileName + ": " + ignoredLanes + " nota(s) com coluna acima de 7 (mais de 4 teclas) não importada(s).");
        if (bpmChanges > 0)
            res.warnings.add(fileName + ": o chart tem " + bpmChanges + " mudança(s) de BPM entre seções. O editor usa um BPM único (" + Json.formatNumber(c.bpm) + "); os tempos em ms das notas foram preservados, mas a grade pode não alinhar com o chart original.");
        for (Section sec : c.sections) if (sec.gf || sec.altAnim) altOrGf++;
        if (altOrGf > 0)
            res.warnings.add(fileName + ": " + altOrGf + " seção(ões) com GF/Alt Animation — as flags foram preservadas e voltam na exportação para Psych.");
        String[] dropped = {"arrowSkin", "splashSkin", "gameOverChar", "gameOverSound", "gameOverLoop", "gameOverEnd", "disableNoteRGB"};
        List<String> found = new ArrayList<String>();
        for (String k : dropped) if (s.containsKey(k)) found.add(k);
        if (!found.isEmpty())
            res.warnings.add(fileName + ": campos não suportados pelo editor foram descartados: " + join(found) + ".");
        res.charts.add(c);
    }

    private static String noteType(Object o) {
        if (o instanceof String) return (String) o;
        if (o instanceof Number) {
            int i = ((Number) o).intValue();
            return (i >= 0 && i < ImportService.PSYCH_DEFAULT_NOTE_TYPES.length) ? ImportService.PSYCH_DEFAULT_NOTE_TYPES[i] : "";
        }
        if (o instanceof Boolean) return ((Boolean) o).booleanValue() ? "Alt Animation" : "";
        return "";
    }

    static String join(List<String> l) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < l.size(); i++) { if (i > 0) sb.append(", "); sb.append(l.get(i)); }
        return sb.toString();
    }
}
