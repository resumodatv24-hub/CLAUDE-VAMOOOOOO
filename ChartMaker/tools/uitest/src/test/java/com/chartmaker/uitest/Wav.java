package com.chartmaker.uitest;

import java.io.DataOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Generates a WAV click track (no copyrighted audio). */
public final class Wav {
    public static File clickTrack(File f, double bpm, double seconds) throws IOException {
        int rate = 44100, n = (int) (rate * seconds);
        short[] pcm = new short[n];
        double beat = 60.0 / bpm;
        for (int i = 0; i < n; i++) {
            double t = i / (double) rate;
            double inBeat = t % beat;
            pcm[i] = (short) (inBeat < 0.03 ? Math.sin(2 * Math.PI * 1000 * t) * Math.exp(-inBeat * 120) * 20000 : 0);
        }
        try (DataOutputStream o = new DataOutputStream(new FileOutputStream(f))) {
            o.writeBytes("RIFF"); o.writeInt(Integer.reverseBytes(36 + n * 2)); o.writeBytes("WAVEfmt ");
            o.writeInt(Integer.reverseBytes(16)); o.writeShort(Short.reverseBytes((short) 1)); o.writeShort(Short.reverseBytes((short) 1));
            o.writeInt(Integer.reverseBytes(rate)); o.writeInt(Integer.reverseBytes(rate * 2));
            o.writeShort(Short.reverseBytes((short) 2)); o.writeShort(Short.reverseBytes((short) 16));
            o.writeBytes("data"); o.writeInt(Integer.reverseBytes(n * 2));
            for (short s : pcm) o.writeShort(Short.reverseBytes(s));
        }
        return f;
    }
}
