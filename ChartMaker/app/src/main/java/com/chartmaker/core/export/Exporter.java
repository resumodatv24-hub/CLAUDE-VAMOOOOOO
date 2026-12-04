package com.chartmaker.core.export;

import com.chartmaker.core.model.Chart;

import java.util.List;

/** Translates internal charts into the files of one specific engine/version. */
public interface Exporter {
    /** Stable id, e.g. "psych_073". */
    String id();
    /** Human readable name. */
    String label();
    /** Short description of the produced file layout. */
    String layoutHint();
    ExportResult export(List<Chart> charts, ExportOptions options);
}
