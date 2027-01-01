package app.opencut.android

import android.graphics.Bitmap
import android.graphics.Color
import android.media.MediaMetadataRetriever
import android.os.Build
import androidx.media3.transformer.Composition
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeFalse
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import kotlin.math.abs

/** Imports real files, renders real MP4s with the device's codecs and looks at the pixels that come out. */
@RunWith(AndroidJUnit4::class)
class ExportTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val media = TestMedia()
    private val store = media.store
    private val project = media.project
    private val canvas = project.settings.canvasSize
    private val output = File(context.cacheDir, "test.mp4")

    @After
    fun cleanUp() {
        media.delete()
        output.delete()
    }

    private fun export(tracks: Tracks, vararg assets: MediaAsset): MediaMetadataRetriever {
        // Through disk, so what is rendered is what a reopened project holds.
        store.save(project.withTracks(tracks), assets.toList())
        val id = project.metadata.id
        val composition = buildComposition(store.load(id), store.loadMedia(id).associateBy { it.id }, canvas.scaledTo(360))!!
        val done = CompletableFuture<Unit>()
        instrumentation.runOnMainSync {
            buildTransformer(context, 2_000_000, object : Transformer.Listener {
                override fun onCompleted(composition: Composition, result: ExportResult) {
                    done.complete(Unit)
                }

                override fun onError(composition: Composition, result: ExportResult, exception: ExportException) {
                    done.completeExceptionally(exception)
                }
            }).start(composition, output.path)
        }
        done.get(3, TimeUnit.MINUTES)
        return MediaMetadataRetriever().apply { setDataSource(output.path) }
    }

    private fun MediaMetadataRetriever.meta(key: Int) = extractMetadata(key)
    private fun MediaMetadataRetriever.at(seconds: Double): Bitmap =
        getFrameAtTime((seconds * 1e6).toLong(), MediaMetadataRetriever.OPTION_CLOSEST)!!

    private fun Bitmap.assertColor(expected: Int, x: Int, y: Int, what: String) {
        val actual = getPixel(x, y)
        val off = maxOf(
            abs(Color.red(actual) - Color.red(expected)),
            abs(Color.green(actual) - Color.green(expected)),
            abs(Color.blue(actual) - Color.blue(expected)),
        )
        assertTrue("$what at $x,$y: expected ${Integer.toHexString(expected)}, got ${Integer.toHexString(actual)}", off < 70)
    }

    private fun assertDuration(seconds: Double, video: MediaMetadataRetriever) {
        val actual = video.meta(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong() / 1000.0
        assertEquals(seconds, actual, 0.12)
    }

    @Test
    fun trimmedClipImageOverlayTextAndAudio() {
        val clip = media.import("rgb.mp4")
        val photo = media.import("yellow.png")
        val tone = media.import("tone.mp3")
        val second = TICKS_PER_SECOND
        // Main: green, blue, then a square photo with black bars. Overlay: the photo, half size, top left, 0.5-1.5 s.
        val overlay = mediaElement(photo, second / 2).copy(duration = second).with(
            "transform.scaleX" to 0.5, "transform.scaleY" to 0.5, "transform.positionX" to -160, "transform.positionY" to -90,
        )
        val text = textElement("■■■", second, canvas).copy(duration = second)
            .with("color" to "#ff00ff", "background.enabled" to true, "background.color" to "#ff00ff", "transform.positionY" to 90)
        val tracks = project.tracks
            .appendMain(listOf(mediaElement(clip).copy(trimStart = second, duration = 2 * second), mediaElement(photo).copy(duration = second)))
            .place(overlay).place(text).place(mediaElement(tone))

        export(tracks, clip, photo, tone).use { video ->
            assertDuration(3.0, video)
            assertEquals("yes", video.meta(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO))
            assertEquals("640", video.meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH))
            video.at(0.25).run {
                assertColor(Color.GREEN, 160, 90, "main before the overlay starts")
                assertColor(Color.GREEN, 320, 270, "main before the text starts")
            }
            video.at(0.75).run {
                assertColor(Color.YELLOW, 160, 90, "overlay")
                assertColor(Color.GREEN, 480, 270, "main beside the overlay")
            }
            video.at(1.75).run {
                assertColor(Color.BLUE, 160, 90, "main after the overlay ends")
                assertColor(Color.MAGENTA, 320, 270, "text")
            }
            video.at(2.5).run {
                assertColor(Color.YELLOW, 320, 180, "photo")
                assertColor(Color.BLACK, 40, 180, "bars beside the photo")
                assertColor(Color.YELLOW, 320, 270, "photo after the text ends")
            }
        }
    }

    @Test
    fun twoVideosAtOnce() {
        // The emulator's decoder puts pictures of one video in the other, before the app gets them.
        assumeFalse(Build.HARDWARE in setOf("ranchu", "goldfish"))
        val clip = media.import("rgb.mp4")
        val second = TICKS_PER_SECOND
        // Overlay from 1.5 s, right where the main track changes clips.
        val overlay = mediaElement(clip, second * 3 / 2).copy(duration = second * 9 / 4).with(
            "transform.scaleX" to 0.5, "transform.scaleY" to 0.5, "transform.positionX" to -160, "transform.positionY" to -90,
        )
        val main = List(2) { mediaElement(clip).copy(duration = second * 3 / 2) }

        export(project.tracks.appendMain(main).place(overlay), clip).use { video ->
            // Away from the changes of colour: a frame can land a little off.
            for (time in listOf(1.7, 1.9, 2.1, 2.3)) video.at(time).run {
                assertColor(Color.RED, 160, 90, "overlay at $time s")
                assertColor(Color.RED, 480, 270, "main at $time s")
            }
            for (time in listOf(2.7, 2.85)) video.at(time).run {
                assertColor(Color.GREEN, 160, 90, "overlay at $time s")
                assertColor(Color.GREEN, 480, 270, "main at $time s")
            }
        }
    }

    @Test
    fun speedAndRotation() {
        val clip = media.import("rgb.mp4")
        val element = mediaElement(clip).with("transform.rotate" to 90)
        val tracks = project.tracks.appendMain(listOf(element)).setRate(element.id, 2.0)

        export(tracks, clip).use { video ->
            assertDuration(1.5, video)
            video.at(0.25).assertColor(Color.RED, 320, 180, "first third")
            video.at(0.75).assertColor(Color.GREEN, 320, 180, "second third")
            video.at(1.25).run {
                assertColor(Color.BLUE, 320, 180, "last third")
                assertColor(Color.BLACK, 40, 180, "outside the clip turned on its side")
            }
        }
    }

    @Test
    fun missingMediaLeavesAGapInsteadOfShiftingTheRest() {
        val clip = media.import("rgb.mp4")
        val lost = clip.copy(id = newId())
        val second = TICKS_PER_SECOND
        val tracks = project.tracks.appendMain(listOf(mediaElement(lost).copy(duration = second), mediaElement(clip).copy(duration = second)))

        export(tracks, clip).use { video ->
            assertDuration(2.0, video)
            video.at(0.5).assertColor(Color.BLACK, 320, 180, "gap")
            video.at(1.5).assertColor(Color.RED, 320, 180, "clip after the gap")
        }
    }
}
