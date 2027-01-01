package app.opencut.android

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.os.Build
import android.util.LruCache
import androidx.core.graphics.scale
import androidx.core.net.toUri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private const val SIDE = 160
private const val MAX_CACHE_BYTES = 24 * 1024 * 1024

/** Small frames for the timeline and project list, decoded one at a time and only for what is on screen. */
class Thumbnails(private val context: Context) {
    private val decoder = Dispatchers.IO.limitedParallelism(1)
    private val cache = object : LruCache<String, Bitmap>(
        minOf(MAX_CACHE_BYTES.toLong(), Runtime.getRuntime().maxMemory() / 16).toInt(),
    ) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }

    // Opening a video is most of the cost of a thumbnail, so the last one stays open. Decoder thread only.
    private var openUri: String? = null
    private var open: MediaMetadataRetriever? = null

    private fun key(asset: MediaAsset, us: Long) = "${asset.uri}@${if (asset.type == "image") 0 else us}"

    fun cached(asset: MediaAsset, us: Long): Bitmap? = cache[key(asset, us)]

    suspend fun load(asset: MediaAsset, us: Long): Bitmap? = cached(asset, us) ?: withContext(decoder) {
        cached(asset, us) ?: runCatching { if (asset.type == "image") image(asset) else frame(asset, us) }.getOrNull()
            ?.also { cache.put(key(asset, us), it) }
    }

    fun clear() = cache.evictAll()

    private fun frame(asset: MediaAsset, us: Long): Bitmap? {
        if (openUri != asset.uri) {
            open?.release()
            open = null
            openUri = null
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(context, asset.uri.toUri())
            } catch (e: RuntimeException) {
                retriever.release()
                throw e
            }
            open = retriever
            openUri = asset.uri
        }
        val (width, height) = fit(asset.width ?: SIDE, asset.height ?: SIDE)
        val retriever = open!!
        return if (Build.VERSION.SDK_INT >= 27) {
            retriever.getScaledFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, width, height)
        } else {
            retriever.getFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)?.scale(width, height)
        }
    }

    private fun image(asset: MediaAsset): Bitmap? {
        val options = BitmapFactory.Options().apply {
            inSampleSize = maxOf(1, minOf(asset.width ?: 1, asset.height ?: 1) / SIDE).takeHighestOneBit()
        }
        return context.contentResolver.openInputStream(asset.uri.toUri())?.use { BitmapFactory.decodeStream(it, null, options) }
    }

    private fun fit(width: Int, height: Int): Pair<Int, Int> {
        val scale = SIDE.toFloat() / minOf(width, height)
        return if (scale >= 1) width to height else (width * scale).toInt() to (height * scale).toInt()
    }
}
