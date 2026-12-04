package com.chartmaker.mobile.audio;

import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;

/**
 * Music playback synchronized to chart time.
 *
 * chart time = audio time + offset (offset > 0: the music starts later than the chart).
 * Playback uses MediaPlayer (streams from disk, low RAM). The position is interpolated between the coarse
 * MediaPlayer position updates so the grid scrolls smoothly. Without audio the clock still runs, so charts
 * can be played/tested anyway. Inst and Voices are kept in sync.
 */
public final class AudioPlayer {
    public interface Listener { void onPrepared(double durationMs); void onError(String msg); }

    private MediaPlayer inst, voices;
    private boolean instReady, voicesReady;
    private double durationMs = 0;
    private double offsetMs = 0;
    private float speed = 1f;
    private float volume = 1f;

    private boolean playing;
    /** Clock anchor: chart time at anchorNanos. */
    private double anchorTime;
    private long anchorNanos;
    private int lastMpPos = -1;
    private boolean audioStarted;
    /** MediaPlayer positions are ignored right after a seek/start (they may still report the old position). */
    private long ignoreMpUntil;
    private final Handler h = new Handler(Looper.getMainLooper());
    private Listener listener;

    public void setListener(Listener l) { listener = l; }

    public void load(File instFile, File voicesFile) {
        release();
        if (instFile != null && instFile.isFile()) inst = create(instFile, true);
        if (voicesFile != null && voicesFile.isFile()) voices = create(voicesFile, false);
    }

    private MediaPlayer create(File f, final boolean isInst) {
        try {
            final MediaPlayer mp = new MediaPlayer();
            mp.setDataSource(f.getAbsolutePath());
            mp.setOnPreparedListener(new MediaPlayer.OnPreparedListener() {
                @Override public void onPrepared(MediaPlayer m) {
                    if (isInst) {
                        instReady = true;
                        durationMs = m.getDuration();
                        if (listener != null) listener.onPrepared(durationMs);
                    } else voicesReady = true;
                    m.setVolume(volume, volume);
                }
            });
            mp.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                @Override public boolean onError(MediaPlayer m, int what, int extra) {
                    Log.e("ChartMaker", "MediaPlayer error " + what + "/" + extra);
                    if (isInst) { instReady = false; if (listener != null) listener.onError("Não foi possível tocar a música (formato não suportado ou arquivo corrompido)."); }
                    else voicesReady = false;
                    return true;
                }
            });
            mp.prepareAsync();
            return mp;
        } catch (Exception e) {
            Log.e("ChartMaker", "audio load failed", e);
            if (isInst && listener != null) listener.onError("Não foi possível abrir a música: " + e.getMessage());
            return null;
        }
    }

    public boolean hasAudio() { return inst != null && instReady; }
    public double durationMs() { return durationMs; }
    public boolean isPlaying() { return playing; }
    public float speed() { return speed; }

    public void setOffset(double ms) {
        double t = position();
        offsetMs = ms;
        if (playing) seek(t);
    }

    public void setVolume(float v) {
        volume = v;
        try { if (inst != null) inst.setVolume(v, v); if (voices != null) voices.setVolume(v, v); } catch (Exception ignored) { }
    }

    public void setSpeed(float s) {
        double t = position();
        speed = s;
        anchorTime = t;
        anchorNanos = System.nanoTime();
        if (playing && audioStarted) applySpeed();
    }

    private void applySpeed() {
        try {
            PlaybackParams p = new PlaybackParams();
            p.setSpeed(speed);
            if (inst != null && instReady) inst.setPlaybackParams(p);
            if (voices != null && voicesReady) voices.setPlaybackParams(p);
        } catch (Exception e) {
            Log.w("ChartMaker", "speed change not supported", e);
        }
    }

    /** Current chart time in ms. */
    public double position() {
        if (!playing) return anchorTime;
        long now = System.nanoTime();
        double clock = anchorTime + (now - anchorNanos) / 1e6 * speed;
        if (audioStarted && inst != null && instReady && now > ignoreMpUntil) {
            try {
                if (!inst.isPlaying()) return clock;
                int p = inst.getCurrentPosition();
                if (p != lastMpPos) {
                    // re-anchor on each fresh position report, smoothing small jitter
                    double audioChart = p + offsetMs;
                    if (Math.abs(audioChart - clock) > 30) {
                        anchorTime = audioChart;
                        anchorNanos = now;
                        clock = audioChart;
                    }
                    lastMpPos = p;
                }
            } catch (IllegalStateException ignored) { }
        }
        if (!audioStarted && playing && clock >= offsetMs && inst != null && instReady) startAudioAt(clock);
        return clock;
    }

    public void play(double fromChartMs) {
        anchorTime = fromChartMs;
        anchorNanos = System.nanoTime();
        playing = true;
        audioStarted = false;
        lastMpPos = -1;
        if (inst != null && instReady && fromChartMs >= offsetMs) startAudioAt(fromChartMs);
    }

    private void startAudioAt(double chartMs) {
        int a = (int) Math.max(0, Math.round(chartMs - offsetMs));
        if (durationMs > 0 && a >= durationMs) { audioStarted = true; return; }
        try {
            inst.seekTo(a);
            inst.start();
            if (voices != null && voicesReady) { voices.seekTo(a); voices.start(); }
            audioStarted = true;
            if (speed != 1f) applySpeed();
            anchorTime = chartMs;
            anchorNanos = System.nanoTime();
            ignoreMpUntil = anchorNanos + 300_000_000L;
            lastMpPos = -1;
            scheduleVoiceSync();
        } catch (IllegalStateException e) {
            Log.e("ChartMaker", "start failed", e);
            audioStarted = true; // keep clock running
        }
    }

    private final Runnable voiceSync = new Runnable() {
        @Override public void run() {
            if (!playing || voices == null || !voicesReady || inst == null || !instReady) return;
            try {
                int a = inst.getCurrentPosition(), b = voices.getCurrentPosition();
                if (Math.abs(a - b) > 60 && inst.isPlaying()) voices.seekTo(a);
            } catch (IllegalStateException ignored) { }
            h.postDelayed(this, 1000);
        }
    };

    private void scheduleVoiceSync() {
        h.removeCallbacks(voiceSync);
        if (voices != null) h.postDelayed(voiceSync, 1000);
    }

    public void pause() {
        double t = position();
        playing = false;
        anchorTime = t;
        audioStarted = false;
        h.removeCallbacks(voiceSync);
        try {
            if (inst != null && instReady && inst.isPlaying()) inst.pause();
            if (voices != null && voicesReady && voices.isPlaying()) voices.pause();
        } catch (IllegalStateException ignored) { }
    }

    /** Moves the play head; keeps playing if it was playing. */
    public void seek(double chartMs) {
        if (playing) {
            pause();
            play(chartMs);
        } else {
            anchorTime = chartMs;
        }
    }

    public void release() {
        playing = false;
        h.removeCallbacks(voiceSync);
        try { if (inst != null) inst.release(); } catch (Exception ignored) { }
        try { if (voices != null) voices.release(); } catch (Exception ignored) { }
        inst = null; voices = null;
        instReady = voicesReady = false;
    }

    public static long uptime() { return SystemClock.uptimeMillis(); }
}
