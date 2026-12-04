package com.chartmaker.core.audio;

/**
 * Turns the audio device's reports into "which output frame is being heard now".
 *
 * Primary source: timestamps (frame position presented at the speaker at a given System.nanoTime, i.e. Android's
 * AudioTrack.getTimestamp, which already includes the output latency the device reports). Fallback when the device
 * never gives timestamps: the playback head position (no latency information).
 *
 * {@link #smoothFrameAt} is what the screen uses: continuous, never goes backwards, and converges to the device
 * position without visible jumps (only errors above {@link #SNAP_MS} snap). {@link #rawFrameAt} is unsmoothed and is
 * used to time touches.
 */
public final class PlaybackClock {
    public static final double SNAP_MS = 40;
    private static final long HEAD_FALLBACK_NS = 400_000_000L;

    private final int rate;
    private boolean hasTs;
    private long tsFrame, tsNano;
    private long headFrame, headNano, firstHeadNano;
    private long maxFrame = Long.MAX_VALUE;

    private boolean haveOut;
    private double lastOut;
    private long lastNano;

    public PlaybackClock(int rate) { this.rate = rate; }

    public synchronized void reset() {
        hasTs = false;
        headFrame = 0; headNano = 0; firstHeadNano = 0;
        haveOut = false;
        maxFrame = Long.MAX_VALUE;
    }

    /** A device timestamp: {@code framePos} was presented at {@code nanoTime}. Ignored until audio is flowing. */
    public synchronized void onTimestamp(long framePos, long nanoTime) {
        if (framePos <= 0) return;
        if (hasTs && nanoTime < tsNano) return;
        hasTs = true;
        tsFrame = framePos;
        tsNano = nanoTime;
    }

    /** Playback head position (frames consumed by the device) observed at nanoNow. */
    public synchronized void onHead(long frames, long nanoNow) {
        if (frames <= 0) return;
        if (firstHeadNano == 0) firstHeadNano = nanoNow;
        if (frames != headFrame) { headFrame = frames; headNano = nanoNow; }
    }

    /** Frames written so far: the heard position can never pass this (underrun). */
    public synchronized void setWritten(long frames) { maxFrame = frames; }

    public synchronized boolean started() { return hasTs || (firstHeadNano != 0); }
    public synchronized boolean usingTimestamps() { return hasTs; }

    /** Unsmoothed heard output frame at nano (0 before the audio starts). */
    public synchronized double rawFrameAt(long nano) {
        double f;
        if (hasTs) f = tsFrame + (nano - tsNano) * (double) rate / 1e9;
        else if (firstHeadNano != 0 && nano - firstHeadNano > HEAD_FALLBACK_NS) f = headFrame + (nano - headNano) * (double) rate / 1e9;
        else f = 0;
        if (f < 0) f = 0;
        if (f > maxFrame) f = maxFrame;
        return f;
    }

    /** Smoothed heard output frame at nano, for drawing. */
    public synchronized double smoothFrameAt(long nano) {
        double raw = rawFrameAt(nano);
        if (!haveOut || raw == 0) {
            haveOut = raw > 0;
            lastOut = raw;
            lastNano = nano;
            return raw;
        }
        double pred = lastOut + (nano - lastNano) * (double) rate / 1e9;
        if (pred > maxFrame) pred = maxFrame;
        double err = raw - pred;
        double out;
        if (Math.abs(err) > SNAP_MS * rate / 1000.0) out = raw;
        else out = pred + err * 0.25;
        if (out < lastOut) out = lastOut;
        lastOut = out;
        lastNano = nano;
        return out;
    }
}
