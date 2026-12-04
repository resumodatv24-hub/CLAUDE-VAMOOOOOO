package com.chartmaker.core.model;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** A project holds one or several charts plus an optional cover image (stored as a file in the project folder). */
public final class Project {
    public String id = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    public String name = "Novo projeto";
    public long created = System.currentTimeMillis();
    public long modified = created;
    /** File name of the cover image inside the project folder ("" = none). */
    public String coverFile = "";
    public List<Chart> charts = new ArrayList<Chart>();

    public Chart findChart(String chartId) {
        for (Chart c : charts) if (c.id.equals(chartId)) return c;
        return null;
    }
}
