package com.chartmaker.mobile.audio;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Build;
import android.util.Log;

import com.chartmaker.core.audio.PcmSource;

import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;

/**
 * Streams a compressed audio file (OGG/MP3/M4A/...) as PCM through MediaExtractor + MediaCodec.
 * Only a few thousand frames are kept in memory. Seeking goes to the previous sync frame and decodes forward,
 * using the presentation timestamps to drop everything before the exact frame asked for.
 *
 * Blocking, and used from one thread at a time: during playback only by the decoder thread of
 * {@link com.chartmaker.core.audio.BufferedSource}, never by the audio thread.
 *
 * Robustness (device decoders differ a lot): all free input buffers are fed before waiting for output, a decoder
 * that makes no progress for {@link #STALL_NS} counts as broken, and a broken decoder (exception, error state or
 * stall) is released and created again at the same frame, up to {@link #MAX_RESTARTS} times in a row.
 */
final class DecoderSource implements PcmSource {
    private static final String TAG = "ChartMaker";
    private static final long WAIT_US = 10_000;
    private static final long STALL_NS = 1_500_000_000L;
    private static final int MAX_RESTARTS = 2;

    private final File file;
    private MediaExtractor ex;
    private MediaCodec codec;
    private int rate, channels;
    private boolean floatPcm;
    private long lengthFrames, durationUs = -1;
    /** Set once a seek by flush() was followed by a failure: from then on seeks create a new codec instead. */
    private boolean flushUnreliable;
    /** True from a flush() seek until the first decoded output after it. */
    private boolean afterFlush;

    private final MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
    private boolean inputDone, outputDone;

    /** Decoded frames waiting to be read (interleaved stereo) and the file frame of pend[0]. */
    private float[] pend = new float[2 * 4096];
    private int pendPos, pendLen;
    /** File frame of the next frame read() returns. */
    private long next;
    /** Frames before this are dropped (after a seek). */
    private long dropBefore;
    private boolean aligned;

    private DecoderSource(File file) { this.file = file; }

    /** Opens the file, or returns null when it has no decodable audio track. */
    static DecoderSource open(File f) {
        DecoderSource s = new DecoderSource(f);
        try {
            if (!s.startCodec(true)) { s.close(); return null; }
            // decode the first block now: the real output format (rate/channels/encoding) is only known then
            s.dropBefore = 0;
            s.aligned = false;
            s.fill();
            return s;
        } catch (Throwable e) {
            Log.w(TAG, "decoder open failed: " + f.getName(), e);
            s.close();
            return null;
        }
    }

    /** Creates the extractor and the codec (again, after a failure). Returns false if the file has no audio track. */
    private boolean startCodec(boolean first) throws IOException {
        release();
        ex = new MediaExtractor();
        ex.setDataSource(file.getAbsolutePath());
        int track = -1;
        MediaFormat fmt = null;
        for (int i = 0; i < ex.getTrackCount(); i++) {
            MediaFormat m = ex.getTrackFormat(i);
            String mime = m.getString(MediaFormat.KEY_MIME);
            if (mime != null && mime.startsWith("audio/")) { track = i; fmt = m; break; }
        }
        if (track < 0) return false;
        ex.selectTrack(track);
        String mime = fmt.getString(MediaFormat.KEY_MIME);
        codec = MediaCodec.createDecoderByType(mime);
        codec.configure(fmt, null, null, 0);
        codec.start();
        if (first) {
            rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            long durUs = fmt.containsKey(MediaFormat.KEY_DURATION) ? fmt.getLong(MediaFormat.KEY_DURATION) : -1;
            durationUs = durUs;
            lengthFrames = durUs > 0 ? durUs * rate / 1_000_000L : -1;
            String name = "?";
            try { name = codec.getName(); } catch (Throwable ignored) { }
            Log.i(TAG, "decoder " + name + " for " + mime + ", " + rate + " Hz, " + channels + " ch, " + durUs / 1000 + " ms: " + file.getName());
        }
        inputDone = outputDone = false;
        pendPos = pendLen = 0;
        return true;
    }

    /** Throws away the current codec and starts a new one at {@code frame}. */
    private void restartAt(long frame) throws IOException {
        Log.w(TAG, "restarting the decoder at frame " + frame + ": " + file.getName());
        try {
            if (!startCodec(false)) throw new IOException("no audio track");
        } catch (IOException e) {
            throw e;
        } catch (Throwable e) {
            throw new IOException("decoder restart failed", e);
        }
        try {
            if (frame > 0) ex.seekTo(frame * 1_000_000L / rate, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
        } catch (Throwable e) {
            throw new IOException("extractor seek failed", e);
        }
        afterFlush = false;
        dropBefore = frame;
        aligned = false;
        next = frame;
    }

    @Override public int sampleRate() { return rate; }
    @Override public long lengthFrames() { return lengthFrames; }

    @Override
    public void seek(long frame) throws IOException {
        if (frame < 0) frame = 0;
        // already decoded and still in the buffer: just move inside it
        if (aligned && frame >= next && frame < next + (pendLen - pendPos)) {
            pendPos += (int) (frame - next);
            next = frame;
            return;
        }
        if (flushUnreliable || codec == null) { restartAt(frame); return; }
        try {
            ex.seekTo(frame * 1_000_000L / rate, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            codec.flush();
            inputDone = outputDone = false;
            pendPos = pendLen = 0;
            afterFlush = true;
        } catch (Throwable e) {
            flushUnreliable = true;
            Log.w(TAG, "decoder seek failed", e);
            restartAt(frame);
            return;
        }
        dropBefore = frame;
        aligned = false;
        next = frame;
    }

    @Override
    public int read(float[] out, int off, int frames) throws IOException {
        int done = 0;
        while (done < frames) {
            if (pendPos >= pendLen) {
                if (outputDone) break;
                fill();
                if (pendPos >= pendLen && outputDone) break;
                continue;
            }
            int k = Math.min(frames - done, pendLen - pendPos);
            System.arraycopy(pend, 2 * pendPos, out, off + 2 * done, 2 * k); // off is an index into out, not a frame
            pendPos += k;
            done += k;
            next += k;
        }
        return done;
    }

    /** Decodes until at least one output buffer lands in pend (or the stream ends); restarts a broken codec. */
    private void fill() throws IOException {
        int restarts = 0;
        while (true) {
            try {
                decodeSome();
                return;
            } catch (Throwable e) {
                if (afterFlush && !flushUnreliable) {
                    Log.w(TAG, "decoder broke after flush(): seeks will restart it from now on");
                    flushUnreliable = true;
                }
                if (++restarts > MAX_RESTARTS) throw new IOException("decoder failed: " + e, e);
                Log.w(TAG, "decode error (" + restarts + ")", e);
                restartAt(next); // pend is empty here, so `next` is exactly the frame to continue from
            }
        }
    }

    private void decodeSome() {
        if (codec == null) throw new IllegalStateException("no codec");
        long lastProgress = System.nanoTime();
        while (!outputDone && pendPos >= pendLen) {
            boolean progress = false;
            // feed every free input buffer
            while (!inputDone) {
                int in = codec.dequeueInputBuffer(0);
                if (in < 0) break;
                ByteBuffer b = codec.getInputBuffer(in);
                b.clear();
                int n = ex.readSampleData(b, 0);
                if (n < 0) {
                    codec.queueInputBuffer(in, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                    inputDone = true;
                } else {
                    codec.queueInputBuffer(in, 0, n, ex.getSampleTime(), 0);
                    ex.advance();
                }
                progress = true;
            }
            // wait for output only when nothing else could be done
            int o = codec.dequeueOutputBuffer(info, progress ? 0 : WAIT_US);
            if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                MediaFormat f = codec.getOutputFormat();
                if (f.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                    rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    // e.g. HE-AAC: the decoder outputs twice the container's rate
                    if (durationUs > 0) lengthFrames = durationUs * rate / 1_000_000L;
                }
                if (f.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                if (Build.VERSION.SDK_INT >= 24 && f.containsKey(MediaFormat.KEY_PCM_ENCODING))
                    floatPcm = f.getInteger(MediaFormat.KEY_PCM_ENCODING) == 4; // AudioFormat.ENCODING_PCM_FLOAT
                progress = true;
            } else if (o >= 0) {
                try {
                    if (info.size > 0) consume(codec.getOutputBuffer(o), info.presentationTimeUs);
                } finally {
                    codec.releaseOutputBuffer(o, false);
                }
                if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true;
                afterFlush = false;
                progress = true;
            } else if (o == MediaCodec.INFO_OUTPUT_BUFFERS_CHANGED) {
                progress = true;
            }
            long now = System.nanoTime();
            if (progress) lastProgress = now;
            else if (now - lastProgress > STALL_NS) throw new IllegalStateException("decoder stalled");
        }
    }

    /** Converts one output buffer to stereo floats, dropping frames before the seek target. */
    private void consume(ByteBuffer raw, long ptsUs) {
        raw.position(info.offset);
        raw.limit(info.offset + info.size);
        ByteBuffer b = raw.slice().order(ByteOrder.nativeOrder());
        int ch = Math.max(1, channels);
        int frames = floatPcm ? b.remaining() / 4 / ch : b.remaining() / 2 / ch;
        long first;
        if (!aligned) {
            // the first buffer after a seek: its timestamp says which frame it starts at
            first = Math.round(ptsUs * (double) rate / 1_000_000.0);
        } else {
            first = next + (pendLen - pendPos); // continuous decoding: frames follow each other
        }
        int skip = 0;
        if (!aligned) {
            if (first + frames <= dropBefore) return; // all before the target
            skip = (int) Math.max(0, dropBefore - first);
            if (first > dropBefore) {
                // the decoder started after the target (stream starts late): pad with silence
                int gap = (int) Math.min(first - dropBefore, rate * 2L);
                ensureCap(gap);
                java.util.Arrays.fill(pend, 0, 2 * gap, 0f);
                pendPos = 0;
                pendLen = gap;
            }
            next = dropBefore;
            aligned = true;
        }
        int n = frames - skip;
        ensureCap(pendLen - pendPos + n);
        if (pendPos > 0) {
            System.arraycopy(pend, 2 * pendPos, pend, 0, 2 * (pendLen - pendPos));
            pendLen -= pendPos;
            pendPos = 0;
        }
        int w = 2 * pendLen;
        if (floatPcm) {
            java.nio.FloatBuffer fb = b.asFloatBuffer();
            for (int i = skip; i < frames; i++) {
                float l = fb.get(i * ch), r = ch > 1 ? fb.get(i * ch + 1) : l;
                pend[w++] = l;
                pend[w++] = r;
            }
        } else {
            ShortBuffer sb = b.asShortBuffer();
            for (int i = skip; i < frames; i++) {
                float l = sb.get(i * ch) / 32768f, r = ch > 1 ? sb.get(i * ch + 1) / 32768f : l;
                pend[w++] = l;
                pend[w++] = r;
            }
        }
        pendLen += n;
    }

    private void ensureCap(int frames) {
        if (2 * frames > pend.length) {
            float[] nb = new float[2 * Math.max(frames, pend.length)];
            System.arraycopy(pend, 0, nb, 0, 2 * pendLen);
            pend = nb;
        }
    }

    private void release() {
        if (codec != null) {
            try { codec.stop(); } catch (Throwable ignored) { }
            try { codec.release(); } catch (Throwable ignored) { }
            codec = null;
        }
        if (ex != null) {
            try { ex.release(); } catch (Throwable ignored) { }
            ex = null;
        }
    }

    @Override
    public void close() { release(); }
}
