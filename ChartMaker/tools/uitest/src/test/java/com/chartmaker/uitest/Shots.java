package com.chartmaker.uitest;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import java.io.File;
import java.io.FileOutputStream;
import org.robolectric.shadows.ShadowLooper;

/** Saves a PNG of the activity's window (native graphics mode). */
public final class Shots {
    public static File dir() {
        File d = new File(System.getProperty("shots.dir", "target/shots"));
        d.mkdirs();
        return d;
    }
    public static void take(Activity a, String name) {
        ShadowLooper.idleMainLooper();
        View v = a.getWindow().getDecorView();
        take(v, name);
    }
    public static void take(View v, String name) {
        int w = v.getWidth(), h = v.getHeight();
        if (w <= 0 || h <= 0) { v.measure(View.MeasureSpec.makeMeasureSpec(720, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(1600, View.MeasureSpec.EXACTLY)); v.layout(0, 0, 720, 1600); w = 720; h = 1600; }
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
        try (FileOutputStream o = new FileOutputStream(new File(dir(), name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, o);
        } catch (Exception e) { throw new RuntimeException(e); }
    }
}
