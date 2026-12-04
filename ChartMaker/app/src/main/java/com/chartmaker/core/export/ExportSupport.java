package com.chartmaker.core.export;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.util.Slug;
import com.chartmaker.core.validate.ChartValidator;
import com.chartmaker.core.validate.Issue;
import com.chartmaker.core.json.Json;

import java.io.File;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Shared helpers for exporters. */
final class ExportSupport {
    private ExportSupport() {}

    static final String GENERATED_BY = "ChartMaker Mobile - v1.1.0";

    static double r3(double v) { return Math.rint(v * 1000.0) / 1000.0; }

    static String prefix(ExportOptions o) {
        String r = o.rootFolder == null ? "" : o.rootFolder.trim();
        r = r.replace('\\', '/');
        while (r.startsWith("/")) r = r.substring(1);
        while (r.endsWith("/")) r = r.substring(0, r.length() - 1);
        return r.isEmpty() ? "" : r + "/";
    }

    /** Runs validation for every chart; fills result.errors with blocking problems and warnings with the rest. */
    static boolean precheck(List<Chart> charts, ExportResult res) {
        if (charts == null || charts.isEmpty()) {
            res.errors.add("Nenhum chart selecionado para exportar.");
            return false;
        }
        Set<String> seen = new HashSet<String>();
        for (Chart c : charts) {
            String label = c.songName + " [" + c.difficultyName + "]";
            if (!seen.add(c.difficultyName.trim().toLowerCase())) {
                res.errors.add("Dois charts têm o mesmo nome de dificuldade (\"" + c.difficultyName + "\"). Cada dificuldade precisa de um nome único.");
            }
            for (Issue i : ChartValidator.validate(c)) {
                if (i.severity == Issue.Severity.ERROR) res.errors.add(label + ": " + i.message);
                else if (i.severity == Issue.Severity.WARNING && i.code != null && !i.code.equals("empty") && !i.code.equals("dup") && !i.code.equals("overlap"))
                    res.warnings.add(label + ": " + i.message);
                else if (i.code != null && i.code.equals("empty")) res.warnings.add(label + ": " + i.message);
            }
        }
        return res.errors.isEmpty();
    }

    static String songId(List<Chart> charts, ExportOptions o) {
        String id = o.songId == null ? "" : o.songId.trim();
        if (id.isEmpty()) id = Slug.songPath(charts.get(0).songName);
        id = Slug.songPath(id);
        id = Slug.fileName(id, "song");
        return id.toLowerCase(java.util.Locale.ROOT);
    }

    /** Difficulty as used in file names / keys. */
    static String diffKey(Chart c) {
        return Slug.fileName(c.difficultyName.trim().toLowerCase(java.util.Locale.ROOT), "normal");
    }

    /** Common warnings about audio, BPM mismatches, offsets. */
    static void commonWarnings(List<Chart> charts, ExportOptions o, ExportResult res, boolean supportsOffset, String engine) {
        Chart first = charts.get(0);
        for (Chart c : charts) {
            if (c.bpm != first.bpm)
                res.warnings.add("Os charts têm BPMs diferentes (" + Json.formatNumber(first.bpm) + " e " + Json.formatNumber(c.bpm) + "). " + engine + " pode usar apenas um BPM para a música; confira o resultado.");
            if (!c.instFile.equals(first.instFile))
                res.warnings.add("Os charts usam arquivos de música (Inst) diferentes; apenas o do primeiro chart será exportado.");
            if (!supportsOffset && c.audioOffsetMs != 0)
                res.warnings.add("O offset de áudio (" + Json.formatNumber(c.audioOffsetMs) + " ms) de \"" + c.difficultyName + "\" não pode ser exportado para " + engine + " (o formato não tem esse campo).");
        }
    }

    static void audioEntries(List<Chart> charts, ExportOptions o, ExportResult res, String pathPrefix, String instName, String voicesName) {
        if (!o.includeAudio) return;
        Chart c = charts.get(0);
        if (o.audioDir == null) {
            if (!c.instFile.isEmpty()) res.warnings.add("Áudio não incluído: pasta de áudio do projeto indisponível.");
            return;
        }
        addAudio(res, pathPrefix, instName, c.instFile, o.audioDir, "Inst");
        addAudio(res, pathPrefix, voicesName, c.voicesFile, o.audioDir, "Voices");
    }

    private static void addAudio(ExportResult res, String pathPrefix, String baseName, String file, File dir, String label) {
        if (file == null || file.isEmpty()) return;
        File f = new File(dir, file);
        if (!f.isFile()) {
            res.warnings.add("Arquivo de áudio " + label + " não encontrado no projeto (" + file + "); não incluído.");
            return;
        }
        String ext = Slug.extension(file);
        if (ext.isEmpty()) ext = "ogg";
        if (!ext.equals("ogg"))
            res.warnings.add("O áudio " + label + " está em ." + ext + ". As engines de FNF normalmente esperam .ogg; o app não converte áudio, então converta o arquivo (ex.: Audacity ou ffmpeg) antes de usar.");
        res.entries.add(ExportEntry.copy(pathPrefix + baseName + "." + ext, f));
    }

    /** Index of the section containing time t, using precomputed starts (length n+1). */
    static int sectionFor(double[] starts, double t) {
        int n = starts.length - 1;
        int lo = 0, hi = n - 1;
        if (t >= starts[n]) return n - 1;
        while (lo < hi) {
            int mid = (lo + hi + 1) >>> 1;
            if (starts[mid] <= t) lo = mid; else hi = mid - 1;
        }
        return lo;
    }

    static List<Note> sorted(Chart c) {
        List<Note> l = new ArrayList<Note>(c.notes);
        java.util.Collections.sort(l);
        return l;
    }

    static boolean sectionsNonUniform(Chart c) {
        for (com.chartmaker.core.model.Section s : c.sections) {
            if (!s.mustHit || s.gf || s.altAnim) return true;
        }
        return false;
    }

    static String json(Object o, ExportOptions opts) { return Json.write(o, opts.prettyJson) + "\n"; }
}
