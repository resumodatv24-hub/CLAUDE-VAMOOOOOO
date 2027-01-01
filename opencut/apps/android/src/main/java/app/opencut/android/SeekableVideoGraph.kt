package app.opencut.android

import android.content.Context
import android.graphics.Bitmap
import android.os.Handler
import android.util.Log
import android.util.SparseArray
import androidx.media3.common.ColorInfo
import androidx.media3.common.DebugViewProvider
import androidx.media3.common.VideoFrameProcessor
import androidx.media3.common.VideoGraph
import androidx.media3.common.util.TimestampIterator
import androidx.media3.effect.DefaultVideoCompositor
import androidx.media3.effect.MultipleInputVideoGraph
import androidx.media3.transformer.CompositionPlayer
import java.util.Queue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executor
import java.util.concurrent.ExecutorService
import kotlin.math.abs

/**
 * Media3's graph for several video layers doesn't survive a seek or a new composition, for two reasons.
 *
 * Its flush() stops short of the compositor and the stage after it. A frame already composited there is never let go,
 * which blocks every later one, and an input that once reached its end can't take frames again.
 *
 * Each layer also flushes the whole graph, some only once they have loaded, throwing away what a faster layer has
 * already queued for the new position. So those flushes are ignored, and [Factory] clears everything once per change.
 *
 * shortcut: reaches into Media3's private fields (names kept in proguard-rules.pro, covered by PreviewTest), drop it
 * when a Media3 release passes PreviewTest without it. 1.11.2 and 1.12.0-rc02 don't.
 */
class SeekableVideoGraph private constructor(private val graph: MultipleInputVideoGraph) : VideoGraph by graph {
    private val executor get() = graph.get<ExecutorService>("sharedExecutorService")
    private val compositor get() = graph.get<DefaultVideoCompositor>("videoCompositor")

    override fun flush() = Unit

    private fun clear() {
        graph.flush()
        executor.submit {
            synchronized(compositor) {
                val inputs = compositor.get<SparseArray<Any>>("inputSources")
                for (i in 0 until inputs.size()) {
                    inputs.valueAt(i).get<Queue<*>>("frameInfos").clear()
                    inputs.valueAt(i).set("isInputEnded", false)
                }
                compositor.set("allInputsEnded", false)
            }
            graph.get<Queue<*>>("compositorOutputTextures").clear()
            graph.set("compositorEnded", false)
        }.get()
        graph.get<VideoFrameProcessor>("compositionVideoFrameProcessor").flush()
        executor.submit {
            graph.get<SparseArray<*>>("compositorOutputTextureReleases").clear()
            compositor.releaseOutputTexture(Long.MAX_VALUE)
        }.get()
    }

    override fun registerInputFrame(inputIndex: Int): Boolean {
        reopen(inputIndex)
        return graph.registerInputFrame(inputIndex)
    }

    override fun queueInputBitmap(inputIndex: Int, inputBitmap: Bitmap, timestampIterator: TimestampIterator): Boolean {
        reopen(inputIndex)
        return graph.queueInputBitmap(inputIndex, inputBitmap, timestampIterator)
    }

    /** Again, because a decoder that loses frames makes the end of the old ones arrive after clear(). */
    private fun reopen(inputIndex: Int) {
        executor.execute {
            synchronized(compositor) {
                compositor.get<SparseArray<Any>>("inputSources").get(inputIndex).set("isInputEnded", false)
            }
        }
    }

    class Factory : VideoGraph.Factory {
        private val factory = MultipleInputVideoGraph.Factory()
        private var current: SeekableVideoGraph? = null

        fun seek(player: CompositionPlayer, positionMs: Long) {
            val distance = abs(player.currentPosition - positionMs)
            if (distance == 0L && !player.isPlaying) return
            val allPosted = CountDownLatch(1)
            // Otherwise a layer could queue a frame for the new position before the clearing.
            Handler(player.playbackLooper).post { allPosted.await() }
            try {
                // A layer ignores a seek to the millisecond it is at, and would never send again what the clearing
                // drops. Layers stop a little apart when paused, so on a short seek any of them could be there.
                if (distance < 10) player.seekTo(positionMs + 1)
                player.seekTo(positionMs)
                clear(player)
            } finally {
                allPosted.countDown()
            }
        }

        /** To be called right after setting a composition on a player that already had one. */
        fun clear(player: CompositionPlayer) {
            Handler(player.playbackLooper).post {
                try {
                    current?.clear()
                } catch (e: Exception) {
                    // Nothing above this catches it, and a preview that stops updating is better than a crash.
                    Log.e("Editor", "Could not clear the preview", e)
                }
            }
        }

        override fun create(
            context: Context,
            outputColorInfo: ColorInfo,
            debugViewProvider: DebugViewProvider,
            listener: VideoGraph.Listener,
            listenerExecutor: Executor,
            initialTimestampOffsetUs: Long,
            renderFramesAutomatically: Boolean,
        ) = SeekableVideoGraph(
            factory.create(
                context, outputColorInfo, debugViewProvider, listener, listenerExecutor, initialTimestampOffsetUs,
                renderFramesAutomatically,
            ),
        ).also { current = it }

        override fun supportsMultipleInputs() = true
    }
}

private fun Any.field(name: String) = javaClass.getDeclaredField(name).apply { isAccessible = true }

@Suppress("UNCHECKED_CAST")
private fun <T> Any.get(name: String) = field(name).get(this) as T

private fun Any.set(name: String, value: Any) = field(name).set(this, value)
