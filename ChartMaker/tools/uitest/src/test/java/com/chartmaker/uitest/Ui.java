package com.chartmaker.uitest;

import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Looper;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import org.robolectric.shadows.ShadowDialog;
import org.robolectric.shadows.ShadowLooper;
import org.robolectric.shadows.ShadowToast;

import java.util.ArrayList;
import java.util.List;

/** Small helpers to drive the code-built UI by visible text / content description. */
public final class Ui {
    private Ui() {}

    public static void idle() {
        shadowOf(Looper.getMainLooper()).idle();
    }

    /** Lets background threads (Bg.run) finish and their results reach the main thread. */
    public static void waitBg(long maxMs) {
        long end = System.currentTimeMillis() + maxMs;
        while (System.currentTimeMillis() < end) {
            idle();
            try { Thread.sleep(40); } catch (InterruptedException ignored) { }
            idle();
            Dialog d = ShadowDialog.getLatestDialog();
            if (d == null || !d.isShowing() || !(d instanceof android.app.ProgressDialog)) {
                if (System.currentTimeMillis() > end - maxMs + 200) break;
            }
        }
        idle();
    }

    /** Advances the main looper clock (animations, postDelayed). */
    public static void advance(long ms) {
        ShadowLooper.idleMainLooper(ms, java.util.concurrent.TimeUnit.MILLISECONDS);
    }

    public static View root(Activity a) { return a.getWindow().getDecorView(); }

    /** Root of the visible top-most dialog, or the activity window. */
    public static View top(Activity a) {
        Dialog d = ShadowDialog.getLatestDialog();
        if (d != null && d.isShowing() && d.getWindow() != null) return d.getWindow().getDecorView();
        return root(a);
    }

    public static List<View> all(View v) {
        List<View> out = new ArrayList<View>();
        collect(v, out);
        return out;
    }

    private static void collect(View v, List<View> out) {
        out.add(v);
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) collect(g.getChildAt(i), out);
        }
    }

    static boolean shown(View v) {
        while (v != null) {
            if (v.getVisibility() != View.VISIBLE) return false;
            v = v.getParent() instanceof View ? (View) v.getParent() : null;
        }
        return true;
    }

    public static String label(View v) {
        String s = "";
        if (v instanceof TextView) s = String.valueOf(((TextView) v).getText());
        if ((s == null || s.isEmpty()) && v.getContentDescription() != null) s = v.getContentDescription().toString();
        return s == null ? "" : s;
    }

    /** First visible view whose text or content description contains {@code text}. */
    public static View find(View root, String text) {
        for (View v : all(root)) {
            if (!shown(v) || !v.isClickable()) continue;
            if (label(v).contains(text)) return v;
        }
        for (View v : all(root)) {
            if (!shown(v)) continue;
            String l = label(v);
            if (l != null && l.contains(text)) return v;
            if (v.getContentDescription() != null && v.getContentDescription().toString().contains(text)) return v;
        }
        return null;
    }

    public static View need(View root, String text) {
        View v = find(root, text);
        if (v == null) {
            StringBuilder sb = new StringBuilder();
            for (View x : all(root)) { String l = label(x); if (!l.isEmpty()) sb.append(" [").append(l.replace('\n', ' ')).append(']'); }
            throw new AssertionError("Não achei \"" + text + "\" na tela. Visíveis:" + sb);
        }
        return v;
    }

    /** Clicks the view (or its nearest clickable ancestor). */
    public static void click(View v) {
        View c = v;
        while (c != null && !c.isClickable()) c = c.getParent() instanceof View ? (View) c.getParent() : null;
        if (c == null) c = v;
        if (!c.isEnabled()) throw new AssertionError("Botão desativado: " + label(v));
        c.performClick();
        idle();
    }

    public static void click(Activity a, String text) { click(need(top(a), text)); }

    public static void longClick(Activity a, String text) {
        View v = need(top(a), text);
        v.performLongClick();
        idle();
    }

    public static AlertDialog dialog() {
        Dialog d = ShadowDialog.getLatestDialog();
        return d instanceof AlertDialog && d.isShowing() ? (AlertDialog) d : null;
    }

    /** Clicks an AlertDialog list item by text. */
    public static void chooseItem(String text) {
        AlertDialog d = dialog();
        if (d == null || d.getListView() == null) throw new AssertionError("Nenhuma lista aberta para escolher \"" + text + "\"");
        android.widget.ListView lv = d.getListView();
        for (int i = 0; i < lv.getAdapter().getCount(); i++) {
            if (String.valueOf(lv.getAdapter().getItem(i)).contains(text)) {
                shadowOf(d).clickOnItem(i);
                idle();
                return;
            }
        }
        throw new AssertionError("Item \"" + text + "\" não está na lista");
    }

    public static String lastToast() { return ShadowToast.getTextOfLatestToast(); }

    /** Answers the last startActivityForResult with RESULT_OK and the given data uri. */
    public static Intent answerPicker(Activity a, Uri data) {
        org.robolectric.shadows.ShadowActivity.IntentForResult ifr = shadowOf(a).peekNextStartedActivityForResult();
        if (ifr == null) throw new AssertionError("Nenhum seletor de arquivos foi aberto");
        shadowOf(a).getNextStartedActivityForResult();
        Intent result = new Intent();
        result.setData(data);
        shadowOf(a).receiveResult(ifr.intent, Activity.RESULT_OK, result);
        idle();
        return ifr.intent;
    }

    // ------------------------------------------------------------------ touch

    public static void tap(View v, float x, float y) {
        long t = SystemClock.uptimeMillis();
        v.dispatchTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0));
        v.dispatchTouchEvent(MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, x, y, 0));
        idle();
    }

    public static void drag(View v, float x0, float y0, float x1, float y1, int steps) {
        long t = SystemClock.uptimeMillis();
        v.dispatchTouchEvent(MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x0, y0, 0));
        for (int i = 1; i <= steps; i++) {
            float f = i / (float) steps;
            v.dispatchTouchEvent(MotionEvent.obtain(t, t + i * 16, MotionEvent.ACTION_MOVE, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 0));
        }
        v.dispatchTouchEvent(MotionEvent.obtain(t, t + steps * 16 + 16, MotionEvent.ACTION_UP, x1, y1, 0));
        idle();
    }

    public static <T extends View> T findType(View root, Class<T> cls) {
        for (View v : all(root)) if (cls.isInstance(v) && shown(v)) return cls.cast(v);
        return null;
    }
}
