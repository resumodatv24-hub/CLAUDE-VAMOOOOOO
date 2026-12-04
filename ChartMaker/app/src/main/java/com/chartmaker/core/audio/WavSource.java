package com.chartmaker.core.audio;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;

/** Uncompressed WAV reader (PCM 8/16/24/32-bit integer or 32-bit float, any channel count; first two channels used). */
public final class WavSource implements PcmSource {
    private final RandomAccessFile f;
    private final int rate, channels, bytesPerSample, format;
    private final long dataStart, frames;
    private long pos;
    private byte[] raw = new byte[0];

    private WavSource(RandomAccessFile f, int rate, int channels, int bits, int format, long dataStart, long dataLen) {
        this.f = f;
        this.rate = rate;
        this.channels = channels;
        this.bytesPerSample = bits / 8;
        this.format = format;
        this.dataStart = dataStart;
        this.frames = dataLen / ((long) channels * bytesPerSample);
    }

    /** Opens the file, or returns null when it is not a WAV this class can read. */
    public static WavSource open(File file) throws IOException {
        RandomAccessFile f = new RandomAccessFile(file, "r");
        try {
            byte[] h = new byte[12];
            if (f.read(h) != 12 || !tag(h, 0, "RIFF") || !tag(h, 8, "WAVE")) { f.close(); return null; }
            int fmt = -1, ch = 0, rate = 0, bits = 0;
            long pos = 12, len = f.length();
            while (pos + 8 <= len) {
                f.seek(pos);
                byte[] c = new byte[8];
                f.readFully(c);
                long size = le32(c, 4) & 0xFFFFFFFFL;
                if (tag(c, 0, "fmt ")) {
                    byte[] b = new byte[(int) Math.min(size, 64)];
                    f.readFully(b);
                    fmt = le16(b, 0);
                    ch = le16(b, 2);
                    rate = le32(b, 4);
                    bits = le16(b, 14);
                    if (fmt == 0xFFFE && b.length >= 26) fmt = le16(b, 24); // WAVE_FORMAT_EXTENSIBLE: sub-format
                } else if (tag(c, 0, "data")) {
                    boolean ok = (fmt == 1 && (bits == 8 || bits == 16 || bits == 24 || bits == 32)) || (fmt == 3 && bits == 32);
                    if (!ok || ch < 1 || rate < 1000) { f.close(); return null; }
                    long dataLen = Math.min(size, len - pos - 8);
                    return new WavSource(f, rate, ch, bits, fmt, pos + 8, dataLen);
                }
                pos += 8 + size + (size & 1);
            }
            f.close();
            return null;
        } catch (IOException e) {
            f.close();
            throw e;
        }
    }

    private static boolean tag(byte[] b, int at, String s) {
        for (int i = 0; i < 4; i++) if (b[at + i] != s.charAt(i)) return false;
        return true;
    }
    static int le16(byte[] b, int at) { return (b[at] & 255) | ((b[at + 1] & 255) << 8); }
    static int le32(byte[] b, int at) { return (b[at] & 255) | ((b[at + 1] & 255) << 8) | ((b[at + 2] & 255) << 16) | ((b[at + 3] & 255) << 24); }

    @Override public int sampleRate() { return rate; }
    @Override public long lengthFrames() { return frames; }

    @Override public void seek(long frame) { pos = Math.max(0, frame); }

    @Override
    public int read(float[] out, int off, int n) throws IOException {
        if (pos >= frames || n <= 0) return 0;
        int count = (int) Math.min(n, frames - pos);
        int frameBytes = channels * bytesPerSample;
        int need = count * frameBytes;
        if (raw.length < need) raw = new byte[need];
        f.seek(dataStart + pos * frameBytes);
        f.readFully(raw, 0, need);
        for (int i = 0; i < count; i++) {
            int base = i * frameBytes;
            float l = sample(raw, base);
            float r = channels > 1 ? sample(raw, base + bytesPerSample) : l;
            out[off + 2 * i] = l;
            out[off + 2 * i + 1] = r;
        }
        pos += count;
        return count;
    }

    private float sample(byte[] b, int at) {
        switch (bytesPerSample) {
            case 1: return ((b[at] & 255) - 128) / 128f;
            case 2: return (short) le16(b, at) / 32768f;
            case 3: return (((b[at] & 255) << 8 | (b[at + 1] & 255) << 16 | b[at + 2] << 24) >> 8) / 8388608f;
            default: return format == 3 ? Float.intBitsToFloat(le32(b, at)) : le32(b, at) / 2147483648f;
        }
    }

    @Override public void close() { try { f.close(); } catch (IOException ignored) { } }
}
