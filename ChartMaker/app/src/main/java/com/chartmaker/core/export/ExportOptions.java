package com.chartmaker.core.export;

import java.io.File;

public final class ExportOptions {
    /** Optional root folder inside the package (e.g. the mod folder name). Empty = no root folder. */
    public String rootFolder = "";
    /** Song folder/id used for data and audio paths. Empty = derived from the first chart's song name. */
    public String songId = "";
    public boolean includeAudio = true;
    public boolean prettyJson = true;
    /** Folder where audio files referenced by charts live. */
    public File audioDir = null;
    /** Psych Engine only: put "normal" in the file name too (song-normal.json) instead of song.json. */
    public boolean psychSuffixOnNormal = false;
}
