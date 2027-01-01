package app.opencut.android

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.AtomicFile
import android.util.Log
import androidx.core.net.toFile
import androidx.core.net.toUri
import kotlinx.serialization.builtins.ListSerializer
import java.io.File

class ProjectSummary(val project: Project, val cover: MediaAsset?, val coverTime: Long)

/**
 * One private folder per project: `project.json` (classic's schema), `media.json` (the media manifest)
 * and any media that had to be copied because its source grants no lasting access.
 */
class ProjectStore(private val context: Context) {
    private val root = File(context.filesDir, "projects")

    fun dir(id: String) = File(root, id)

    /** Projects newest first, and how many folders could not be read. Unreadable ones are left untouched. */
    fun list(): Pair<List<ProjectSummary>, Int> {
        val loaded = root.listFiles().orEmpty().map { dir ->
            runCatching {
                val project = load(dir.name)
                val clip = project.tracks.main.elements.firstOrNull()
                ProjectSummary(project, loadMedia(dir.name).find { it.id == clip?.mediaId }, clip?.trimStart ?: 0)
            }.onFailure { Log.e("ProjectStore", "Unreadable project ${dir.name}", it) }.getOrNull()
        }
        return loaded.filterNotNull().sortedByDescending { it.project.metadata.updatedAt } to loaded.count { it == null }
    }

    fun load(id: String): Project {
        val project = ProjectJson.decodeFromString<Project>(read(id, "project.json"))
        check(project.version == PROJECT_VERSION) { "Unsupported project version ${project.version}" }
        return project
    }

    fun loadMedia(id: String): List<MediaAsset> =
        if (File(dir(id), "media.json").exists() || File(dir(id), "media.json.bak").exists()) {
            ProjectJson.decodeFromString(read(id, "media.json"))
        } else {
            emptyList()
        }

    fun save(project: Project, media: Collection<MediaAsset>) {
        val id = project.metadata.id
        // Media first: a manifest with an extra asset is harmless, a timeline pointing at a missing one is not.
        write(id, "media.json", ProjectJson.encodeToString(ListSerializer(MediaAsset.serializer()), media.toList()))
        write(id, "project.json", ProjectJson.encodeToString(project))
    }

    fun rename(id: String, name: String) {
        val project = load(id)
        save(project.copy(metadata = project.metadata.copy(name = name, updatedAt = nowIso())), loadMedia(id))
    }

    fun duplicate(id: String, name: String) {
        val source = load(id)
        val copy = source.copy(metadata = source.metadata.copy(id = newId(), name = name, createdAt = nowIso(), updatedAt = nowIso()))
        val from = dir(id).toUri().toString()
        val to = dir(copy.metadata.id).toUri().toString()
        val media = loadMedia(id).map { asset ->
            if (!asset.uri.startsWith("file:")) return@map asset
            val moved = asset.copy(uri = asset.uri.replace(from.trimEnd('/'), to.trimEnd('/')))
            asset.uri.toUri().toFile().copyTo(moved.uri.toUri().toFile().apply { parentFile?.mkdirs() })
            moved
        }
        save(copy, media)
    }

    /** Removes the project folder. Source media outside it is never touched, only our read grant is given back. */
    fun delete(id: String) {
        val mine = runCatching { loadMedia(id) }.getOrDefault(emptyList())
        dir(id).deleteRecursively()
        val others = root.listFiles().orEmpty().map { runCatching { loadMedia(it.name) } }
        if (others.any { it.isFailure }) return
        val inUse = others.flatMap { it.getOrThrow() }.map { it.uri }.toSet()
        mine.map { it.uri }.filter { it.startsWith("content:") && it !in inUse }.forEach {
            runCatching {
                context.contentResolver.releasePersistableUriPermission(it.toUri(), Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        }
    }

    private fun read(id: String, name: String) = AtomicFile(File(dir(id), name)).readFully().decodeToString()

    private fun write(id: String, name: String, text: String) {
        val file = AtomicFile(File(dir(id), name))
        val out = file.startWrite()
        try {
            out.write(text.toByteArray())
            file.finishWrite(out)
        } catch (e: Throwable) {
            file.failWrite(out)
            throw e
        }
    }
}

fun ContentResolver.canRead(uri: Uri) = runCatching { openAssetFileDescriptor(uri, "r")!!.close() }.isSuccess
