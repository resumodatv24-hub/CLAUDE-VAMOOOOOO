package com.chartmaker.mobile;

import android.app.Activity;
import android.app.Dialog;
import android.os.Handler;
import android.os.Looper;

import com.chartmaker.mobile.ui.U;

/** Runs blocking work (file copies, zip, export) off the UI thread with a progress dialog. */
public final class Bg {
    private Bg() {}

    public interface Task<T> { T run() throws Exception; }
    public interface Done<T> { void done(T result); }

    public static <T> void run(final Activity a, String message, final Task<T> task, final Done<T> done) {
        final Dialog pd = com.chartmaker.mobile.ui.Sheet.progress(a, message);
        try { pd.show(); } catch (Exception ignored) { }
        final Handler h = new Handler(Looper.getMainLooper());
        new Thread(new Runnable() {
            @Override public void run() {
                T r = null;
                Throwable err = null;
                try { r = task.run(); } catch (Throwable t) { err = t; }
                final T fr = r;
                final Throwable fe = err;
                h.post(new Runnable() {
                    @Override public void run() {
                        try { pd.dismiss(); } catch (Exception ignored) { }
                        if (a.isFinishing()) return;
                        if (fe != null) {
                            android.util.Log.e("ChartMaker", "background task failed", fe);
                            U.info(a, "Erro", fe.getMessage() != null ? fe.getMessage() : fe.toString());
                        } else if (done != null) {
                            U.safe(a, new Runnable() { @Override public void run() { done.done(fr); } });
                        }
                    }
                });
            }
        }, "bg-task").start();
    }
}
