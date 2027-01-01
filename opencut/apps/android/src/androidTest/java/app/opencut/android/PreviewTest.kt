package app.opencut.android

import android.graphics.Color
import android.graphics.PixelFormat
import android.media.ImageReader
import android.os.SystemClock
import android.util.Log
import androidx.media3.common.Player
import androidx.media3.common.util.Size
import androidx.media3.transformer.CompositionPlayer
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

private const val LAST_FRAME = 5.967

/** Drives the real preview player and checks the frames it puts on its surface. */
@RunWith(AndroidJUnit4::class)
class PreviewTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val size = Size(320, 180)
    private val media = TestMedia()
    private val reader = ImageReader.newInstance(size.width, size.height, PixelFormat.RGBA_8888, 3)
    private val graph = SeekableVideoGraph.Factory()
    private lateinit var player: CompositionPlayer

    @After
    fun cleanUp() {
        instrumentation.runOnMainSync { player.release() }
        reader.close()
        media.delete()
    }

    /** Like an edit in the app: the player is kept when there is one. */
    private fun show(tracks: Tracks, clip: MediaAsset, seconds: Double) = instrumentation.runOnMainSync {
        val composition = buildComposition(media.project.withTracks(tracks), mapOf(clip.id to clip), size)!!
        if (!::player.isInitialized) {
            player = buildPlayer(context, composition, graph)
            player.setVideoSurface(reader.surface, size)
        }
        player.setComposition(composition, (seconds * 1000).toLong())
        player.prepare()
        graph.clear(player)
    }

    /** Colour name of the latest frame in the middle of the overlay and at the bottom right, where only main shows. */
    private fun frame(): Pair<String, String>? = reader.acquireLatestImage()?.use { image ->
        val plane = image.planes[0]
        fun at(x: Int, y: Int): String {
            val offset = y * plane.rowStride + x * plane.pixelStride
            val (r, g, b) = List(3) { plane.buffer.get(offset + it).toInt() and 0xff > 128 }
            return "${if (r) "R" else ""}${if (g) "G" else ""}${if (b) "B" else ""}".ifEmpty { "black" }
        }
        at(size.width / 4, size.height / 4) to at(size.width * 7 / 8, size.height * 7 / 8)
    }

    private fun assertSeek(seconds: Double, expected: Pair<String, String>) {
        // Twice, as tapping the ruler does: the second one arrives while the layers are still loading.
        repeat(2) {
            instrumentation.runOnMainSync { graph.seek(player, (seconds * 1000).toLong()) }
            SystemClock.sleep(100)
        }
        assertFrame(seconds, expected)
    }

    private fun assertFrame(seconds: Double, expected: Pair<String, String>) {
        // Media3 waits up to 20 s on emulators (0.5 s on phones) for frames that the decoder dropped in a seek.
        val deadline = SystemClock.uptimeMillis() + 60_000
        var last: Pair<String, String>? = null
        while (SystemClock.uptimeMillis() < deadline) {
            last = frame() ?: last
            if (last == expected) {
                Log.i("PreviewTest", "$seconds s: $last")
                return
            }
            SystemClock.sleep(50)
        }
        var state = 0
        instrumentation.runOnMainSync { state = player.playbackState }
        assertEquals("at $seconds s, player state $state (ready is ${Player.STATE_READY})", expected, last)
    }

    /**
     * Main: red then half a second of green, then nothing. Overlay, top left: red then green.
     * The text makes the project outlast both, so that it ends at 6 s on a gap in every layer.
     */
    private fun twoLayers(clip: MediaAsset, overlayStart: Double): Tracks {
        val second = TICKS_PER_SECOND
        val overlay = mediaElement(clip, (second * overlayStart).toLong()).copy(duration = second * 9 / 5).with(
            "transform.scaleX" to 0.5, "transform.scaleY" to 0.5, "transform.positionX" to -160, "transform.positionY" to -90,
        )
        return media.project.tracks.appendMain(listOf(mediaElement(clip).copy(duration = second * 3 / 2)))
            .place(overlay).place(textElement("i", second, media.project.settings.canvasSize))
    }

    @Test
    fun seekingAcrossClipsAndGapsOnTwoLayers() {
        val clip = media.import("rgb.mp4")
        show(twoLayers(clip, overlayStart = 1.5), clip, LAST_FRAME)
        assertFrame(LAST_FRAME, "black" to "black")
        assertSeek(2.9, "G" to "black")
        assertSeek(LAST_FRAME, "black" to "black")
        assertSeek(2.7, "G" to "black")
        assertSeek(0.5, "R" to "R")
        assertSeek(2.0, "R" to "black")
        assertSeek(0.4, "R" to "R")
        assertSeek(1.3, "G" to "G")
        assertSeek(3.0, "G" to "black")
        assertSeek(1.55, "R" to "black")
        assertSeek(3.25, "G" to "black")
        assertSeek(1.2, "G" to "G")
    }

    @Test
    fun editingOnTwoLayers() {
        val clip = media.import("rgb.mp4")
        show(twoLayers(clip, overlayStart = 1.5), clip, 1.2)
        assertFrame(1.2, "G" to "G")
        show(twoLayers(clip, overlayStart = 1.0), clip, 1.2)
        assertFrame(1.2, "R" to "G")
        show(twoLayers(clip, overlayStart = 0.0), clip, 1.2)
        assertFrame(1.2, "G" to "G")
        show(twoLayers(clip, overlayStart = 1.0), clip, 1.7)
        assertFrame(1.7, "R" to "black")
    }
}
