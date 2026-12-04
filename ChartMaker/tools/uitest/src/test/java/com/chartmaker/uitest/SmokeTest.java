package com.chartmaker.uitest;

import static org.junit.Assert.*;
import android.view.View;
import android.view.ViewGroup;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import com.chartmaker.mobile.MainActivity;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, manifest = Config.NONE, qualifiers = "w360dp-h800dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class SmokeTest {
    static void dump(View v, String ind) {
        System.out.println(ind + v.getClass().getSimpleName() + " " + v.getLeft() + "," + v.getTop() + " " + v.getWidth() + "x" + v.getHeight() + " vis=" + v.getVisibility());
        if (v instanceof ViewGroup && ind.length() < 16) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) dump(((ViewGroup) v).getChildAt(i), ind + "  ");
    }
    @Test public void launches() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        assertNotNull(a.top());
        org.robolectric.shadows.ShadowLooper.idleMainLooper();
        dump(a.getWindow().getDecorView(), "");
        Shots.take(a, "smoke");
    }
}
