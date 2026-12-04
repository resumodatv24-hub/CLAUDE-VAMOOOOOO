package com.chartmaker.mobile.audio;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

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
        File cache = new File(audio.getParentFile(), audio.getName() + ".peaks");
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

    private byte[] decode(File audio) {
        MediaExtractor ex = new MediaExtractor();
        MediaCodec codec = null;
        try {
            ex.setDataSource(audio.getAbsolutePath());
            int track = -1;
            MediaFormat fmt = null;
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat f = ex.getTrackFormat(i);
                String mime = f.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) { track = i; fmt = f; break; }
            }
            if (track < 0) return null;
            ex.selectTrack(track);
            int sampleRate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            int channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            long durUs = fmt.containsKey(MediaFormat.KEY_DURATION) ? fmt.getLong(MediaFormat.KEY_DURATION) : 0;
            int buckets = durUs > 0 ? (int) (durUs / 1_000_000.0 * RATE) + 2 : 60 * 10 * RATE;
            buckets = Math.min(buckets, 60 * 30 * RATE); // max 30 minutes
            byte[] peaks = new byte[buckets];
            String mime = fmt.getString(MediaFormat.KEY_MIME);
            long[] frameCounter = {0};
            int[] curRate = {sampleRate, channels};

            if ("audio/raw".equals(mime)) {
                ByteBuffer buf = ByteBuffer.allocate(256 * 1024);
                while (!cancelled) {
                    buf.clear();
                    int n = ex.readSampleData(buf, 0);
                    if (n < 0) break;
                    buf.limit(n);
                    accumulate(buf, n, 2, curRate, frameCounter, peaks);
                    ex.advance();
                }
                return peaks;
            }

            codec = MediaCodec.createDecoderByType(mime);
            codec.configure(fmt, null, null, 0);
            codec.start();
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean inputDone = false, outputDone = false;
            int bytesPerSample = 2;
            while (!outputDone && !cancelled) {
                if (!inputDone) {
                    int ii = codec.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        ByteBuffer ib = codec.getInputBuffer(ii);
                        int n = ib == null ? -1 : ex.readSampleData(ib, 0);
                        if (n < 0) {
                            codec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                            inputDone = true;
                        } else {
                            codec.queueInputBuffer(ii, 0, n, ex.getSampleTime(), 0);
                            ex.advance();
                        }
                    }
                }
                int oi = codec.dequeueOutputBuffer(info, 10000);
                if (oi >= 0) {
                    ByteBuffer ob = codec.getOutputBuffer(oi);
                    if (ob != null && info.size > 0) {
                        ob.position(info.offset);
                        ob.limit(info.offset + info.size);
                        accumulate(ob, info.size, bytesPerSample, curRate, frameCounter, peaks);
                    }
                    codec.releaseOutputBuffer(oi, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true;
                } else if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat of = codec.getOutputFormat();
                    if (of.containsKey(MediaFormat.KEY_SAMPLE_RATE)) curRate[0] = of.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    if (of.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) curRate[1] = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    // "pcm-encoding" (API 24+): 4 = float
                    if (of.containsKey("pcm-encoding") && of.getInteger("pcm-encoding") == 4) bytesPerSample = 4;
                }
            }
            return cancelled ? null : peaks;
        } catch (Throwable e) {
            Log.w("ChartMaker", "waveform decode failed", e);
            return null;
        } finally {
            try { if (codec != null) { codec.stop(); codec.release(); } } catch (Throwable ignored) { }
            try { ex.release(); } catch (Throwable ignored) { }
        }
    }

    /** Adds PCM frames to the peak buckets. bytesPerSample 2 = int16, 4 = float. */
    private static void accumulate(ByteBuffer b, int size, int bytesPerSample, int[] rateCh, long[] frameCounter, byte[] peaks) {
        b.order(ByteOrder.LITTLE_ENDIAN);
        int ch = Math.max(1, rateCh[1]);
        int rate = Math.max(1, rateCh[0]);
        int frameBytes = ch * bytesPerSample;
        int frames = size / frameBytes;
        int start = b.position();
        for (int f = 0; f < frames; f++) {
            float peak = 0;
            int base = start + f * frameBytes;
            for (int c = 0; c < ch; c++) {
                float v;
                if (bytesPerSample == 2) v = Math.abs(b.getShort(base + c * 2) / 32768f);
                else v = Math.abs(b.getFloat(base + c * 4));
                if (v > peak) peak = v;
            }
            long idx = frameCounter[0] * WaveformLoader.RATE / rate;
            frameCounter[0]++;
            if (idx >= 0 && idx < peaks.length) {
                int q = Math.min(255, (int) (peak * 255));
                if (q > (peaks[(int) idx] & 255)) peaks[(int) idx] = (byte) q;
            }
        }
    }
}
