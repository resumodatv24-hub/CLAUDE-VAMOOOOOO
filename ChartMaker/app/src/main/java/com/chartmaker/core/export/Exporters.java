package com.chartmaker.core.export;

import java.util.ArrayList;
import java.util.List;

/** Registry of exporters. New engines are added by implementing Exporter and registering it here. */
public final class Exporters {
    private Exporters() {}

    public static List<Exporter> all() {
        List<Exporter> l = new ArrayList<Exporter>();
        l.add(new PsychV1Exporter());
        l.add(new PsychV073Exporter());
        l.add(new CodenameExporter());
        l.add(new VSliceExporter());
        return l;
    }

    public static Exporter byId(String id) {
        for (Exporter e : all()) if (e.id().equals(id)) return e;
        return null;
    }
}
