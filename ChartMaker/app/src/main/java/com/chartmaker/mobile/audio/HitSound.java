package com.chartmaker.mobile.audio;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.util.Log;

/** Tiny synthesized "tick" played when the play head crosses a note (no audio assets needed). */
public final class HitSound {
    private AudioTrack track;

    public HitSound() {
        try {
            int rate = 44100;
            int n = rate * 35 / 1000;
            short[] pcm = new short[n];
            for (int i = 0; i < n; i++) {
                double t = i / (double) rate;
                double env = Math.exp(-t * 140);
                pcm[i] = (short) (Math.sin(2 * Math.PI * 1760 * t) * env * 0.45 * 32767);
            }
            track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(n * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build();
            track.write(pcm, 0, n);
        } catch (Throwable e) {
            Log.w("ChartMaker", "hit sound unavailable", e);
            track = null;
        }
    }

    public void play() {
        if (track == null) return;
        try {
            if (track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) track.stop();
            track.reloadStaticData();
            track.play();
        } catch (Throwable ignored) { }
    }

    public void release() {
        try { if (track != null) track.release(); } catch (Throwable ignored) { }
        track = null;
    }
}
