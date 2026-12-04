package com.chartmaker.uitest;

import static com.chartmaker.uitest.Ui.*;
import static org.junit.Assert.*;

import com.chartmaker.mobile.audio.AudioPlayer;
import com.chartmaker.mobile.ui.Settings;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.io.File;

/**
 * AudioPlayer on the JVM: loading a WAV, play / pause / seek / speed, and the clock moving in real time.
 * Robolectric's AudioTrack plays nothing and gives no timestamps, so this checks the player's logic and its
 * fallbacks, not real sound or latency (that needs a phone).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34}, manifest = Config.NONE)
public class AudioTest {

    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }

    @Test public void playerTransport() throws Exception {
        Settings.init(RuntimeEnvironment.getApplication());
        File dir = new File(RuntimeEnvironment.getApplication().getCacheDir(), "a");
        dir.mkdirs();
        File wav = Wav.clickTrack(new File(dir, "click.wav"), 120, 12);
        final double[] prepared = {-1};
        final String[] err = {null};
        AudioPlayer p = new AudioPlayer();
        p.setListener(new AudioPlayer.Listener() {
            @Override public void onPrepared(double d) { prepared[0] = d; }
            @Override public void onError(String m) { err[0] = m; }
        });
        p.load(wav, null);
        for (int i = 0; i < 100 && prepared[0] < 0 && err[0] == null; i++) { sleep(20); idle(); }
        assertNull(err[0]);
        assertEquals("duração lida do WAV", 12000, prepared[0], 1);
        assertTrue(p.hasAudio());
        assertFalse(p.isPlaying());

        p.seek(3000);
        assertEquals(3000, p.position(), 0.001);
        p.setOffset(250);
        p.play(3000);
        assertTrue(p.isPlaying());
        sleep(1500);
        double t1 = p.position();
        System.out.println("  posição após 1,5 s tocando a partir de 3000 ms: " + t1 + " (relógio " + (p.preciseClock() ? "preciso" : "de reserva") + ")");
        assertTrue("o relógio andou: " + t1, t1 > 3300 && t1 < 4700);
        p.setSpeed(0.5f);
        double a = p.position();
        sleep(1000);
        double b = p.position();
        System.out.println("  em 0,5x, 1 s real avançou " + (b - a) + " ms do chart");
        assertTrue("velocidade 0,5x: " + (b - a), b - a > 350 && b - a < 700);
        p.pause();
        double paused = p.position();
        sleep(300);
        assertEquals("pausado não anda", paused, p.position(), 0.001);
        p.seek(8000);
        assertEquals(8000, p.position(), 0.001);
        p.release();
    }
}
