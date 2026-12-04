package com.chartmaker.mobile.audio;

import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import com.chartmaker.core.audio.PcmSource;
import com.chartmaker.core.audio.WavSource;

/**
 * Decodes an audio file in a background thread into a compact peak envelope (one byte per 1/RATE s).
 * PCM is never kept in memory; the envelope is cached next to the audio file (".peaks").
 */
public final class WaveformLoader {
    public static final int RATE = 100; // buckets per second (10 ms)

    public interface Callback { void onWaveform(byte[] peaks); }

    private volatile boolean cancelled;
    private Thread thread;

    public void load(final File audio, final Callback cb) {
        cancel();
        cancelled = false;
        final Handler main = new Handler(Looper.getMainLooper());
        thread = new Thread(new Runnable() {
            @Override public void run() {
                Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND);
                final byte[] peaks = compute(audio);
                if (peaks != null && !cancelled) {
                    main.post(new Runnable() { @Override public void run() { if (!cancelled) cb.onWaveform(peaks); } });
                }
            }
        }, "waveform");
        thread.start();
    }

    public void cancel() {
        cancelled = true;
        thread = null;
    }

    private byte[] compute(File audio) {
        File cache = new File(audio.getParentFile(), audio.getName() + ".peaks2");
        if (cache.isFile() && cache.lastModified() >= audio.lastModified() && cache.length() > 0 && cache.length() < 4_000_000) {
            try {
                byte[] b = new byte[(int) cache.length()];
                FileInputStream in = new FileInputStream(cache);
                int off = 0, r;
                while (off < b.length && (r = in.read(b, off, b.length - off)) > 0) off += r;
                in.close();
                if (off == b.length) return b;
            } catch (Exception ignored) { }
        }
        byte[] out = decode(audio);
        if (out != null && !cancelled) {
            try {
                FileOutputStream fo = new FileOutputStream(cache);
                fo.write(out);
                fo.close();
            } catch (Exception ignored) { }
        }
        return out;
    }

    /**
     * Decodes with the same sources the player uses (WAV read directly, else MediaCodec with timestamp alignment),
     * so the waveform lines up with what is heard.
     */
    private byte[] decode(File audio) {
        PcmSource src = null;
        try { src = WavSource.open(audio); } catch (Exception ignored) { }
        if (src == null) src = DecoderSource.open(audio);
        if (src == null) return null;
        try {
            int rate = src.sampleRate();
            long len = src.lengthFrames();
            int buckets = len > 0 ? (int) (len * RATE / rate) + 2 : 60 * 10 * RATE;
            buckets = Math.min(buckets, 60 * 30 * RATE); // max 30 minutes
            byte[] peaks = new byte[buckets];
            float[] buf = new float[2 * 4096];
            long frame = 0;
            src.seek(0);
            while (!cancelled) {
                int n = src.read(buf, 0, 4096);
                if (n <= 0) break;
                for (int i = 0; i < n; i++, frame++) {
                    float v = Math.max(Math.abs(buf[2 * i]), Math.abs(buf[2 * i + 1]));
                    long idx = frame * RATE / rate;
                    if (idx >= peaks.length) break;
                    int q = Math.min(255, (int) (v * 255));
                    if (q > (peaks[(int) idx] & 255)) peaks[(int) idx] = (byte) q;
                }
                if (frame * RATE / rate >= peaks.length) break;
            }
            return cancelled ? null : peaks;
        } catch (Throwable e) {
            Log.w("ChartMaker", "waveform decode failed", e);
            return null;
        } finally {
            src.close();
        }
    }
}
