package com.chartmaker.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Bundle;
import android.util.SparseArray;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;

import com.chartmaker.core.storage.ProjectStore;
import com.chartmaker.mobile.screens.ProjectsScreen;
import com.chartmaker.mobile.screens.TutorialScreen;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.util.ArrayList;

/** Single activity hosting a stack of code-built screens. */
public class MainActivity extends Activity {

    private final ArrayList<Screen> stack = new ArrayList<Screen>();
    private FrameLayout host;
    public ProjectStore store;
    /** Project currently open (for the crash-recovery marker). */
    public String openProjectId = "";

    private final SparseArray<U.Fn<Intent>> pending = new SparseArray<U.Fn<Intent>>();
    private int nextCode = 100;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        installCrashLogger();
        U.init(this);
        Settings.init(this);
        store = new ProjectStore(getFilesDir());
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        host = new FrameLayout(this);
        setContentView(host);
        applyWindowColors();

        String unclean = store.lastUncleanSession();
        File crash = new File(getFilesDir(), "crash.log");
        String crashText = null;
        if (crash.isFile()) {
            try { crashText = ProjectStore.readText(crash); } catch (Exception ignored) { }
            crash.delete();
        }
        store.markSession("");

        ProjectsScreen home = new ProjectsScreen(this);
        push(home);
        if (!Settings.tutorialSeen()) {
            push(new TutorialScreen(this, true));
        }
        if (unclean != null || crashText != null) home.showRecovery(unclean, crashText);
    }

    private void installCrashLogger() {
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        final File f = new File(getFilesDir(), "crash.log");
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            @Override public void uncaughtException(Thread t, Throwable e) {
                try {
                    PrintWriter pw = new PrintWriter(new FileOutputStream(f));
                    pw.println("ChartMaker Mobile " + com.chartmaker.mobile.BuildInfo.VERSION + " — " + new java.util.Date());
                    e.printStackTrace(pw);
                    pw.close();
                } catch (Throwable ignored) { }
                if (prev != null) prev.uncaughtException(t, e);
            }
        });
    }

    public void applyWindowColors() {
        Window w = getWindow();
        w.setStatusBarColor(Theme.surface);
        w.setNavigationBarColor(Theme.bg);
        w.getDecorView().setBackgroundColor(Theme.bg);
        int flags = w.getDecorView().getSystemUiVisibility();
        if (Theme.light) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR; else flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        w.getDecorView().setSystemUiVisibility(flags);
    }

    public void keepScreenOn(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---------------------------------------------------------------- navigation

    public Screen top() { return stack.isEmpty() ? null : stack.get(stack.size() - 1); }

    public void push(Screen s) {
        Screen t = top();
        if (t != null) t.onHidden();
        stack.add(s);
        show(s, 1);
    }

    /** Removes the top screen. */
    public void pop() {
        if (stack.size() <= 1) { finish(); return; }
        Screen s = stack.remove(stack.size() - 1);
        s.onHidden();
        s.onDestroy();
        show(top(), -1);
    }

    /** Removes the top screen without showing the one below (use right before push). */
    public void popQuiet() {
        if (stack.size() <= 1) return;
        Screen s = stack.remove(stack.size() - 1);
        s.onHidden();
        s.onDestroy();
    }

    /** Replaces the top screen by another one. */
    public void replace(Screen s) {
        Screen old = stack.remove(stack.size() - 1);
        old.onHidden();
        old.onDestroy();
        stack.add(s);
        show(s, 0);
    }

    /** Pops screens until {@code s} is on top (keeps it). */
    public void popTo(Screen s) {
        while (stack.size() > 1 && top() != s) {
            Screen x = stack.remove(stack.size() - 1);
            x.onHidden();
            x.onDestroy();
        }
        show(top(), -1);
    }

    private void show(final Screen s, int direction) {
        host.removeAllViews();
        View v;
        try {
            v = s.build();
        } catch (Throwable t) {
            android.util.Log.e("ChartMaker", "build failed", t);
            v = U.text(this, "Erro ao abrir a tela: " + t, 14, Theme.danger, false);
        }
        detach(v);
        host.addView(v, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (direction != 0) {
            // short slide + fade: forward comes from the right, back from the left
            v.setAlpha(0f);
            v.setTranslationX(U.dpf(28) * direction);
            v.animate().alpha(1f).translationX(0).setDuration(Theme.ANIM)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
        }
        U.safe(this, new Runnable() { @Override public void run() { s.onShown(); } });
    }

    private static void detach(View v) {
        if (v.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) v.getParent()).removeView(v);
    }

    /** Rebuilds the visible screen (after theme or orientation change). */
    public void rebuildTop() {
        Screen t = top();
        if (t == null) return;
        host.removeAllViews();
        View v;
        try { v = t.build(); } catch (Throwable e) { v = U.text(this, "Erro: " + e, 14, Theme.danger, false); }
        detach(v);
        host.addView(v, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    @Override
    public void onBackPressed() {
        final Screen t = top();
        if (t == null) { super.onBackPressed(); return; }
        final boolean[] consumed = {false};
        U.safe(this, new Runnable() { @Override public void run() { consumed[0] = t.onBack(); } });
        if (consumed[0]) return;
        if (stack.size() <= 1) { finish(); return; }
        pop();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        U.init(this);
        final Screen t = top();
        if (t != null) U.safe(this, new Runnable() { @Override public void run() { t.onConfigChanged(); } });
    }

    @Override
    protected void onResume() {
        super.onResume();
        store.markSession(openProjectId);
    }

    @Override
    protected void onStop() {
        super.onStop();
        store.markCleanExit(); // data is autosaved; a kill while in background is not an "unexpected close"
    }

    public void setOpenProject(String id) {
        openProjectId = id == null ? "" : id;
        store.markSession(openProjectId);
    }

    @Override
    protected void onPause() {
        super.onPause();
        final Screen t = top();
        if (t != null) U.safe(this, new Runnable() { @Override public void run() { t.onPause(); } });
    }

    @Override
    protected void onDestroy() {
        for (int i = stack.size() - 1; i >= 0; i--) {
            try { stack.get(i).onDestroy(); } catch (Throwable ignored) { }
        }
        stack.clear();
        if (isFinishing()) store.markCleanExit();
        super.onDestroy();
    }

    // ---------------------------------------------------------------- activity results (SAF pickers)

    public void startForResult(Intent i, U.Fn<Intent> onResult) {
        int code = nextCode++;
        pending.put(code, onResult);
        try {
            startActivityForResult(i, code);
        } catch (android.content.ActivityNotFoundException e) {
            pending.remove(code);
            U.info(this, "Indisponível", "Não há um aplicativo de arquivos disponível para esta ação.");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, final Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        final U.Fn<Intent> cb = pending.get(requestCode);
        pending.remove(requestCode);
        if (cb == null || resultCode != RESULT_OK || data == null) return;
        U.safe(this, new Runnable() { @Override public void run() { cb.call(data); } });
    }
}
