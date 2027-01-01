package app.opencut.android

import kotlin.math.abs
import kotlin.math.roundToLong

// Pure edit operations, with no Android types, mirroring classic's `commands/timeline`.
// The one deliberate difference: the main track is always gapless (classic's "ripple" mode, always on),
// because closing small gaps by hand is impractical on a touch screen.

enum class Edge { Start, End }

val Tracks.all get() = overlay + main + audio
val Tracks.duration get() = all.maxOf { track -> track.elements.maxOfOrNull { it.end } ?: 0L }

fun Tracks.find(id: String?) = all.firstNotNullOfOrNull { track -> track.elements.find { it.id == id } }
fun Tracks.trackOf(id: String?) = all.find { track -> track.elements.any { it.id == id } }

fun Tracks.mapTracks(transform: (Track) -> Track) =
    Tracks(overlay.map(transform), transform(main), audio.map(transform))

fun Tracks.mapTrack(id: String, transform: (Track) -> Track) = mapTracks { if (it.id == id) transform(it) else it }

fun Tracks.update(id: String, transform: (Element) -> Element) =
    mapTracks { track -> track.copy(elements = track.elements.map { if (it.id == id) transform(it) else it }) }

/** Packs the main track, sorts the others and drops the ones left empty. */
fun Tracks.tidy(): Tracks {
    var at = 0L
    val packed = main.elements.map { element -> element.copy(startTime = at).also { at = it.end } }
    fun List<Track>.settle() =
        filter { it.elements.isNotEmpty() }.map { it.copy(elements = it.elements.sortedBy(Element::startTime)) }
    return Tracks(overlay.settle(), main.copy(elements = packed), audio.settle())
}

fun Tracks.appendMain(elements: List<Element>) = copy(main = main.copy(elements = main.elements + elements)).tidy()

/** Puts [element] on [preferred], or the first track of its kind with room, or a new one. */
fun Tracks.place(element: Element, preferred: String? = null): Tracks {
    val type = when (element.type) {
        "text", "audio" -> element.type
        else -> "video"
    }
    val candidates = (if (type == "audio") audio else overlay).filter { it.type == type }
    val room = candidates.sortedByDescending { it.id == preferred }
        .find { track -> track.elements.none { it.startTime < element.end && element.startTime < it.end } }
    if (room != null) return mapTrack(room.id) { it.copy(elements = it.elements + element) }.tidy()

    return when (type) {
        "audio" -> copy(audio = audio + Track(name = "Audio track", type = type, elements = listOf(element), muted = false))
        // overlay[0] is the topmost layer: text goes over everything, video goes just under the text.
        "text" -> copy(overlay = listOf(Track(name = "Text track", type = type, elements = listOf(element), hidden = false)) + overlay)
        else -> {
            val track = Track(name = "Video track", type = type, elements = listOf(element), muted = false, hidden = false)
            val index = overlay.indexOfLast { it.type == "text" } + 1
            copy(overlay = overlay.take(index) + track + overlay.drop(index))
        }
    }
}

fun Tracks.delete(id: String) =
    mapTracks { track -> track.copy(elements = track.elements.filter { it.id != id }) }.tidy()

/** Splits at [time]; returns the tracks unchanged when the playhead isn't inside the element. */
fun Tracks.split(id: String, time: Long, rightId: String = newId()): Tracks {
    val element = find(id) ?: return this
    if (time <= element.startTime || time >= element.end) return this
    val left = time - element.startTime
    // Round the source split point once and derive the right side from it, so no source tick is lost or repeated.
    val leftSource = (left * element.rate).roundToLong()
    val rightSource = (element.duration * element.rate).roundToLong() - leftSource
    val halves = listOf(
        element.copy(duration = left, trimEnd = element.trimEnd + rightSource),
        element.copy(
            id = rightId,
            startTime = time,
            duration = element.duration - left,
            trimStart = element.trimStart + leftSource,
        ),
    )
    return mapTracks { track -> track.copy(elements = track.elements.flatMap { if (it.id == id) halves else listOf(it) }) }
}

/**
 * Moves one edge of an element by [delta] ticks, limited by the source, the neighbours and one frame of length.
 * The main track is left unpacked so a drag can be previewed in place; call [tidy] to commit.
 */
fun Tracks.trim(id: String, edge: Edge, delta: Long, fps: FrameRate): Tracks {
    val element = find(id) ?: return this
    val track = trackOf(id) ?: return this
    val isMain = track.id == main.id
    val others = track.elements.filter { it.id != id }
    val frame = fps.ticksPerFrame
    val rate = element.rate
    val snapped = (delta.toDouble() / frame).roundToLong() * frame

    return update(id) {
        when (edge) {
            Edge.Start -> {
                val sourceRoom = if (it.sourceDuration == null) Long.MAX_VALUE / 4 else (it.trimStart / rate).toLong()
                val floor = if (isMain) Long.MAX_VALUE / 4 else {
                    it.startTime - (others.filter { o -> o.end <= it.startTime }.maxOfOrNull(Element::end) ?: 0L)
                }
                val change = snapped.coerceIn(-minOf(sourceRoom, floor), maxOf(0, it.duration - frame))
                it.copy(
                    startTime = it.startTime + change,
                    duration = it.duration - change,
                    trimStart = maxOf(0, it.trimStart + (change * rate).roundToLong()),
                )
            }
            Edge.End -> {
                val sourceRoom = it.sourceDuration?.let { total ->
                    maxOf(0, ((total - it.trimStart) / rate).toLong() - it.duration)
                } ?: (Long.MAX_VALUE / 4)
                val ceiling = if (isMain) Long.MAX_VALUE / 4 else {
                    others.filter { o -> o.startTime >= it.end }.minOfOrNull(Element::startTime)?.minus(it.end)
                        ?: (Long.MAX_VALUE / 4)
                }
                val change = snapped.coerceIn(minOf(0, frame - it.duration), minOf(sourceRoom, ceiling))
                it.copy(
                    duration = it.duration + change,
                    trimEnd = maxOf(0, it.trimEnd - (change * rate).roundToLong()),
                )
            }
        }
    }
}

/** Reorders on the main track; elsewhere moves in time, onto another track if the spot is taken. */
fun Tracks.move(id: String, startTime: Long): Tracks {
    val element = find(id) ?: return this
    val track = trackOf(id) ?: return this
    val rest = track.elements.filter { it.id != id }
    if (track.id == main.id) {
        val centre = startTime + element.duration / 2
        val movingRight = startTime > element.startTime
        val index = rest.count {
            val other = it.startTime + it.duration / 2
            if (movingRight) other <= centre else other < centre
        }
        return copy(main = main.copy(elements = rest.take(index) + element + rest.drop(index))).tidy()
    }
    return mapTrack(track.id) { it.copy(elements = rest) }
        .place(element.copy(startTime = maxOf(0, startTime)), preferred = track.id)
        .tidy()
}

fun Tracks.duplicate(id: String, copyId: String = newId()): Tracks {
    val element = find(id) ?: return this
    val track = trackOf(id) ?: return this
    val copy = element.copy(id = copyId, startTime = element.end)
    if (track.id != main.id) return place(copy, preferred = track.id)
    return copy(main = main.copy(elements = main.elements.flatMap { if (it.id == id) listOf(it, copy) else listOf(it) })).tidy()
}

/** Toggles a video or image between the main track and an overlay track. */
fun Tracks.switchLayer(id: String): Tracks {
    val element = find(id) ?: return this
    if (trackOf(id)?.id != main.id) return delete(id).appendMain(listOf(element))
    return delete(id).place(element)
}

fun Tracks.setRate(id: String, rate: Double): Tracks {
    val element = find(id) ?: return this
    val track = trackOf(id) ?: return this
    val source = element.duration * element.rate
    val changed = element.copy(
        duration = maxOf(1, (source / rate).roundToLong()),
        retime = if (rate == 1.0) null else Retime(rate, element.retime?.maintainPitch ?: true),
    )
    if (track.id == main.id) return update(id) { changed }.tidy()
    return mapTrack(track.id) { it.copy(elements = it.elements - element) }.place(changed, preferred = track.id).tidy()
}

fun Tracks.snapPoints(except: String, playhead: Long) =
    listOf(0L, playhead) + all.flatMap { it.elements }.filter { it.id != except }.flatMap { listOf(it.startTime, it.end) }

/** The snap point nearest to [time], or null when none is within [threshold]. */
fun snap(time: Long, points: List<Long>, threshold: Long) =
    points.minByOrNull { abs(it - time) }?.takeIf { abs(it - time) <= threshold }

fun Long.roundToFrame(fps: FrameRate) = (toDouble() / fps.ticksPerFrame).roundToLong() * fps.ticksPerFrame
