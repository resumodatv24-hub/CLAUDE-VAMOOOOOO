package app.opencut.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

private const val S = TICKS_PER_SECOND

class TimelineTest {
    private val fps = FrameRate(30, 1)
    private val empty = newProject("t", CanvasSize(1920, 1080)).tracks

    private fun video(id: String, seconds: Long, start: Long = 0) =
        mediaElement(MediaAsset(id = "m$id", name = id, type = "video", size = 1, lastModified = 0, duration = seconds.toDouble(), uri = "x"), start)
            .copy(id = id)

    private fun main(vararg clips: Element) = empty.appendMain(clips.toList())
    private fun Tracks.ids() = main.elements.map { it.id }

    /** The invariant every edit must keep: trims plus the visible part add up to the whole source. */
    private fun assertSourceIntact(element: Element) = assertEquals(
        element.sourceDuration!!.toDouble(),
        element.trimStart + element.duration * element.rate + element.trimEnd,
        1.0,
    )

    @Test fun mainTrackIsPacked() {
        val tracks = main(video("a", 4), video("b", 3))
        assertEquals(listOf(0L, 4 * S), tracks.main.elements.map { it.startTime })
        assertEquals(7 * S, tracks.duration)
        assertEquals(0L, tracks.delete("a").find("b")!!.startTime)
    }

    @Test fun splitKeepsEverySourceTick() {
        val at = S + 1
        val tracks = main(video("a", 4)).setRate("a", 1.5).split("a", at, rightId = "b")
        val left = tracks.find("a")!!
        val right = tracks.find("b")!!
        assertEquals(at, right.startTime)
        assertEquals(left.end, right.startTime)
        assertSourceIntact(left)
        assertSourceIntact(right)
        assertEquals(Math.round(at * 1.5), right.trimStart)
    }

    @Test fun splitOutsideTheClipDoesNothing() {
        val tracks = main(video("a", 4))
        assertSame(tracks, tracks.split("a", 0))
        assertSame(tracks, tracks.split("a", 4 * S))
    }

    @Test fun trimIsClampedToSourceAndOneFrame() {
        val tracks = main(video("a", 4))
        val shorter = tracks.trim("a", Edge.End, -S, fps)
        assertEquals(3 * S, shorter.find("a")!!.duration)
        assertSourceIntact(shorter.find("a")!!)
        assertEquals(4 * S, shorter.trim("a", Edge.End, 99 * S, fps).find("a")!!.duration)
        assertEquals(fps.ticksPerFrame, tracks.trim("a", Edge.End, -99 * S, fps).find("a")!!.duration)

        val head = tracks.trim("a", Edge.Start, S, fps).tidy().find("a")!!
        assertEquals(0L, head.startTime)
        assertEquals(S, head.trimStart)
        assertSourceIntact(head)
        assertEquals(4 * S, main(head).trim("a", Edge.Start, -99 * S, fps).find("a")!!.duration)
    }

    @Test fun trimAtDoubleSpeedConsumesTwiceTheSource() {
        val fast = main(video("a", 4)).setRate("a", 2.0)
        assertEquals(2 * S, fast.duration)
        val trimmed = fast.trim("a", Edge.Start, S / 2, fps).find("a")!!
        assertEquals(S, trimmed.trimStart)
        assertSourceIntact(trimmed)
        assertNull(fast.setRate("a", 1.0).find("a")!!.retime)
        assertEquals(4 * S, fast.setRate("a", 1.0).duration)
    }

    @Test fun overlayTrimStopsAtNeighbours() {
        val tracks = main(video("m", 20)).place(video("a", 4)).let { it.place(video("b", 4, 5 * S), it.overlay[0].id) }
        assertEquals(1, tracks.overlay.size)
        val short = tracks.trim("a", Edge.End, -2 * S, fps)
        assertEquals(4 * S, short.trim("a", Edge.End, 99 * S, fps).find("a")!!.duration)
        val b = tracks.trim("b", Edge.Start, S, fps).trim("b", Edge.Start, -99 * S, fps).find("b")!!
        assertEquals(5 * S, b.startTime)
    }

    @Test fun moveReordersMainAndRelocatesOverlays() {
        val tracks = main(video("a", 2), video("b", 2), video("c", 2))
        assertEquals(listOf("b", "a", "c"), tracks.move("a", 2 * S).ids())
        assertEquals(listOf("c", "a", "b"), tracks.move("c", -S).ids())

        val overlays = tracks.place(video("x", 2)).let { it.place(video("y", 2, 3 * S), it.overlay[0].id) }
        assertEquals(1, overlays.overlay.size)
        val collided = overlays.move("y", S)
        assertEquals(2, collided.overlay.size)
        assertEquals(S, collided.find("y")!!.startTime)
        assertEquals(1, collided.move("y", 2 * S).move("y", 2 * S).overlay.count { t -> t.elements.any { it.id == "x" } })
    }

    @Test fun textGoesAboveVideoAndEmptyTracksDisappear() {
        val text = textElement("hi", 0, CanvasSize(1080, 1920))
        val tracks = main(video("a", 2)).place(text).place(video("x", 2))
        assertEquals(listOf("text", "video"), tracks.overlay.map { it.type })
        assertEquals(listOf("video"), tracks.delete(text.id).overlay.map { it.type })
    }

    @Test fun duplicateAndSwitchLayer() {
        val tracks = main(video("a", 2), video("b", 2))
        assertEquals(listOf("a", "copy", "b"), tracks.duplicate("a", "copy").ids())
        val lifted = tracks.switchLayer("b")
        assertEquals(listOf("a"), lifted.ids())
        assertEquals(2 * S, lifted.find("b")!!.startTime)
        assertEquals(listOf("a", "b"), lifted.switchLayer("b").ids())
    }

    @Test fun snapPicksTheNearestPointInRange() {
        assertEquals(100L, snap(104, listOf(0, 100, 110), 5))
        assertNull(snap(50, listOf(0, 100), 5))
    }

    @Test fun ntscFramesAreExactTicks() {
        assertEquals(4004L, FrameRate(30_000, 1001).ticksPerFrame)
        assertEquals(8008L, 8000L.roundToFrame(FrameRate(30_000, 1001)))
    }
}
