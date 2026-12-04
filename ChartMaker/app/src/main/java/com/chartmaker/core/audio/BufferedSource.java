package com.chartmaker.core.audio;

/**
 * Decodes another {@link PcmSource} ahead of playback in its own thread, into a ring buffer of about two seconds.
 *
 * The audio thread never waits for the decoder: {@link #seek} and {@link #read} return at once. When the decoder is
 * behind, read() returns fewer frames (0 included) and {@link #ended()} stays false: the mixer plays silence there and
 * keeps time, so a slow or broken decoder can cause a gap but never freezes playback or the screen.
 *
 * Decoder errors are retried (seeking again to the same frame) with a short pause; after {@link #MAX_FAILURES} in a
 * row the source counts as ended at that point (silence) until the next seek, and the listener is told once.
 */
public final class BufferedSource implements PcmSource {
    public interface Listener {
        /** Called on the decoder thread when decoding failed for good at some point of the file. */
        void onDecodeFailure(String name, Throwable error);
    }

    static final int MAX_FAILURES = 4;
    private static final int BLOCK = 2048;

    private final PcmSource inner;
    private final String name;
    private final Listener listener;
    private final int rate;
    private final long length;
    private final int cap;          // ring capacity in frames
    private final int skipAhead;    // a forward jump up to this far waits for the decoder instead of seeking it
    private final float[] ring;

    // guarded by this
    private int head, count;        // ring[head..] holds `count` frames starting at file frame readPos
    private long readPos;           // file frame of the next frame read() returns
    private long decPos;            // file frame the decoder produces next (or the pending seek target)
    private long seekReq = -1;      // pending seek for the decoder thread
    private int gen;                // bumps on every real seek: decoded data of an older generation is dropped
    private boolean ended, failed, closed, reported;
    private int failuresInRow;

    public BufferedSource(PcmSource inner, String name, Listener listener, final Runnable threadSetup) {
        this.inner = inner;
        this.name = name;
        this.listener = listener;
        rate = inner.sampleRate();
        length = inner.lengthFrames();
        cap = Math.max(16384, rate * 2);
        skipAhead = rate / 2;
        ring = new float[2 * cap];
        seekReq = 0;
        Thread t = new Thread(new Runnable() {
            @Override public void run() {
                if (threadSetup != null) try { threadSetup.run(); } catch (Throwable ignored) { }
                decodeLoop();
            }
        }, "ChartMaker-decode");
        t.setDaemon(true);
        t.start();
    }

    @Override public int sampleRate() { return rate; }
    @Override public long lengthFrames() { return length; }

    /** Never blocks. Small forward jumps let the decoder catch up instead of restarting it. */
    @Override
    public synchronized void seek(long frame) {
        if (frame < 0) frame = 0;
        if (closed) return;
        long writePos = readPos + count;
        if (frame >= readPos && frame <= writePos) {
            drop((int) (frame - readPos));
        } else if (frame > writePos && frame - decPos <= (failed ? 4L * skipAhead : skipAhead)) {
            // ahead of what is decoded but close: frames before it are dropped as they arrive
            // (after a failure, only a jump of 2 s or more, or backwards, tries the decoder again)
            readPos = frame;
            head = 0;
            count = 0;
        } else {
            gen++;
            seekReq = frame;
            decPos = frame;
            readPos = frame;
            head = 0;
            count = 0;
            ended = failed = false;
            failuresInRow = 0;
        }
        notifyAll();
    }

    /** Never blocks: copies what is already decoded (possibly nothing). */
    @Override
    public synchronized int read(float[] out, int off, int frames) {
        int n = Math.min(frames, count);
        int first = Math.min(n, cap - head);
        System.arraycopy(ring, 2 * head, out, off, 2 * first);
        if (n > first) System.arraycopy(ring, 0, out, off + 2 * first, 2 * (n - first));
        if (n > 0) { drop(n); notifyAll(); }
        return n;
    }

    /** True when the last read() returned less because there is nothing more here (end of file, or decoding gave up). */
    public synchronized boolean ended() { return count == 0 && seekReq < 0 && (ended || failed); }

    public synchronized int available() { return count; }

    /**
     * Waits until at least {@code frames} frames are ready at the read position (or the source ended), until
     * {@code deadlineNanos} (System.nanoTime) or until the thread is interrupted. Returns true when ready.
     */
    public synchronized boolean awaitData(int frames, long deadlineNanos) {
        while (!closed && count < frames && !(seekReq < 0 && (ended || failed))) {
            long left = deadlineNanos - System.nanoTime();
            if (left <= 0) return false;
            try { wait(Math.max(1, left / 1_000_000L)); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); return false; }
        }
        return true;
    }

    /** Stops the decoder thread; it closes the wrapped source itself. Never blocks. */
    @Override
    public synchronized void close() {
        closed = true;
        notifyAll();
    }

    private void drop(int n) {
        head = (head + n) % cap;
        count -= n;
        readPos += n;
    }

    // ------------------------------------------------------------------ decoder thread

    private void decodeLoop() {
        float[] tmp = new float[2 * BLOCK];
        long pos = 0;
        boolean needSeek = false;
        int myGen;
        try {
            while (true) {
                synchronized (this) {
                    while (!closed && seekReq < 0 && (ended || failed || count > cap - BLOCK)) {
                        try { wait(); } catch (InterruptedException e) { return; }
                    }
                    if (closed) return;
                    if (seekReq >= 0) {
                        pos = seekReq;
                        seekReq = -1;
                        needSeek = true;
                    }
                    myGen = gen;
                }
                int n;
                try {
                    if (needSeek) { inner.seek(pos); needSeek = false; }
                    n = inner.read(tmp, 0, BLOCK);
                } catch (Throwable e) {
                    needSeek = true; // retry from the same frame with a fresh seek
                    boolean gaveUp;
                    synchronized (this) {
                        if (gen != myGen) continue;
                        gaveUp = ++failuresInRow >= MAX_FAILURES;
                        if (gaveUp) { failed = true; notifyAll(); }
                    }
                    if (gaveUp) report(e);
                    else sleepQuietly(30L * failuresInRow);
                    continue;
                }
                synchronized (this) {
                    if (gen != myGen) continue; // a seek came while decoding: this block is stale
                    failuresInRow = 0;
                    if (n <= 0) { ended = true; notifyAll(); continue; }
                    append(pos, tmp, n);
                    pos += n;
                    decPos = pos;
                    notifyAll();
                }
            }
        } finally {
            try { inner.close(); } catch (Throwable ignored) { }
        }
    }

    /** Appends decoded frames [from, from + n), keeping only the part at or after the write position. */
    private void append(long from, float[] src, int n) {
        long writePos = readPos + count;
        int skip = 0;
        if (from < writePos) {
            skip = (int) Math.min(n, writePos - from);
        } else if (from > writePos) {
            // the decoder is past the write position (should not happen): fill the hole with silence
            int gap = (int) Math.min(from - writePos, cap - count);
            for (int i = 0; i < gap; i++) put(0f, 0f);
        }
        for (int i = skip; i < n && count < cap; i++) put(src[2 * i], src[2 * i + 1]);
    }

    private void put(float l, float r) {
        int idx = (head + count) % cap;
        ring[2 * idx] = l;
        ring[2 * idx + 1] = r;
        count++;
    }

    private void report(Throwable e) {
        synchronized (this) {
            if (reported) return;
            reported = true;
        }
        if (listener != null) try { listener.onDecodeFailure(name, e); } catch (Throwable ignored) { }
    }

    private static void sleepQuietly(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
