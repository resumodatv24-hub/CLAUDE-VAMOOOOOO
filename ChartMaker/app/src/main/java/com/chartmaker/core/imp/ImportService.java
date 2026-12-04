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

/**
 * Recognizes Psych Engine (0.7.x legacy and 1.0 "psych_v1"), Codename Engine and V-Slice chart files and converts
 * them into the internal Chart model. Anything the editor cannot represent is reported in ImportResult.warnings.
 */
public final class ImportService {
    private ImportService() {}

    public enum Format { PSYCH_LEGACY, PSYCH_V1, CODENAME_CHART, CODENAME_META, VSLICE_CHART, VSLICE_METADATA, UNKNOWN }

    static final String[] PSYCH_DEFAULT_NOTE_TYPES = {"", "Alt Animation", "Hey!", "Hurt Note", "GF Sing", "No Animation"};

    // ------------------------------------------------------------------ detection

    public static Format detect(Object json) {
        Map<String, Object> o = Json.asObject(json);
        if (o == null) return Format.UNKNOWN;
        Object cn = o.get("codenameChart");
        if (Boolean.TRUE.equals(cn) || "true".equals(cn)) return Format.CODENAME_CHART;
        if (o.containsKey("version") && o.get("scrollSpeed") instanceof Map && o.get("notes") instanceof Map) return Format.VSLICE_CHART;
        if (o.containsKey("playData") && (o.containsKey("timeChanges") || o.containsKey("songName"))) return Format.VSLICE_METADATA;
        Map<String, Object> s = unwrapPsych(o);
        if (s != null && s.get("notes") instanceof List) {
            String f = Json.str(s.get("format"), null);
            return (f != null && f.startsWith("psych_v1")) ? Format.PSYCH_V1 : Format.PSYCH_LEGACY;
        }
        if (o.containsKey("strumLines")) return Format.CODENAME_CHART;
        if (o.containsKey("displayName") || o.containsKey("coopAllowed") || (o.containsKey("bpm") && o.containsKey("icon"))) return Format.CODENAME_META;
        return Format.UNKNOWN;
    }

    static Map<String, Object> unwrapPsych(Map<String, Object> o) {
        Object inner = o.get("song");
        if (inner instanceof Map) return Json.asObject(inner);
        return o;
    }

    public static String formatLabel(Format f) {
        switch (f) {
            case PSYCH_LEGACY: return "Psych Engine 0.7.x ou anterior";
            case PSYCH_V1: return "Psych Engine 1.0 (psych_v1)";
            case CODENAME_CHART: return "Codename Engine (chart)";
            case CODENAME_META: return "Codename Engine (meta.json)";
            case VSLICE_CHART: return "V-Slice (chart)";
            case VSLICE_METADATA: return "V-Slice (metadata)";
            default: return "desconhecido";
        }
    }

    // ------------------------------------------------------------------ main entry

    public static ImportResult importFiles(List<NamedText> files) {
        ImportResult res = new ImportResult();
        List<Object[]> parsed = new ArrayList<Object[]>(); // {NamedText, Object json, Format}
        Map<String, Object> codenameMeta = null;
        Map<String, Object> vsliceMeta = null;

        for (NamedText f : files) {
            Object json;
            try {
                json = Json.parse(f.text);
            } catch (Json.JsonException e) {
                res.errors.add(f.name + ": JSON inválido — " + e.getMessage());
                continue;
            }
            Format fmt = detect(json);
            res.detected.add(f.name + ": " + formatLabel(fmt));
            if (fmt == Format.UNKNOWN) {
                res.errors.add(f.name + ": formato não reconhecido (esperado chart de Psych Engine, Codename Engine ou V-Slice).");
                continue;
            }
            if (fmt == Format.CODENAME_META) codenameMeta = Json.asObject(json);
            else if (fmt == Format.VSLICE_METADATA) vsliceMeta = Json.asObject(json);
            else parsed.add(new Object[]{f, json, fmt});
        }

        for (Object[] p : parsed) {
            NamedText f = (NamedText) p[0];
            Format fmt = (Format) p[2];
            try {
                switch (fmt) {
                    case PSYCH_LEGACY: PsychImporter.importPsych(f.name, Json.asObject(p[1]), false, res); break;
                    case PSYCH_V1: PsychImporter.importPsych(f.name, Json.asObject(p[1]), true, res); break;
                    case CODENAME_CHART: CodenameImporter.importChart(f.name, Json.asObject(p[1]), codenameMeta, res); break;
                    case VSLICE_CHART: VSliceImporter.importChart(f.name, Json.asObject(p[1]), vsliceMeta, res); break;
                    default: break;
                }
            } catch (RuntimeException e) {
                res.errors.add(f.name + ": falha ao converter (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ")");
            }
        }
        if (parsed.isEmpty() && res.errors.isEmpty() && (codenameMeta != null || vsliceMeta != null)) {
            res.errors.add("Foi selecionado apenas um arquivo de metadados. Selecione também o arquivo de chart (junto, na mesma seleção).");
        }
        for (Chart c : res.charts) {
            c.sortNotes();
            c.ensureSections();
        }
        return res;
    }

    // ------------------------------------------------------------------ helpers shared by importers

    static String baseName(String fileName) {
        String n = fileName;
        int s = Math.max(n.lastIndexOf('/'), n.lastIndexOf('\\'));
        if (s >= 0) n = n.substring(s + 1);
        int d = n.lastIndexOf('.');
        if (d > 0) n = n.substring(0, d);
        return n;
    }

    static String clampDiff(String s) {
        String r = Slug.fileName(s == null ? "" : s.toLowerCase(Locale.ROOT), "normal");
        return r;
    }

    static void addDefaultSections(Chart c) {
        c.sections = new ArrayList<Section>();
        c.sections.add(new Section(4, true));
    }
}
