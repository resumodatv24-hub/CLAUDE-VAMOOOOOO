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
 * Used only from the audio thread (the Mixer serializes access).
 */
final class DecoderSource implements PcmSource {
    private static final String TAG = "ChartMaker";
    private static final long TIMEOUT_US = 5000;

    private final MediaExtractor ex;
    private final MediaCodec codec;
    private int rate, channels;
    private boolean floatPcm;
    private final long lengthFrames;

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

    private DecoderSource(MediaExtractor ex, MediaCodec codec, MediaFormat fmt) {
        this.ex = ex;
        this.codec = codec;
        rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
        channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
        long durUs = fmt.containsKey(MediaFormat.KEY_DURATION) ? fmt.getLong(MediaFormat.KEY_DURATION) : -1;
        lengthFrames = durUs > 0 ? durUs * rate / 1_000_000L : -1;
    }

    /** Opens the file, or returns null when it has no decodable audio track. */
    static DecoderSource open(File f) {
        MediaExtractor ex = new MediaExtractor();
        MediaCodec codec = null;
        try {
            ex.setDataSource(f.getAbsolutePath());
            int track = -1;
            MediaFormat fmt = null;
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat m = ex.getTrackFormat(i);
                String mime = m.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) { track = i; fmt = m; break; }
            }
            if (track < 0) { ex.release(); return null; }
            ex.selectTrack(track);
            codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
            codec.configure(fmt, null, null, 0);
            codec.start();
            DecoderSource s = new DecoderSource(ex, codec, fmt);
            // decode the first block now: the real output format (rate/channels/encoding) is only known then
            s.dropBefore = 0;
            s.aligned = false;
            s.fill();
            return s;
        } catch (Throwable e) {
            Log.w(TAG, "decoder open failed: " + f.getName(), e);
            try { if (codec != null) codec.release(); } catch (Throwable ignored) { }
            try { ex.release(); } catch (Throwable ignored) { }
            return null;
        }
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
        try {
            ex.seekTo(frame * 1_000_000L / rate, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            codec.flush();
        } catch (Throwable e) {
            throw new IOException("seek failed", e);
        }
        inputDone = outputDone = false;
        pendPos = pendLen = 0;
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
            System.arraycopy(pend, 2 * pendPos, out, 2 * (off + done), 2 * k);
            pendPos += k;
            done += k;
            next += k;
        }
        return done;
    }

    /** Decodes until at least one output buffer lands in pend (or the stream ends). */
    private void fill() throws IOException {
        try {
            int guard = 0;
            while (!outputDone && pendPos >= pendLen) {
                if (++guard > 2000) throw new IOException("decoder stalled");
                if (!inputDone) {
                    int in = codec.dequeueInputBuffer(TIMEOUT_US);
                    if (in >= 0) {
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
                    }
                }
                int o = codec.dequeueOutputBuffer(info, TIMEOUT_US);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat f = codec.getOutputFormat();
                    if (f.containsKey(MediaFormat.KEY_SAMPLE_RATE)) rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    if (f.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    if (Build.VERSION.SDK_INT >= 24 && f.containsKey(MediaFormat.KEY_PCM_ENCODING))
                        floatPcm = f.getInteger(MediaFormat.KEY_PCM_ENCODING) == 4; // AudioFormat.ENCODING_PCM_FLOAT
                } else if (o >= 0) {
                    if (info.size > 0) consume(codec.getOutputBuffer(o), info.presentationTimeUs);
                    codec.releaseOutputBuffer(o, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true;
                }
            }
        } catch (IOException e) {
            throw e;
        } catch (Throwable e) {
            Log.w(TAG, "decode error", e);
            outputDone = true;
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

    @Override
    public void close() {
        try { codec.stop(); } catch (Throwable ignored) { }
        try { codec.release(); } catch (Throwable ignored) { }
        try { ex.release(); } catch (Throwable ignored) { }
    }
}
