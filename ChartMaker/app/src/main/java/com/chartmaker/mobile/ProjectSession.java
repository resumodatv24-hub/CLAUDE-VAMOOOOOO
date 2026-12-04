package com.chartmaker.mobile;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.chartmaker.core.model.Project;
import com.chartmaker.core.storage.ProjectStore;
import com.chartmaker.mobile.ui.Settings;

import java.io.IOException;

/** An open project with debounced autosave and periodic automatic backups. */
public final class ProjectSession {
    public final Project project;
    public final ProjectStore store;
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean dirty, changedSinceOpen;
    private long lastBackup = 0;
    public String lastError = null;

    private static final long SAVE_DELAY_MS = 700;
    private static final long BACKUP_EVERY_MS = 5 * 60 * 1000;

    private final Runnable saver = new Runnable() { @Override public void run() { saveNow(); } };

    public ProjectSession(Project p, ProjectStore store) {
        this.project = p;
        this.store = store;
        if (Settings.autoBackup()) {
            try { store.createBackup(p); lastBackup = System.currentTimeMillis(); } catch (IOException ignored) { }
        }
    }

    /** Schedules an autosave shortly after the last change. */
    public void markDirty() {
        dirty = true;
        changedSinceOpen = true;
        h.removeCallbacks(saver);
        h.postDelayed(saver, SAVE_DELAY_MS);
    }

    public boolean saveNow() {
        h.removeCallbacks(saver);
        if (!dirty) return true;
        try {
            store.save(project);
            dirty = false;
            lastError = null;
            if (Settings.autoBackup() && System.currentTimeMillis() - lastBackup > BACKUP_EVERY_MS) {
                store.createBackup(project);
                lastBackup = System.currentTimeMillis();
            }
            return true;
        } catch (IOException e) {
            lastError = e.getMessage();
            Log.e("ChartMaker", "save failed", e);
            return false;
        }
    }

    public void close() {
        saveNow();
        if (Settings.autoBackup() && changedSinceOpen) {
            try { store.createBackup(project); } catch (IOException ignored) { }
        }
        try { store.pruneUnused(project); } catch (Exception ignored) { }
    }
}
