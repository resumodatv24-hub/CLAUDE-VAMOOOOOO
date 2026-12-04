package com.chartmaker.mobile.ui;

import android.content.Context;
import android.content.SharedPreferences;

/** Persistent user preferences. */
public final class Settings {
    private static SharedPreferences sp;

    private Settings() {}

    public static void init(Context c) {
        sp = c.getSharedPreferences("settings", Context.MODE_PRIVATE);
        Theme.apply(theme());
    }

    public static String theme() { return sp.getString("theme", "dark"); }
    public static void setTheme(String t) { sp.edit().putString("theme", t).apply(); Theme.apply(t); }

    public static int snap() { return sp.getInt("snap", 4); }
    public static void setSnap(int v) { sp.edit().putInt("snap", v).apply(); }

    /** Height of one step (16th note) in dp. */
    public static float stepDp() { return sp.getFloat("stepDp", 26f); }
    public static void setStepDp(float v) { sp.edit().putFloat("stepDp", v).apply(); }

    public static boolean waveform() { return sp.getBoolean("waveform", true); }
    public static void setWaveform(boolean v) { sp.edit().putBoolean("waveform", v).apply(); }

    public static boolean hitSounds() { return sp.getBoolean("hitSounds", true); }
    public static void setHitSounds(boolean v) { sp.edit().putBoolean("hitSounds", v).apply(); }

    public static boolean haptics() { return sp.getBoolean("haptics", true); }
    public static void setHaptics(boolean v) { sp.edit().putBoolean("haptics", v).apply(); }

    public static boolean keepScreenOn() { return sp.getBoolean("keepOn", true); }
    public static void setKeepScreenOn(boolean v) { sp.edit().putBoolean("keepOn", v).apply(); }

    public static boolean autoBackup() { return sp.getBoolean("autoBackup", true); }
    public static void setAutoBackup(boolean v) { sp.edit().putBoolean("autoBackup", v).apply(); }

    /** 0 = both sides, 1 = player, 2 = opponent. */
    public static int sideMode() { return sp.getInt("sideMode", 0); }
    public static void setSideMode(int v) { sp.edit().putInt("sideMode", v).apply(); }

    public static boolean tutorialSeen() { return sp.getBoolean("tutorialSeen", false); }
    public static void setTutorialSeen(boolean v) { sp.edit().putBoolean("tutorialSeen", v).apply(); }

    public static boolean downscroll() { return sp.getBoolean("downscroll", false); }
    public static void setDownscroll(boolean v) { sp.edit().putBoolean("downscroll", v).apply(); }
}
