package app.opencut.android

import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import androidx.core.net.toUri
import java.io.File
import java.io.IOException

class ImportException(val messageId: Int, vararg val args: Any) : Exception()

private const val FREE_SPACE_MARGIN = 100L * 1024 * 1024

/**
 * Reads a picked file's details and makes sure it stays readable after a restart: by keeping the picker's
 * grant when it can be persisted, otherwise by copying the file into [projectDir].
 */
fun importMedia(context: Context, uri: Uri, projectDir: File): MediaAsset {
    val resolver = context.contentResolver
    var name = uri.lastPathSegment ?: "media"
    var size = 0L
    resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use {
        if (it.moveToFirst()) {
            name = it.getString(0) ?: name
            size = it.getLong(1)
        }
    }

    val type = resolver.getType(uri)?.substringBefore('/')
    val asset = MediaAsset(name = name, type = type.orEmpty(), size = size, lastModified = System.currentTimeMillis(), uri = uri.toString())
    val probed = try {
        when (type) {
            "image" -> probeImage(context, uri, asset)
            "video", "audio" -> probeAudioVideo(context, uri, asset)
            else -> null
        }
    } catch (e: RuntimeException) {
        // MediaMetadataRetriever reports every unreadable file as a bare RuntimeException.
        null
    } ?: throw ImportException(R.string.error_unsupported_media, name)

    val persisted = runCatching {
        resolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }.isSuccess
    return if (persisted) probed else probed.copy(uri = copyInto(context, uri, size, File(projectDir, "media/${asset.id}"), name))
}

private fun copyInto(context: Context, uri: Uri, size: Long, target: File, name: String): String {
    target.parentFile!!.mkdirs()
    if (target.parentFile!!.usableSpace < size + FREE_SPACE_MARGIN) throw ImportException(R.string.error_no_space_import, name)
    try {
        val input = context.contentResolver.openInputStream(uri) ?: throw IOException("No stream for $uri")
        input.use { source -> target.outputStream().use(source::copyTo) }
    } catch (e: IOException) {
        target.delete()
        throw e
    }
    return target.toUri().toString()
}

private fun probeImage(context: Context, uri: Uri, asset: MediaAsset): MediaAsset? {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0) return null
    val orientation = runCatching {
        resolver.openInputStream(uri)?.use {
            ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        }
    }.getOrNull() ?: ExifInterface.ORIENTATION_NORMAL
    val sideways = orientation >= ExifInterface.ORIENTATION_TRANSPOSE
    return asset.copy(
        width = if (sideways) bounds.outHeight else bounds.outWidth,
        height = if (sideways) bounds.outWidth else bounds.outHeight,
    )
}

private fun probeAudioVideo(context: Context, uri: Uri, asset: MediaAsset): MediaAsset? {
    val retriever = MediaMetadataRetriever()
    try {
        retriever.setDataSource(context, uri)
        fun long(key: Int) = retriever.extractMetadata(key)?.toLongOrNull()
        val duration = long(MediaMetadataRetriever.METADATA_KEY_DURATION)?.takeIf { it > 0 } ?: return null
        val hasAudio = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) != null
        val hasVideo = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) != null
        if (asset.type == "audio" && !hasAudio || asset.type == "video" && !hasVideo) return null
        val width = long(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toInt()
        val height = long(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toInt()
        val sideways = (long(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) ?: 0) % 180 != 0L
        return asset.copy(
            width = if (sideways) height else width,
            height = if (sideways) width else height,
            duration = duration / 1000.0,
            hasAudio = hasAudio,
        )
    } finally {
        retriever.release()
    }
}
