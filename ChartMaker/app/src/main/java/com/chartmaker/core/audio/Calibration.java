package com.chartmaker.core.audio;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Math for the "Calibrar áudio" test and the "Descobrir BPM" (tap tempo) tool. Times in ms. */
public final class Calibration {
    private Calibration() {}

    public static final class Result {
        /** Mean delay of the taps after the clicks (ms, positive = taps arrive late). */
        public final double meanMs;
        public final double spreadMs;
        public final int used, total;
        Result(double m, double s, int u, int t) { meanMs = m; spreadMs = s; used = u; total = t; }
        public boolean reliable() { return used >= 6 && spreadMs <= 45; }
    }

    /**
     * Matches every tap to the nearest click (within half the click period), drops outliers (more than 2.5 MAD from
     * the median, or more than 250 ms away) and averages the rest.
     */
    public static Result tapDelay(double[] clicks, double[] taps) {
        if (clicks.length < 2 || taps.length == 0) return new Result(0, 999, 0, taps.length);
        double period = (clicks[clicks.length - 1] - clicks[0]) / (clicks.length - 1);
        List<Double> d = new ArrayList<Double>();
        for (double t : taps) {
            int i = Mixer.lowerBound(clicks, t);
            double best = Double.MAX_VALUE;
            for (int k = Math.max(0, i - 1); k <= Math.min(clicks.length - 1, i); k++) {
                double x = t - clicks[k];
                if (Math.abs(x) < Math.abs(best)) best = x;
            }
            if (Math.abs(best) <= Math.min(250, period / 2)) d.add(best);
        }
        if (d.isEmpty()) return new Result(0, 999, 0, taps.length);
        double med = median(d);
        List<Double> dev = new ArrayList<Double>();
        for (double x : d) dev.add(Math.abs(x - med));
        double mad = Math.max(4, median(dev));
        double sum = 0, sq = 0;
        int n = 0;
        for (double x : d) if (Math.abs(x - med) <= 2.5 * mad) { sum += x; sq += x * x; n++; }
        double mean = sum / n;
        double sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
        return new Result(mean, sd, n, taps.length);
    }

    static double median(List<Double> l) {
        double[] a = new double[l.size()];
        for (int i = 0; i < a.length; i++) a[i] = l.get(i);
        Arrays.sort(a);
        int m = a.length / 2;
        return a.length % 2 == 1 ? a[m] : (a[m - 1] + a[m]) / 2;
    }

    public static final class Tempo {
        public final double bpm;
        /** Time (ms) of a beat on the tapped grid, in the same time base as the taps. */
        public final double phaseMs;
        /** Typical timing error of the taps against the fitted grid (ms). */
        public final double errorMs;
        public final int taps;
        Tempo(double b, double p, double e, int n) { bpm = b; phaseMs = p; errorMs = e; taps = n; }
    }

    /**
     * Tap tempo: assigns each tap a beat number (skipped beats allowed) and fits a straight line through
     * (beat number, time). Returns null with fewer than 4 usable taps.
     */
    public static Tempo tempo(double[] taps) {
        if (taps.length < 4) return null;
        double[] iv = new double[taps.length - 1];
        for (int i = 1; i < taps.length; i++) iv[i - 1] = taps[i] - taps[i - 1];
        List<Double> l = new ArrayList<Double>();
        for (double x : iv) if (x > 150 && x < 2000) l.add(x);
        if (l.size() < 3) return null;
        double period = median(l);
        double[] k = new double[taps.length];
        k[0] = 0;
        for (int i = 1; i < taps.length; i++) k[i] = k[i - 1] + Math.max(1, Math.round(iv[i - 1] / period));
        // least squares t = a + b*k, twice (second pass refines the beat numbers with the fitted period)
        double a = 0, b = period;
        for (int pass = 0; pass < 2; pass++) {
            double sk = 0, st = 0, skk = 0, skt = 0;
            int n = taps.length;
            for (int i = 0; i < n; i++) { sk += k[i]; st += taps[i]; skk += k[i] * k[i]; skt += k[i] * taps[i]; }
            double den = n * skk - sk * sk;
            if (den == 0) return null;
            b = (n * skt - sk * st) / den;
            a = (st - b * sk) / n;
            for (int i = 1; i < n; i++) k[i] = Math.round((taps[i] - a) / b);
        }
        double err = 0;
        for (int i = 0; i < taps.length; i++) { double e = taps[i] - (a + b * k[i]); err += e * e; }
        err = Math.sqrt(err / taps.length);
        return new Tempo(60000.0 / b, a, err, taps.length);
    }

    /**
     * Offset (chart = audio + offset) that puts the chart's beat grid on a beat heard at audio time
     * {@code phaseAudioMs}, choosing the value closest to zero.
     */
    public static double offsetForPhase(double phaseAudioMs, double bpm) {
        double mpb = 60000.0 / bpm;
        double o = -phaseAudioMs % mpb;
        if (o > mpb / 2) o -= mpb;
        if (o < -mpb / 2) o += mpb;
        return Math.rint(o * 10) / 10;
    }
}
