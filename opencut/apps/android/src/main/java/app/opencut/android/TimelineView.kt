package app.opencut.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.rememberScrollableState
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Title
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.roundToLong

private const val DP_PER_SECOND = 50f
private const val ZOOM_MIN = 0.05f
private const val ZOOM_MAX = 10f
private val HEADER = 48.dp
private val HANDLE = 28.dp
private val SNAP = 10.dp

/** Converts between ticks and pixels for one zoom level. The playhead always sits at [centre]. */
private class Scale(private val editor: Editor, val pxPerSecond: Float, val centre: Float) {
    fun ticks(px: Float) = (px / pxPerSecond * TICKS_PER_SECOND).roundToLong()
    fun px(ticks: Long) = ticks.toFloat() / TICKS_PER_SECOND * pxPerSecond
    fun x(time: Long) = centre + px(time - editor.playhead)
}

/**
 * The timeline scrolls under a fixed playhead, so scrolling and scrubbing are the same gesture.
 * Gesture priority: two fingers zoom; trim handles win over everything under them; a long press picks a
 * clip up; any other horizontal drag scrubs; a vertical one scrolls the tracks; a tap selects.
 */
@Composable
fun TimelineView(editor: Editor, onAdd: () -> Unit, modifier: Modifier = Modifier) {
    val scrollable = rememberScrollableState { delta ->
        val before = editor.playhead
        editor.seek(before - (delta / editor.pixelsPerSecond * TICKS_PER_SECOND).roundToLong())
        // Reporting the unused part stops a fling at either end.
        if (editor.playhead == before) 0f else delta
    }
    LaunchedEffect(scrollable.isScrollInProgress) { editor.setScrubbing(scrollable.isScrollInProgress) }

    fun zoomBy(factor: Float) {
        editor.zoom = (editor.zoom * factor).coerceIn(ZOOM_MIN, ZOOM_MAX)
    }
    // Pinching isn't possible with a screen reader or a switch.
    val zoomActions = listOf(
        CustomAccessibilityAction(stringResource(R.string.zoom_in)) { zoomBy(2f); true },
        CustomAccessibilityAction(stringResource(R.string.zoom_out)) { zoomBy(0.5f); true },
    )

    BoxWithConstraints(
        modifier
            .semantics { customActions = zoomActions }
            .clipToBounds()
            .background(MaterialTheme.colorScheme.surfaceContainerLow)
            .pointerInput(editor) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                    do {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        if (event.changes.count { it.pressed } > 1) {
                            zoomBy(event.calculateZoom())
                            event.changes.forEach { it.consume() }
                        }
                    } while (event.changes.any { it.pressed })
                }
            }
            .scrollable(scrollable, Orientation.Horizontal),
    ) {
        val pxPerSecond = with(LocalDensity.current) { (DP_PER_SECOND * editor.zoom).dp.toPx() }
        editor.pixelsPerSecond = pxPerSecond
        val width = constraints.maxWidth.toFloat()
        val scale = remember(pxPerSecond, width) { Scale(editor, pxPerSecond, width / 2) }
        // Only clips in this span exist in the composition. It moves in half-screen steps, not every frame.
        val window by remember(scale) {
            derivedStateOf {
                val step = maxOf(1, scale.ticks(width / 2))
                val index = editor.playhead / step
                (index - 2) * step..(index + 3) * step
            }
        }

        Column(Modifier.fillMaxSize()) {
            Ruler(editor, scale)
            Column(
                Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState()).padding(vertical = 4.dp),
                Arrangement.spacedBy(4.dp),
            ) {
                val tracks = editor.tracks
                tracks.all.forEach { track ->
                    key(track.id) { Lane(editor, track, track.id == tracks.main.id, scale, window, onAdd) }
                }
            }
        }
        Box(
            Modifier.align(Alignment.TopCenter).fillMaxHeight().width(2.dp)
                .background(MaterialTheme.colorScheme.onSurface),
        )
    }
}

@Composable
private fun Ruler(editor: Editor, scale: Scale) {
    val measurer = rememberTextMeasurer()
    val style = MaterialTheme.typography.labelSmall.copy(color = MaterialTheme.colorScheme.onSurfaceVariant)
    val line = MaterialTheme.colorScheme.outline
    Canvas(
        Modifier.fillMaxWidth().height(24.dp).pointerInput(scale) {
            detectTapGestures { editor.seek(editor.playhead + scale.ticks(it.x - scale.centre)) }
        },
    ) {
        val steps = listOf(0.5f, 1f, 2f, 5f, 10f, 30f, 60f, 300f, 600f)
        val step = steps.firstOrNull { it * scale.pxPerSecond >= 64.dp.toPx() } ?: steps.last()
        val stepTicks = (step * TICKS_PER_SECOND).toLong()
        var time = maxOf(0, (editor.playhead - scale.ticks(scale.centre)) / stepTicks * stepTicks)
        while (scale.x(time) < size.width) {
            val x = scale.x(time)
            drawLine(line, Offset(x, size.height - 6.dp.toPx()), Offset(x, size.height))
            val label = measurer.measure(formatTime(time).let { if (step < 1) it else it.dropLast(2) }, style)
            drawText(label, topLeft = Offset(x + 3.dp.toPx(), 2.dp.toPx()))
            time += stepTicks
        }
    }
}

@Composable
private fun Lane(editor: Editor, track: Track, isMain: Boolean, scale: Scale, window: LongRange, onAdd: () -> Unit) {
    val dimmed = track.hidden == true || track.type == "audio" && track.muted == true
    Box(
        Modifier.fillMaxWidth().height(if (isMain) 60.dp else 48.dp).clipToBounds()
            .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.35f)),
    ) {
        track.elements.forEach { element ->
            val inView = element.end >= window.first && element.startTime <= window.last
            if (inView || element.id == editor.selectedId) {
                key(element.id) { Clip(editor, element, isMain, scale, window, Modifier.alpha(if (dimmed) 0.4f else 1f)) }
            }
        }
        if (isMain) {
            FilledTonalIconButton(
                onClick = onAdd,
                Modifier.align(Alignment.CenterStart)
                    .offset { IntOffset((scale.x(track.elements.lastOrNull()?.end ?: 0) + HANDLE.toPx()).roundToInt(), 0) },
            ) { Icon(Icons.Default.Add, stringResource(R.string.import_media)) }
        }
        TrackHeader(editor, track)
    }
}

@Composable
private fun TrackHeader(editor: Editor, track: Track) {
    val isText = track.type == "text"
    val off = if (isText) track.hidden == true else track.muted == true
    IconButton(
        onClick = {
            editor.edit { tracks ->
                tracks.mapTrack(track.id) { if (isText) it.copy(hidden = !off) else it.copy(muted = !off) }
            }
        },
        Modifier.size(HEADER).background(MaterialTheme.colorScheme.surfaceContainerLow.copy(alpha = 0.85f)),
    ) {
        Icon(
            when {
                isText && off -> Icons.Default.VisibilityOff
                isText -> Icons.Default.Visibility
                off -> Icons.AutoMirrored.Default.VolumeOff
                else -> Icons.AutoMirrored.Default.VolumeUp
            },
            stringResource(
                when {
                    isText && off -> R.string.show_track
                    isText -> R.string.hide_track
                    off -> R.string.unmute_track
                    else -> R.string.mute_track
                },
            ),
            Modifier.size(18.dp),
        )
    }
}

@Composable
private fun Clip(editor: Editor, element: Element, isMain: Boolean, scale: Scale, window: LongRange, modifier: Modifier) {
    val haptics = LocalHapticFeedback.current
    val density = LocalDensity.current
    val current by rememberUpdatedState(element)
    val selected = editor.selectedId == element.id
    val asset = editor.media[element.mediaId]
    val missing = element.mediaId != null && (asset == null || asset.id in editor.missing)

    // While a clip is held, `held` is where it would start if dropped now.
    var held by remember { mutableStateOf<Long?>(null) }
    var pointerX by remember { mutableFloatStateOf(0f) }
    var grabbed by remember { mutableLongStateOf(0) }
    var snappedTo by remember { mutableStateOf<Long?>(null) }

    fun snapTo(time: Long, edges: List<Long>): Long {
        val points = editor.project.tracks.snapPoints(element.id, editor.playhead)
        val threshold = with(density) { scale.ticks(SNAP.toPx()) }
        val hit = edges.firstNotNullOfOrNull { edge -> snap(time + edge, points, threshold)?.let { it to edge } }
        if (hit != null && hit.first != snappedTo) haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        snappedTo = hit?.first
        return hit?.let { (point, edge) -> point - edge } ?: time
    }

    fun drag() {
        val time = editor.playhead + scale.ticks(pointerX - scale.centre) - grabbed
        held = if (isMain) time else snapTo(time, listOf(0, current.duration)).coerceAtLeast(0)
        if (isMain) editor.draft = editor.project.tracks.move(element.id, time)
    }

    if (held != null) {
        LaunchedEffect(Unit) {
            val edge = with(density) { 56.dp.toPx() }
            var last = withFrameNanos { it }
            while (true) {
                val now = withFrameNanos { it }
                val direction = if (pointerX < edge) -1 else if (pointerX > scale.centre * 2 - edge) 1 else 0
                if (direction != 0) {
                    editor.seek(editor.playhead + direction * scale.ticks(scale.centre * (now - last) / 1e9f))
                    drag()
                }
                last = now
            }
        }
    }

    // A long clip at high zoom is wider than a layout may be, so only the part in the window is laid out.
    val start = held ?: element.startTime
    val end = start + element.duration
    val from = start.coerceIn(minOf(window.first, end), end)
    val to = end.coerceIn(from, maxOf(window.last, from))
    val width = with(density) { scale.px(to - from).coerceAtLeast(2f).toDp() }
    val shape = RoundedCornerShape(6.dp)
    val label = if (element.type == "text") element.str("content").replace('\n', ' ') else element.name

    Box(
        modifier
            .zIndex(if (held != null) 2f else if (selected) 1f else 0f)
            .offset { IntOffset(scale.x(from).roundToInt(), 0) }
            .width(width).fillMaxHeight()
            .alpha(if (held != null) 0.8f else 1f)
            .clip(shape)
            .background(
                when (element.type) {
                    "text" -> TextClipColor
                    "audio" -> AudioClipColor
                    else -> VideoClipColor
                },
            )
            .then(if (selected) Modifier.border(2.dp, MaterialTheme.colorScheme.onSurface, shape) else Modifier)
            .semantics {
                contentDescription = "$label, ${formatTime(element.duration)}"
                this.selected = selected
            }
            .clickable { editor.selectedId = if (selected) null else element.id }
            .pointerInput(scale, isMain) {
                detectDragGesturesAfterLongPress(
                    onDragStart = {
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        editor.selectedId = element.id
                        pointerX = scale.x(maxOf(current.startTime, minOf(window.first, current.end))) + it.x
                        grabbed = editor.playhead + scale.ticks(pointerX - scale.centre) - current.startTime
                        held = current.startTime
                    },
                    onDrag = { change, amount ->
                        change.consume()
                        pointerX += amount.x
                        drag()
                    },
                    onDragEnd = {
                        val drop = held
                        held = null
                        if (drop != null) editor.edit { it.move(element.id, drop) }
                    },
                    onDragCancel = {
                        held = null
                        editor.draft = null
                    },
                )
            },
    ) {
        if (asset != null && !missing && asset.type != "audio") Filmstrip(asset, element, start, from, to, scale)
        Row(
            Modifier.padding(start = 6.dp, end = 6.dp, top = 3.dp).clip(RoundedCornerShape(3.dp))
                .background(Color.Black.copy(alpha = if (missing) 0f else 0.35f)).padding(horizontal = 4.dp),
            Arrangement.spacedBy(3.dp),
            Alignment.CenterVertically,
        ) {
            val icon = when {
                missing -> Icons.Default.Warning
                element.type == "text" -> Icons.Default.Title
                element.type == "audio" -> Icons.Default.MusicNote
                else -> null
            }
            icon?.let { Icon(it, null, Modifier.size(12.dp), Color.White) }
            val rate = element.retime?.let { " · ${it.rate}×" }.orEmpty()
            Text(
                (if (missing) stringResource(R.string.media_missing) else label) + rate,
                color = Color.White,
                style = MaterialTheme.typography.labelSmall,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }

    if (selected && held == null) {
        val trimmed: (Edge, Float) -> Unit = { edge, px ->
            val origin = editor.project.tracks.find(element.id)
            if (origin != null) {
                val at = if (edge == Edge.Start) origin.startTime else origin.end
                val target = if (isMain) at + scale.ticks(px) else snapTo(at + scale.ticks(px), listOf(0))
                editor.draft = editor.project.tracks.trim(element.id, edge, target - at, editor.fps)
            }
        }
        if (from == start) TrimHandle(editor, scale, Edge.Start, trimmed) { scale.x(element.startTime) - HANDLE.toPx() }
        if (to == end) TrimHandle(editor, scale, Edge.End, trimmed) { scale.x(element.end) }
    }
}

@Composable
private fun TrimHandle(
    editor: Editor,
    scale: Scale,
    edge: Edge,
    onDrag: (Edge, Float) -> Unit,
    x: androidx.compose.ui.unit.Density.() -> Float,
) {
    var total by remember { mutableFloatStateOf(0f) }
    val drag by rememberUpdatedState(onDrag)
    val description = stringResource(if (edge == Edge.Start) R.string.trim_start else R.string.trim_end)
    val shape = if (edge == Edge.Start) RoundedCornerShape(topStart = 8.dp, bottomStart = 8.dp) else RoundedCornerShape(topEnd = 8.dp, bottomEnd = 8.dp)
    Box(
        Modifier.zIndex(3f).offset { IntOffset(x().roundToInt(), 0) }.width(HANDLE).fillMaxHeight()
            .clip(shape).background(MaterialTheme.colorScheme.onSurface)
            .semantics { contentDescription = description }
            .pointerInput(scale) {
                detectHorizontalDragGestures(
                    onDragStart = { total = 0f },
                    onDragEnd = { editor.commitDraft() },
                    onDragCancel = { editor.draft = null },
                ) { change, amount ->
                    change.consume()
                    total += amount
                    drag(edge, total)
                }
            },
        Alignment.Center,
    ) {
        Box(Modifier.size(3.dp, 18.dp).background(MaterialTheme.colorScheme.surface, RoundedCornerShape(2.dp)))
    }
}

@Composable
private fun Filmstrip(asset: MediaAsset, element: Element, start: Long, from: Long, to: Long, scale: Scale) {
    val density = LocalDensity.current
    val tilePx = with(density) { 60.dp.toPx() }
    val tileTicks = maxOf(1, scale.ticks(tilePx))
    // Source times are rounded to a power-of-two step so zooming reuses frames instead of decoding new ones.
    val sourceSeconds = tileTicks * element.rate / TICKS_PER_SECOND
    val step = (2.0.pow(floor(kotlin.math.log2(sourceSeconds))) * 1_000_000).toLong().coerceAtLeast(62_500)
    for (index in (from - start) / tileTicks..(to - start) / tileTicks) {
        val source = ticksToUs(element.trimStart + (index * tileTicks * element.rate).roundToLong())
        key(index) {
            Box(Modifier.offset { IntOffset(scale.px(start + index * tileTicks - from).roundToInt(), 0) }.width(60.dp).fillMaxHeight()) {
                Thumbnail(asset, source / step * step, Modifier.fillMaxSize())
            }
        }
    }
}
