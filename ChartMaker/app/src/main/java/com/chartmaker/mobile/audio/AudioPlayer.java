package com.chartmaker.mobile.audio;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTimestamp;
import android.media.AudioTrack;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.util.Log;

import com.chartmaker.core.audio.BufferedSource;
import com.chartmaker.core.audio.Mixer;
import com.chartmaker.core.audio.PcmSource;
import com.chartmaker.core.audio.PlaybackClock;
import com.chartmaker.core.audio.WavSource;
import com.chartmaker.mobile.ui.Settings;

import java.io.File;

/**
 * Music playback locked to chart time (chart time = audio time + offset).
 *
 * Inst and Voices are decoded (WAV read directly, other formats through MediaCodec) and mixed by {@link Mixer}
 * into ONE streaming AudioTrack, so they can never drift apart, and the hit sounds / metronome clicks are mixed into
 * the same stream at the exact sample of each note. The clock comes from AudioTrack.getTimestamp (the frame that is
 * leaving the speaker right now), mapped back to chart time by the mixer, so it already includes the output latency
 * the device reports; {@link Settings#audioLatencyMs()} adds the user's own calibration on top.
 *
 * Without music the stream is just silence (plus ticks/metronome), so playing and testing still work.
 *
 * Decoding never happens on the audio thread: each track is decoded ahead by its own thread
 * ({@link BufferedSource}), so a slow or broken system decoder can cause silence but never stops the stream,
 * the clock or the screen.
 */
public final class AudioPlayer {
    public interface Listener { void onPrepared(double durationMs); void onError(String msg); }

    private static final String TAG = "ChartMaker";
    /** If the device gives no timestamps nor head movement for this long, fall back to the system clock. */
    private static final long NO_CLOCK_FALLBACK_NS = 700_000_000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final int outRate;
    private final Mixer mixer;
    private final PlaybackClock clock;
    private Listener listener;

    private boolean hasInst, hasVoices, loading;
    private double durationMs;
    private int loadGen;

    private boolean playing;
    private double pausedAt;
    private double startPos;
    private volatile long playNano;
    private boolean wallClock;
    /** The output never gave a position in this player: later streams use the system clock right away. */
    private boolean clocklessOutput;
    private long wallDelayNs = NO_CLOCK_FALLBACK_NS;
    private Stream stream;

    public AudioPlayer() {
        int r = 48000;
        try {
            int n = AudioTrack.getNativeOutputSampleRate(AudioManager.STREAM_MUSIC);
            if (n >= 8000 && n <= 192000) r = n;
        } catch (Throwable ignored) { }
        outRate = r;
        mixer = new Mixer(outRate);
        clock = new PlaybackClock(outRate);
    }

    public void setListener(Listener l) { listener = l; }

    // ------------------------------------------------------------------ loading

    /** Opens the tracks in the background; the listener gets onPrepared (or onError) on the main thread. */
    public void load(final File instFile, final File voicesFile) {
        final int gen = ++loadGen;
        loading = true;
        new Thread(new Runnable() {
            @Override public void run() {
                final PcmSource i = buffered(open(instFile), "Inst", gen);
                final PcmSource v = buffered(open(voicesFile), "Voices", gen);
                main.post(new Runnable() {
                    @Override public void run() {
                        if (gen != loadGen) { if (i != null) i.close(); if (v != null) v.close(); return; }
                        loading = false;
                        boolean wasPlaying = playing;
                        double t = position();
                        mixer.setSources(i, v);
                        hasInst = i != null;
                        hasVoices = v != null;
                        double d = 0;
                        if (i != null && i.lengthFrames() > 0) d = i.lengthFrames() * 1000.0 / i.sampleRate();
                        else if (v != null && v.lengthFrames() > 0) d = v.lengthFrames() * 1000.0 / v.sampleRate();
                        durationMs = d;
                        if (wasPlaying) play(t); // the music arrived while playing silence: restart at the same spot
                        if (listener == null) return;
                        if (instFile != null && instFile.isFile() && i == null)
                            listener.onError("Não foi possível tocar a música (formato não suportado ou arquivo corrompido).");
                        else if (hasInst || hasVoices) listener.onPrepared(durationMs);
                        if (voicesFile != null && voicesFile.isFile() && v == null)
                            listener.onError("Não foi possível tocar o arquivo de Voices (formato não suportado ou arquivo corrompido).");
                    }
                });
            }
        }, "ChartMaker-audio-load").start();
    }

    private PcmSource buffered(PcmSource s, final String name, final int gen) {
        if (s == null) return null;
        return new BufferedSource(s, name, new BufferedSource.Listener() {
            @Override public void onDecodeFailure(final String what, Throwable error) {
                Log.e(TAG, "decoding failed for good: " + what, error);
                main.post(new Runnable() {
                    @Override public void run() {
                        if (gen != loadGen || listener == null) return;
                        listener.onError("O decodificador do aparelho falhou num trecho do " + what
                                + ": ele vai tocar em silêncio. Se acontecer sempre, converta o arquivo para OGG ou WAV.");
                    }
                });
            }
        }, new Runnable() {
            @Override public void run() {
                try { Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO); } catch (Throwable ignored) { }
            }
        });
    }

    /** Duration of an audio file in ms using the same decoders as playback (0 when unreadable). */
    public static double probeDurationMs(File f) {
        PcmSource s = open(f);
        if (s == null) return 0;
        try { return s.lengthFrames() > 0 ? s.lengthFrames() * 1000.0 / s.sampleRate() : 0; }
        finally { s.close(); }
    }

    private static PcmSource open(File f) {
        if (f == null || !f.isFile()) return null;
        try {
            PcmSource s = WavSource.open(f);
            if (s != null) return s;
        } catch (Exception e) {
            Log.w(TAG, "WAV read failed, trying the system decoder", e);
        }
        return DecoderSource.open(f);
    }

    public boolean hasAudio() { return hasInst; }
    public boolean hasVoices() { return hasVoices; }
    public boolean isLoading() { return loading; }
    public double durationMs() { return durationMs; }
    public boolean isPlaying() { return playing; }
    public float speed() { return mixer.speed(); }

    // ------------------------------------------------------------------ settings

    public void setOffset(double ms) {
        if (ms == mixer.offsetMs()) return;
        double t = position();
        mixer.setOffsetMs(ms);
        if (playing) play(t); // flush audio rendered with the old offset
    }

    public void setVolume(float music, float fx) { mixer.setVolumes(music, music, fx); }
    public void setVolumes(float inst, float voices, float fx) { mixer.setVolumes(inst, voices, fx); }

    /** Changes the speed without moving the play head; the mixer records where it changed, so there is no drift. */
    public void setSpeed(float s) {
        if (!playing || stream == null || stream.track == null || wallClock) {
            double t = position();
            mixer.setSpeed(s);
            if (playing) play(t);
            else pausedAt = t;
            return;
        }
        mixer.setSpeed(s);
    }

    /** Sorted chart times that make a tick (immutable snapshot; build a new array when notes change). */
    public void setHitTimes(double[] sorted) { mixer.setHits(sorted); }
    public void setHitSounds(boolean on) { mixer.setHitsEnabled(on); }
    public void setBeats(double[] sorted, boolean[] strong) { mixer.setBeats(sorted, strong); }
    public void setMetronome(boolean on) { mixer.setMetronome(on); }

    // ------------------------------------------------------------------ transport

    /** Starts playing at chart time {@code fromChartMs} (may be negative: silence before the song). */
    public void play(double fromChartMs) {
        stopStream();
        playing = true;
        startPos = fromChartMs;
        pausedAt = fromChartMs;
        wallClock = clocklessOutput;
        wallDelayNs = clocklessOutput ? 0 : NO_CLOCK_FALLBACK_NS;
        mixer.start(fromChartMs);
        clock.reset();
        playNano = System.nanoTime();
        stream = new Stream();
        stream.start();
    }

    public void pause() {
        if (!playing) return;
        double t = position();
        stopStream();
        playing = false;
        pausedAt = t;
    }

    /** Moves the play head; keeps playing if it was playing. */
    public void seek(double chartMs) {
        if (playing) play(chartMs);
        else pausedAt = chartMs;
    }

    /** Chart time being heard now (what the editor draws at the play line). */
    public double position() {
        if (!playing) return pausedAt;
        long lat = (long) (Settings.audioLatencyMs() * 1e6);
        double f = heardFrame(System.nanoTime() - lat, true);
        double t = f <= 0 ? startPos : mixer.chartAt(f);
        pausedAt = t;
        return t;
    }

    /**
     * Chart time that was being heard when a touch happened (MotionEvent.getEventTime(), uptime ms), minus the user's
     * touch delay from the calibration. Used to judge taps in the test mode.
     */
    public double chartTimeAtTouch(long eventUptimeMs) { return chartTimeAtTouch(eventUptimeMs, true); }

    /** Same, optionally without removing the touch delay (the calibration measures that delay). */
    public double chartTimeAtTouch(long eventUptimeMs, boolean removeTapDelay) {
        if (!playing) return pausedAt;
        long nano = System.nanoTime() - (SystemClock.uptimeMillis() - eventUptimeMs) * 1_000_000L;
        long lat = (long) ((Settings.audioLatencyMs() + (removeTapDelay ? Settings.tapLatencyMs() : 0)) * 1e6);
        double f = heardFrame(nano - lat, false);
        return f <= 0 ? startPos : mixer.chartAt(f);
    }

    private double heardFrame(long nano, boolean smooth) {
        if (!wallClock && !clock.started() && System.nanoTime() - playNano > NO_CLOCK_FALLBACK_NS) {
            wallClock = true;
            clocklessOutput = true;
            Log.w(TAG, "audio output gives no position; using the system clock");
        }
        if (wallClock) return Math.max(0, (nano - playNano - wallDelayNs) * (double) outRate / 1e9);
        return smooth ? clock.smoothFrameAt(nano) : clock.rawFrameAt(nano);
    }

    /** True once sound is actually coming out (before that the play head waits at the start position). */
    public boolean audible() { return playing && (wallClock || clock.started()); }

    /** True when the device reports precise timestamps (otherwise the head position or system clock is used). */
    public boolean preciseClock() { return clock.usingTimestamps(); }

    public void release() {
        loadGen++;
        stopStream();
        playing = false;
        mixer.close();
        hasInst = hasVoices = false;
    }

    public static long uptime() { return SystemClock.uptimeMillis(); }

    private void stopStream() {
        Stream s = stream;
        stream = null;
        if (s == null) return;
        s.run = false;
        s.interrupt(); // ends the wait for the decoders at once
        try { s.join(400); } catch (InterruptedException ignored) { }
    }

    // ------------------------------------------------------------------ audio thread

    private final class Stream extends Thread {
        volatile boolean run = true;
        volatile AudioTrack track;

        Stream() { super("ChartMaker-audio"); }

        @Override public void run() {
            try { Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO); } catch (Throwable ignored) { }
            // let the decoders reach the start position first (the UI keeps showing the start meanwhile)
            if (!mixer.prepare(400) && run) Log.w(TAG, "decoders not ready at start; playing what is there");
            if (!run) return;
            playNano = System.nanoTime();
            AudioTrack t = createTrack();
            track = t;
            int chunk = Math.max(64, outRate / 200); // 5 ms
            short[] buf = new short[2 * chunk];
            int cap = t != null ? t.getBufferSizeInFrames() : outRate / 10;
            AudioTimestamp ts = new AudioTimestamp();
            long written = 0;
            int off = chunk; // nothing pending
            boolean started = false, tsOk = true, headOk = true, renderOk = true;
            long t0 = System.nanoTime();
            try {
                while (run) {
                    if (off >= chunk) {
                        try {
                            mixer.render(buf, chunk);
                        } catch (Throwable e) {
                            // never let one bad block stop the stream: play silence and keep the clock going
                            java.util.Arrays.fill(buf, (short) 0);
                            if (renderOk) { renderOk = false; Log.e(TAG, "render failed", e); }
                        }
                        off = 0;
                    }
                    int w;
                    if (t != null) {
                        w = t.write(buf, 2 * off, 2 * (chunk - off), AudioTrack.WRITE_NON_BLOCKING);
                        if (w < 0) { Log.w(TAG, "AudioTrack.write " + w); break; }
                        w /= 2;
                    } else w = chunk - off;
                    off += w;
                    written += w;
                    clock.setWritten(written);
                    if (!started && t != null && (w == 0 || written >= cap)) { t.play(); started = true; }
                    if (started) {
                        long now = System.nanoTime();
                        // each query may fail on its own on odd devices: keep the audio going regardless
                        if (tsOk) {
                            try { if (t.getTimestamp(ts)) clock.onTimestamp(ts.framePosition, ts.nanoTime); }
                            catch (Throwable e) { tsOk = false; Log.w(TAG, "getTimestamp failed", e); }
                        }
                        if (headOk) {
                            try { clock.onHead(t.getPlaybackHeadPosition() & 0xFFFFFFFFL, now); }
                            catch (Throwable e) { headOk = false; Log.w(TAG, "getPlaybackHeadPosition failed", e); }
                        }
                    }
                    // never run ahead of real time by more than the buffer (needed when write() doesn't block)
                    long allowed = (System.nanoTime() - t0) * outRate / 1_000_000_000L + cap;
                    if (w == 0 || written > allowed) SystemClock.sleep(3);
                }
            } catch (Throwable e) {
                Log.e(TAG, "audio thread", e);
            } finally {
                if (t != null) {
                    try { t.pause(); t.flush(); } catch (Throwable ignored) { }
                    try { t.release(); } catch (Throwable ignored) { }
                }
            }
        }

        private AudioTrack createTrack() {
            try {
                int min = AudioTrack.getMinBufferSize(outRate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT);
                int bytes = Math.max(min * 2, outRate * 4 * 90 / 1000); // ≥ 90 ms: room for decoder hiccups
                AudioTrack t = new AudioTrack.Builder()
                        .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                        .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(outRate).setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build())
                        .setBufferSizeInBytes(bytes)
                        .setTransferMode(AudioTrack.MODE_STREAM)
                        .build();
                if (t.getState() != AudioTrack.STATE_INITIALIZED) { t.release(); return null; }
                return t;
            } catch (Throwable e) {
                Log.e(TAG, "AudioTrack unavailable", e);
                return null;
            }
        }
    }
}
