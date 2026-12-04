package com.chartmaker.core.audio;

import java.io.IOException;
import java.util.ArrayList;

/**
 * Renders the editor/test-mode audio stream: Inst + Voices (sample-locked to each other), note "hit" ticks and
 * metronome clicks, all mixed into one stereo stream at the output sample rate.
 *
 * Time model: chart time = audio time + offset. The stream starts at a chart time ({@link #start}) and every output
 * frame advances chart time by speed / outRate seconds. Speed changes only take effect at chunk boundaries and are
 * recorded as markers, so {@link #chartAt} maps any output frame back to chart time exactly (no drift).
 *
 * Changing speed resamples the audio (the pitch follows the speed, like the Psych Engine chart editor).
 * Thread use: render() on the audio thread; setters and chartAt() from any thread.
 */
public final class Mixer {
    public final int outRate;

    private final Track inst = new Track(), voices = new Track();
    private volatile double offsetMs;
    private volatile float pendingSpeed = 1f;
    private float speed = 1f;
    private volatile float instVol = 1f, voicesVol = 1f, fxVol = 0.9f;

    private volatile double[] hits = new double[0];
    private volatile boolean hitsOn;
    private volatile double[] beats = new double[0];
    private volatile boolean[] strong = new boolean[0];
    private volatile boolean metronomeOn;

    private final float[] tick, clickStrong, clickWeak;

    // stream position (audio thread)
    private double chartMs;
    private long outFrames;
    private float[] mix = new float[0];

    // speed markers: output frame → chart time (guarded by markLock, so the UI thread never waits for a decode)
    private final Object markLock = new Object();
    private double[] mOut = new double[16], mChart = new double[16];
    private float[] mSpeed = new float[16];
    private int mCount;

    private static final class Shot { final float[] buf; final long start; final float gain; Shot(float[] b, long s, float g) { buf = b; start = s; gain = g; } }
    private final ArrayList<Shot> shots = new ArrayList<Shot>();

    public Mixer(int outRate) {
        this.outRate = outRate;
        tick = synth(outRate, 0.045, new double[]{2093, 4186}, new double[]{0.55, 0.18}, 95, 0.25);
        clickStrong = synth(outRate, 0.05, new double[]{1568, 3136}, new double[]{0.6, 0.15}, 70, 0);
        clickWeak = synth(outRate, 0.035, new double[]{1047}, new double[]{0.45}, 110, 0);
        start(0);
    }

    /** Short percussive sound: a few partials with exponential decay plus an optional noise transient. */
    static float[] synth(int rate, double seconds, double[] hz, double[] amp, double decay, double noise) {
        int n = (int) (rate * seconds);
        float[] b = new float[n];
        java.util.Random r = new java.util.Random(3);
        for (int i = 0; i < n; i++) {
            double t = i / (double) rate;
            double v = 0;
            for (int k = 0; k < hz.length; k++) v += Math.sin(2 * Math.PI * hz[k] * t) * amp[k];
            v += (r.nextDouble() * 2 - 1) * noise * Math.exp(-t * 400);
            double attack = Math.min(1, i / (rate * 0.0015));
            b[i] = (float) (v * Math.exp(-t * decay) * attack);
        }
        return b;
    }

    // ------------------------------------------------------------------ configuration

    /** Either source may be null (silence). The mixer takes ownership and closes old sources. */
    public synchronized void setSources(PcmSource instSrc, PcmSource voicesSrc) {
        inst.set(instSrc);
        voices.set(voicesSrc);
    }

    public void setOffsetMs(double ms) { offsetMs = ms; }
    public double offsetMs() { return offsetMs; }
    public void setSpeed(float s) { pendingSpeed = Math.max(0.1f, Math.min(4f, s)); }
    public float speed() { return pendingSpeed; }
    public void setVolumes(float instV, float voicesV, float fxV) { instVol = instV; voicesVol = voicesV; fxVol = fxV; }

    /** Sorted note times that produce a tick (chart ms). */
    public void setHits(double[] sortedTimes) { hits = sortedTimes == null ? new double[0] : sortedTimes; }
    public void setHitsEnabled(boolean on) { hitsOn = on; }
    /** Sorted beat times (chart ms) and which ones are section starts (louder click). */
    public void setBeats(double[] sortedTimes, boolean[] isStrong) {
        beats = sortedTimes == null ? new double[0] : sortedTimes;
        strong = isStrong == null ? new boolean[beats.length] : isStrong;
    }
    public void setMetronome(boolean on) { metronomeOn = on; }

    /** Length of the longest track in chart time (offset included), or 0. */
    public double contentEndChartMs() {
        double a = inst.lengthMs(), b = voices.lengthMs();
        double m = Math.max(a, b);
        return m > 0 ? m + offsetMs : 0;
    }

    public boolean hasInst() { return inst.src != null; }
    public boolean hasVoices() { return voices.src != null; }

    // ------------------------------------------------------------------ stream

    /** Starts a new stream at chart time t: output frame 0 = chart time t. */
    public synchronized void start(double t) {
        speed = pendingSpeed;
        chartMs = t;
        outFrames = 0;
        synchronized (markLock) {
            mCount = 0;
            addMarker(0, t, speed);
        }
        shots.clear();
        inst.invalidate();
        voices.invalidate();
    }

    private void addMarker(double out, double chart, float sp) {
        if (mCount == mOut.length) {
            // keep the first marker and the newest half (old markers are only needed for frames already heard)
            int keep = mOut.length / 2;
            System.arraycopy(mOut, mCount - keep, mOut, 1, keep - 1);
            System.arraycopy(mChart, mCount - keep, mChart, 1, keep - 1);
            System.arraycopy(mSpeed, mCount - keep, mSpeed, 1, keep - 1);
            mCount = keep;
        }
        mOut[mCount] = out; mChart[mCount] = chart; mSpeed[mCount] = sp;
        mCount++;
    }

    /** Chart time (ms) of output frame {@code frame} of the current stream. */
    public double chartAt(double frame) {
        synchronized (markLock) {
            int i = mCount - 1;
            while (i > 0 && mOut[i] > frame) i--;
            return mChart[i] + (frame - mOut[i]) * 1000.0 / outRate * mSpeed[i];
        }
    }

    public synchronized long framesRendered() { return outFrames; }

    /** Chart time of the next frame to be rendered. */
    public synchronized double renderedChartMs() { return chartMs; }

    /** Renders {@code n} stereo frames (interleaved 16-bit) into out. */
    public void render(short[] out, int n) throws IOException {
        float[] m = mixBuffer(n);
        renderFloat(m, n);
        for (int i = 0; i < 2 * n; i++) {
            float v = m[i];
            if (v > 1f) v = 1f; else if (v < -1f) v = -1f;
            out[i] = (short) (v * 32767f);
        }
    }

    private float[] mixBuffer(int n) {
        if (mix.length < 2 * n) mix = new float[2 * n];
        return mix;
    }

    /** Renders {@code n} stereo frames as floats (mostly for tests). */
    public synchronized void renderFloat(float[] m, int n) throws IOException {
        float sp = pendingSpeed;
        if (sp != speed) {
            speed = sp;
            synchronized (markLock) { addMarker(outFrames, chartMs, speed); }
        }
        java.util.Arrays.fill(m, 0, 2 * n, 0f);
        double msPerFrame = 1000.0 / outRate * speed;
        double t0 = chartMs, t1 = chartMs + n * msPerFrame;
        double audio0 = t0 - offsetMs;
        inst.mixInto(m, n, audio0, msPerFrame, instVol);
        voices.mixInto(m, n, audio0, msPerFrame, voicesVol);

        if (hitsOn) schedule(hits, null, t0, t1, msPerFrame, tick, tick, 1f);
        if (metronomeOn) schedule(beats, strong, t0, t1, msPerFrame, clickStrong, clickWeak, 1f);
        float g = fxVol;
        for (int s = shots.size() - 1; s >= 0; s--) {
            Shot sh = shots.get(s);
            long from = Math.max(outFrames, sh.start);
            for (long f = from; f < outFrames + n; f++) {
                int k = (int) (f - sh.start);
                if (k >= sh.buf.length) break;
                float v = sh.buf[k] * sh.gain * g;
                int i = (int) (f - outFrames);
                m[2 * i] += v;
                m[2 * i + 1] += v;
            }
            if (outFrames + n - sh.start >= sh.buf.length) shots.remove(s);
        }
        chartMs = t1;
        outFrames += n;
    }

    private void schedule(double[] times, boolean[] strongFlags, double t0, double t1, double msPerFrame, float[] a, float[] b, float gain) {
        int i = lowerBound(times, t0);
        double last = Double.NaN;
        for (; i < times.length && times[i] < t1; i++) {
            if (times[i] == last) continue; // several notes at the same instant → one tick
            last = times[i];
            long at = outFrames + Math.round((times[i] - t0) / msPerFrame);
            boolean st = strongFlags != null && i < strongFlags.length && strongFlags[i];
            shots.add(new Shot(st ? a : b, at, gain));
        }
    }

    /** First index with times[i] >= t. */
    public static int lowerBound(double[] times, double t) {
        int lo = 0, hi = times.length;
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (times[mid] < t) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    public synchronized void close() {
        inst.set(null);
        voices.set(null);
    }

    /** Read/seek errors of non-buffered sources so far (each one became a moment of silence). */
    public int trackErrors() { return inst.errors + voices.errors; }

    /**
     * Called by the audio thread after {@link #start} and before the first render: points buffered sources at the
     * start position and waits (without holding the mixer lock, so the UI never waits) until they have audio there.
     * Returns false on timeout or interrupt; playback can start anyway (silence until the decoder catches up).
     */
    public boolean prepare(long timeoutMs) {
        BufferedSource a, b;
        synchronized (this) {
            double audio0 = chartMs - offsetMs;
            a = inst.prepare(audio0);
            b = voices.prepare(audio0);
        }
        long deadline = System.nanoTime() + timeoutMs * 1_000_000L;
        boolean ok = true;
        if (a != null) ok = a.awaitData(Math.max(1, a.sampleRate() / 10), deadline);
        if (b != null) ok &= b.awaitData(Math.max(1, b.sampleRate() / 10), deadline);
        return ok;
    }

    // ------------------------------------------------------------------ one track with resampling

    private static final class Track {
        PcmSource src;
        int rate;
        long length;
        float[] buf = new float[2 * 8192];
        long bufStart = -1;
        int bufLen;
        boolean eof;
        int errors;

        void set(PcmSource s) {
            if (src != null && src != s) src.close();
            src = s;
            rate = s == null ? 0 : s.sampleRate();
            length = s == null ? 0 : s.lengthFrames();
            invalidate();
        }

        void invalidate() { bufStart = -1; bufLen = 0; eof = false; }

        double lengthMs() { return src == null || length <= 0 ? 0 : length * 1000.0 / rate; }

        /** Adds n output frames starting at audio time audio0 (ms), advancing msPerFrame per output frame. */
        void mixInto(float[] m, int n, double audio0, double msPerFrame, float vol) throws IOException {
            if (src == null || vol <= 0) return;
            double p0 = audio0 * rate / 1000.0;
            double step = msPerFrame * rate / 1000.0;
            double pEnd = p0 + (n - 1) * step;
            if (pEnd + 1 < 0) return; // all before the start of the audio
            if (length > 0 && p0 >= length) return;
            long need0 = (long) Math.floor(Math.max(0, p0));
            long need1 = (long) Math.floor(Math.max(0, pEnd)) + 1;
            try {
                ensure(need0, need1);
            } catch (Throwable e) {
                // a broken source never stops the stream: this block is silent, the next one tries again
                errors++;
                invalidate();
                return;
            }
            for (int i = 0; i < n; i++) {
                double p = p0 + i * step;
                if (p < 0) continue;
                long f = (long) p;
                float frac = (float) (p - f);
                int a = (int) (f - bufStart), b = a + 1;
                float l0 = 0, r0 = 0, l1 = 0, r1 = 0;
                if (a >= 0 && a < bufLen) { l0 = buf[2 * a]; r0 = buf[2 * a + 1]; }
                if (b >= 0 && b < bufLen) { l1 = buf[2 * b]; r1 = buf[2 * b + 1]; }
                m[2 * i] += (l0 + (l1 - l0) * frac) * vol;
                m[2 * i + 1] += (r0 + (r1 - r0) * frac) * vol;
            }
        }

        /** Makes the buffer hold source frames [f0, f1] (inclusive) when they exist. */
        private void ensure(long f0, long f1) throws IOException {
            int span = (int) (f1 - f0 + 1);
            if (2 * span > buf.length) buf = new float[2 * Math.max(span * 2, 8192)];
            boolean inside = bufStart >= 0 && f0 >= bufStart && f1 < bufStart + bufLen;
            if (inside) return;
            if (bufStart >= 0 && f0 >= bufStart && f0 <= bufStart + bufLen && !(eof && f1 >= bufStart + bufLen)) {
                // sequential: keep the overlap, read the rest
                int drop = (int) (f0 - bufStart);
                int keep = bufLen - drop;
                System.arraycopy(buf, 2 * drop, buf, 0, 2 * keep);
                bufStart = f0;
                bufLen = keep;
            } else if (bufStart >= 0 && eof && f0 >= bufStart && f0 <= bufStart + bufLen) {
                return; // past the end: what we have is all there is
            } else {
                src.seek(f0);
                bufStart = f0;
                bufLen = 0;
                eof = false;
            }
            int cap = buf.length / 2;
            while (!eof && bufLen < cap) {
                int r = src.read(buf, 2 * bufLen, cap - bufLen);
                if (r <= 0) {
                    // a buffered source that is only behind is not the end: those frames play as silence
                    if (!(src instanceof BufferedSource) || ((BufferedSource) src).ended()) eof = true;
                    break;
                }
                bufLen += r;
            }
        }

        /** Seeks a buffered source to the frame at audio time audio0 (ms); returns it, or null if nothing to wait for. */
        BufferedSource prepare(double audio0) {
            if (!(src instanceof BufferedSource)) return null;
            long f = (long) Math.floor(Math.max(0, audio0 * rate / 1000.0));
            if (length > 0 && f >= length) return null;
            BufferedSource b = (BufferedSource) src;
            try { b.seek(f); } catch (Throwable e) { return null; }
            return b;
        }
    }
}
