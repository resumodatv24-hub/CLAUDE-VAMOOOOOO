package com.chartmaker.core.imp;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Codename Engine chart (strumLines) + optional meta.json (BPM, display name, icon). */
final class CodenameImporter {
    private CodenameImporter() {}

    static void importChart(String fileName, Map<String, Object> root, Map<String, Object> meta, ImportResult res) {
        Chart c = new Chart();
        String base = ImportService.baseName(fileName);
        c.difficultyName = ImportService.clampDiff(base);
        c.speed = Json.num(root.get("scrollSpeed"), 2.0);
        c.stage = Json.str(root.get("stage"), "stage");

        Map<String, Object> m = meta;
        if (m == null && root.get("meta") instanceof Map) m = Json.asObject(root.get("meta"));
        if (m != null) {
            c.bpm = Json.num(m.get("bpm"), 100);
            c.songName = Json.str(m.get("displayName"), Json.str(m.get("name"), "Música importada"));
        } else {
            c.bpm = 100;
            c.songName = "Música importada";
            res.warnings.add(fileName + ": meta.json não foi incluído na seleção; BPM assumido como 100 (padrão da Codename Engine). Importe o chart junto com o meta.json para obter o BPM correto.");
        }
        if (!(c.bpm > 0)) c.bpm = 100;

        List<String> typeNames = new ArrayList<String>();
        List<Object> nt = Json.asArray(root.get("noteTypes"));
        if (nt != null) for (Object o : nt) typeNames.add(Json.str(o, ""));

        boolean haveOpp = false, havePly = false;
        int skippedLines = 0, skippedNotes = 0, skippedKeys = 0;
        List<Object> lines = Json.asArray(root.get("strumLines"));
        if (lines != null) {
            for (Object lo : lines) {
                Map<String, Object> line = Json.asObject(lo);
                if (line == null) continue;
                int type = Json.intVal(line.get("type"), 0);
                List<Object> notes = Json.asArray(line.get("notes"));
                int count = notes == null ? 0 : notes.size();
                List<Object> chars = Json.asArray(line.get("characters"));
                String character = (chars != null && !chars.isEmpty()) ? Json.str(chars.get(0), null) : null;
                int side;
                if (type == 0 && !haveOpp) { side = Note.OPPONENT; haveOpp = true; if (character != null) c.opponent = character; }
                else if (type == 1 && !havePly) { side = Note.PLAYER; havePly = true; if (character != null) c.player = character; }
                else {
                    if (type == 2 && character != null) c.gf = character;
                    skippedLines++;
                    skippedNotes += count;
                    continue;
                }
                int keyCount = Json.intVal(line.get("keyCount"), 4);
                if (keyCount != 4) skippedKeys++;
                if (notes == null) continue;
                for (Object no : notes) {
                    Map<String, Object> n = Json.asObject(no);
                    if (n == null) continue;
                    int id = Json.intVal(n.get("id"), -1);
                    if (id < 0 || id > 3) { skippedNotes++; continue; }
                    double time = Json.num(n.get("time"), -1);
                    if (time < 0) { skippedNotes++; continue; }
                    double len = Json.num(n.get("sLen"), 0);
                    int t = Json.intVal(n.get("type"), 0);
                    String type2 = (t > 0 && t <= typeNames.size()) ? typeNames.get(t - 1) : "";
                    c.notes.add(new Note(time, id + (side == Note.OPPONENT ? 4 : 0), len, type2));
                }
            }
        }
        if (skippedLines > 0)
            res.warnings.add(fileName + ": " + skippedLines + " strumline(s) extra/adicional(is) com " + skippedNotes + " nota(s) não importada(s) (o editor suporta oponente + jogador).");
        else if (skippedNotes > 0)
            res.warnings.add(fileName + ": " + skippedNotes + " nota(s) inválida(s) ou fora das colunas 0-3 não importada(s).");
        if (skippedKeys > 0)
            res.warnings.add(fileName + ": strumline com keyCount diferente de 4 — apenas as colunas 0-3 foram importadas.");

        List<Object> events = Json.asArray(root.get("events"));
        if (events != null && !events.isEmpty()) {
            int bpmEv = 0;
            for (Object e : events) {
                Map<String, Object> em = Json.asObject(e);
                if (em != null && "BPM Change".equals(em.get("name"))) bpmEv++;
            }
            res.warnings.add(fileName + ": " + events.size() + " evento(s) não importado(s) — este app não tem editor de eventos" + (bpmEv > 0 ? " (incluindo " + bpmEv + " mudança(s) de BPM: o editor usa BPM único, os tempos em ms das notas foram preservados)" : "") + ".");
        }
        if (m != null && m.get("difficulties") instanceof List) {
            // informational only
        }
        res.charts.add(c);
    }
}
