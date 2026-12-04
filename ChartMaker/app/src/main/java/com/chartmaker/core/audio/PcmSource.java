package com.chartmaker.core.audio;

import java.io.IOException;

/** A seekable stream of audio frames, always delivered as interleaved stereo floats (-1..1). */
public interface PcmSource {
    int sampleRate();

    /** Total length in frames, or -1 when unknown. */
    long lengthFrames();

    /** The next {@link #read} starts at {@code frame} (0 = start of the file). Frames past the end read as silence. */
    void seek(long frame) throws IOException;

    /**
     * Reads up to {@code frames} stereo frames into out[off..]; returns the number read (0 = end of stream).
     * {@code off} is an index into {@code out} (a float position, i.e. 2 × the frame), not a frame number:
     * frame i goes to out[off + 2i] and out[off + 2i + 1].
     */
    int read(float[] out, int off, int frames) throws IOException;

    void close();
}
