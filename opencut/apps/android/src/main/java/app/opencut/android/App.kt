package app.opencut.android

import android.app.Application
import java.io.File

class App : Application() {
    val store by lazy { ProjectStore(this) }
    val thumbnails by lazy { Thumbnails(this) }
    val exports get() = File(cacheDir, "exports").apply { mkdirs() }

    override fun onCreate() {
        super.onCreate()
        // Only stale renders: another app may be reading a recent one through a share, which is what started us.
        val dayAgo = System.currentTimeMillis() - 24 * 60 * 60 * 1000
        exports.listFiles()?.filter { it.lastModified() < dayAgo }?.forEach { it.delete() }
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        thumbnails.clear()
    }
}
