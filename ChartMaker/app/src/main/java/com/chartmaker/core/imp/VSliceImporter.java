package com.chartmaker.core.imp;

import com.chartmaker.core.json.Json;
import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;

import java.util.List;
import java.util.Map;

/** V-Slice chart (one chart per difficulty) + optional metadata (song name, artist, BPM, characters, ratings). */
final class VSliceImporter {
    private VSliceImporter() {}

    static void importChart(String fileName, Map<String, Object> root, Map<String, Object> meta, ImportResult res) {
        double bpm = 100;
        String songName = null, artist = "", stage = "mainStage";
        String player = "bf", opponent = "dad", gf = "gf";
        double offset = 0;
        Map<String, Object> ratings = null;

        if (meta != null) {
            String tf = Json.str(meta.get("timeFormat"), "ms");
            if (!"ms".equals(tf)) {
                res.errors.add(fileName + ": timeFormat \"" + tf + "\" do metadata não é suportado (apenas \"ms\").");
                return;
            }
            songName = Json.str(meta.get("songName"), null);
            artist = Json.str(meta.get("artist"), "");
            List<Object> tcs = Json.asArray(meta.get("timeChanges"));
            if (tcs != null && !tcs.isEmpty()) {
                bpm = Json.num(Json.get(tcs.get(0), "bpm"), 100);
                if (tcs.size() > 1)
                    res.warnings.add(fileName + ": o metadata tem " + tcs.size() + " mudanças de tempo (BPM/compasso). O editor usa BPM único (" + Json.formatNumber(bpm) + "); os tempos em ms das notas foram preservados.");
                int num = Json.intVal(Json.get(tcs.get(0), "n"), 4);
                if (num != 4)
                    res.warnings.add(fileName + ": compasso " + num + "/4 não suportado; as seções usarão 4 beats.");
            }
            Map<String, Object> pd = Json.asObject(meta.get("playData"));
            if (pd != null) {
                stage = Json.str(pd.get("stage"), stage);
                Map<String, Object> ch = Json.asObject(pd.get("characters"));
                if (ch != null) {
                    player = Json.str(ch.get("player"), player);
                    opponent = Json.str(ch.get("opponent"), opponent);
                    gf = Json.str(ch.get("girlfriend"), gf);
                }
                ratings = Json.asObject(pd.get("ratings"));
                List<Object> vars = Json.asArray(pd.get("songVariations"));
                if (vars != null && !vars.isEmpty())
                    res.warnings.add(fileName + ": variações da música (" + vars.size() + ") não importadas — apenas a variação padrão.");
            }
            Map<String, Object> offs = Json.asObject(meta.get("offsets"));
            if (offs != null) offset = Json.num(offs.get("instrumental"), 0);
        } else {
            res.warnings.add(fileName + ": o arquivo -metadata.json não foi incluído na seleção; BPM assumido como 100 e nome da música deduzido do arquivo. Selecione chart e metadata juntos para importar tudo.");
        }
        if (!(bpm > 0)) bpm = 100;
        if (songName == null) {
            String b = ImportService.baseName(fileName);
            songName = b.endsWith("-chart") ? b.substring(0, b.length() - 6) : b;
        }

        Map<String, Object> notesByDiff = Json.asObject(root.get("notes"));
        Map<String, Object> speeds = Json.asObject(root.get("scrollSpeed"));
        if (notesByDiff == null || notesByDiff.isEmpty()) {
            res.errors.add(fileName + ": o chart V-Slice não contém notas.");
            return;
        }
        List<Object> events = Json.asArray(root.get("events"));
        if (events != null && !events.isEmpty())
            res.warnings.add(fileName + ": " + events.size() + " evento(s) não importado(s) — este app não tem editor de eventos.");

        for (Map.Entry<String, Object> e : notesByDiff.entrySet()) {
            Chart c = new Chart();
            c.songName = songName;
            c.artist = artist;
            c.bpm = bpm;
            c.stage = stage;
            c.player = player; c.opponent = opponent; c.gf = gf;
            c.audioOffsetMs = offset;
            c.difficultyName = ImportService.clampDiff(e.getKey());
            c.speed = speeds != null ? Json.num(speeds.get(e.getKey()), 2.0) : 2.0;
            if (ratings != null) c.difficultyRating = Json.intVal(ratings.get(e.getKey()), 1);
            List<Object> list = Json.asArray(e.getValue());
            int skipped = 0, params = 0;
            if (list != null) {
                for (Object no : list) {
                    Map<String, Object> n = Json.asObject(no);
                    if (n == null) continue;
                    double t = Json.num(n.get("t"), -1);
                    int d = Json.intVal(n.get("d"), -1);
                    if (t < 0 || d < 0 || d > 7) { skipped++; continue; }
                    double l = Json.num(n.get("l"), 0);
                    String k = Json.str(n.get("k"), "");
                    List<Object> p = Json.asArray(n.get("p"));
                    if (p != null && !p.isEmpty()) params++;
                    c.notes.add(new Note(t, d, l, k));
                }
            }
            if (skipped > 0)
                res.warnings.add(fileName + " [" + e.getKey() + "]: " + skipped + " nota(s) inválida(s) ou fora das colunas 0-7 não importada(s).");
            if (params > 0)
                res.warnings.add(fileName + " [" + e.getKey() + "]: " + params + " nota(s) com parâmetros (campo \"p\") — os parâmetros foram descartados, o tipo (\"k\") foi mantido.");
            res.charts.add(c);
        }
    }
}
