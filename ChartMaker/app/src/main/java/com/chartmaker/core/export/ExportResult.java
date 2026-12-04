package com.chartmaker.core.export;

import java.util.ArrayList;
import java.util.List;

public final class ExportResult {
    public final List<ExportEntry> entries = new ArrayList<ExportEntry>();
    public final List<String> warnings = new ArrayList<String>();
    public final List<String> errors = new ArrayList<String>();

    public boolean ok() { return errors.isEmpty(); }
}
