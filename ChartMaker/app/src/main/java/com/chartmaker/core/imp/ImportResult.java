package com.chartmaker.core.imp;

import com.chartmaker.core.model.Chart;

import java.util.ArrayList;
import java.util.List;

public final class ImportResult {
    public final List<Chart> charts = new ArrayList<Chart>();
    /** Features of the source that the editor cannot represent (nothing is dropped silently). */
    public final List<String> warnings = new ArrayList<String>();
    public final List<String> errors = new ArrayList<String>();
    /** Detected formats, one entry per processed file ("arquivo: formato"). */
    public final List<String> detected = new ArrayList<String>();
}
