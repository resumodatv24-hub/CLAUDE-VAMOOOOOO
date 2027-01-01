package app.opencut.android

import androidx.core.content.FileProvider
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File

/** An empty 640x360 project and the files to fill it with. rgb.mp4 is a second each of red, green and blue. */
class TestMedia {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    val store = ProjectStore(context)
    val project = newProject("test", CanvasSize(640, 360))

    fun import(name: String): MediaAsset {
        // The provider grants no lasting access, like some pickers, so this also covers the copying fallback.
        val picked = File(context.cacheDir, "exports/$name").apply { parentFile!!.mkdirs() }
        instrumentation.context.assets.open(name).use { source -> picked.outputStream().use(source::copyTo) }
        val asset = importMedia(context, FileProvider.getUriForFile(context, "${context.packageName}.files", picked), store.dir(project.metadata.id))
        picked.delete()
        return asset
    }

    fun delete() = store.delete(project.metadata.id)
}
