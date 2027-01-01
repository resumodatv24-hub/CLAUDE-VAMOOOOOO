package app.opencut.android

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.util.Pair
import androidx.core.graphics.createBitmap
import androidx.core.graphics.toColorInt
import androidx.media3.common.C
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.OverlaySettings
import androidx.media3.common.VideoCompositorSettings
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.ChannelMixingAudioProcessor
import androidx.media3.common.audio.ChannelMixingMatrix
import androidx.media3.common.SpeedParameters
import androidx.media3.common.audio.SpeedProvider
import androidx.media3.common.util.Size
import androidx.media3.effect.AlphaScale
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.MatrixTransformation
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import kotlin.math.ceil
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.roundToLong

// Turns a project into a Media3 Composition. Preview and export both go through here, at different sizes,
// so what is previewed is what is exported. This file is the seam where a shared Rust compositor would go.

/** Overlays share GL texture units with the frame, and GLES only guarantees 16. */
private const val MAX_TEXT_LAYERS_PER_PASS = 8

fun ticksToUs(ticks: Long) = (ticks * 25.0 / 3).roundToLong()
fun usToTicks(us: Long) = (us * 3.0 / 25).roundToLong()

/** Canvas size scaled so its short side is [shortSide], with the even dimensions encoders need. */
fun CanvasSize.scaledTo(shortSide: Int): Size {
    val scale = shortSide.toDouble() / minOf(width, height)
    fun even(value: Int) = (value * scale / 2).roundToInt() * 2
    return Size(even(width), even(height))
}

/** Returns null when there is nothing on the timeline. Elements whose asset isn't in [media] render as gaps. */
fun buildComposition(project: Project, media: Map<String, MediaAsset>, size: Size): Composition? {
    val tracks = project.tracks
    val total = tracks.duration
    if (total == 0L) return null
    val scale = size.height.toDouble() / project.settings.canvasSize.height
    val fps = project.settings.fps

    // The first sequence is drawn on top, matching the order of `overlay`.
    val videoTracks = tracks.overlay.filter { it.type == "video" && it.hidden != true } + tracks.main
    val sequences = videoTracks.map { track ->
        val hidden = track.hidden == true
        sequence(track, media, total, setOf(C.TRACK_TYPE_VIDEO, C.TRACK_TYPE_AUDIO), if (hidden) emptyList() else track.elements, fps) { element, asset ->
            visualItem(element, asset, track.muted == true, size, scale, fps)
        }
    } + tracks.audio.filter { it.muted != true }.map { track ->
        val audible = track.elements.filter { !it.bool("muted") }
        sequence(track, media, track.elements.maxOf { it.end }, setOf(C.TRACK_TYPE_AUDIO), audible, fps) { element, asset ->
            item(element, asset, fps, Effects(audioProcessors(element), emptyList()))
        }
    }

    val textEffects = tracks.overlay.filter { it.type == "text" && it.hidden != true }.reversed()
        .map { TextTrackOverlay(it.elements, size, project.settings.canvasSize.height, scale) }
        .chunked(MAX_TEXT_LAYERS_PER_PASS)
        .map { OverlayEffect(it) }
    // Gaps come out as 16x16 frames, so the output size always has to be set explicitly.
    val present = Presentation.createForWidthAndHeight(size.width, size.height, Presentation.LAYOUT_SCALE_TO_FIT)

    return Composition.Builder(sequences)
        .setEffects(Effects(emptyList(), listOf<Effect>(present) + textEffects))
        // A lone track isn't composited, and Media3 rejects compositor settings for it.
        .apply { if (videoTracks.size > 1) setVideoCompositorSettings(Layers(videoTracks, media.keys, size)) }
        .setHdrMode(
            if (Build.VERSION.SDK_INT >= 29) Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL
            else Composition.HDR_MODE_KEEP_HDR,
        )
        .build()
}

private fun sequence(
    track: Track,
    media: Map<String, MediaAsset>,
    total: Long,
    types: Set<Int>,
    elements: List<Element>,
    fps: FrameRate,
    build: (Element, MediaAsset) -> EditedMediaItem,
): EditedMediaItemSequence {
    val builder = EditedMediaItemSequence.Builder(types)
    var at = 0L
    fun gapUntil(time: Long) {
        // Anything under half a frame is rounding, not a gap.
        if (time - at > fps.ticksPerFrame / 2) builder.addGap(ticksToUs(time) - ticksToUs(at))
    }
    for (element in elements) {
        val asset = media[element.mediaId] ?: continue
        gapUntil(element.startTime)
        builder.addItem(build(element, asset))
        at = element.end
    }
    gapUntil(total)
    return builder.build()
}

private fun visualItem(element: Element, asset: MediaAsset, trackMuted: Boolean, size: Size, scale: Double, fps: FrameRate): EditedMediaItem {
    val video = buildList {
        add(Presentation.createForWidthAndHeight(size.width, size.height, Presentation.LAYOUT_SCALE_TO_FIT))
        transform(element, size, scale)?.let(::add)
        if (element.num("opacity") < 1) add(AlphaScale(element.num("opacity").toFloat()))
    }
    val silent = trackMuted || element.type != "video" || asset.hasAudio != true || element.bool("muted") ||
        element.isSourceAudioEnabled == false
    return item(element, asset, fps, Effects(if (silent) emptyList() else audioProcessors(element), video), silent)
}

private fun item(element: Element, asset: MediaAsset, fps: FrameRate, effects: Effects, removeAudio: Boolean = false): EditedMediaItem {
    val durationUs = ticksToUs(element.end) - ticksToUs(element.startTime)
    val media = MediaItem.Builder().setUri(asset.uri)
    if (element.type == "image") {
        // Media3 goes by type or file extension, and copied files have neither. It only uses the type to tell images
        // from videos and to refuse the ones it doesn't know; the import already checked that Android can decode it.
        media.setMimeType(MimeTypes.IMAGE_PNG).setImageDurationMs(ceil(durationUs / 1000.0).toLong())
        return EditedMediaItem.Builder(media.build())
            .setDurationUs(durationUs)
            .setFrameRate((fps.numerator.toDouble() / fps.denominator).roundToInt())
            .setEffects(effects)
            .build()
    }

    val sourceUs = ticksToUs(element.sourceDuration ?: asset.durationTicks!!)
    val start = ticksToUs(element.trimStart).coerceAtMost(sourceUs - 1)
    val end = (start + (durationUs * element.rate).roundToLong()).coerceAtMost(sourceUs)
    media.setClippingConfiguration(
        MediaItem.ClippingConfiguration.Builder().setStartPositionUs(start).setEndPositionUs(end).build(),
    )
    val builder = EditedMediaItem.Builder(media.build())
        .setDurationUs(sourceUs)
        .setRemoveAudio(removeAudio)
        .setEffects(effects)
    element.retime?.let { builder.setSpeed(SpeedParameters(ConstantSpeed(it.rate.toFloat()), it.maintainPitch == true)) }
    return builder.build()
}

private class ConstantSpeed(private val speed: Float) : SpeedProvider {
    override fun getSpeed(timeUs: Long) = speed
    override fun getNextSpeedChangeTimeUs(timeUs: Long) = C.TIME_UNSET
}

/** Volume in dB, as classic stores it. The mixer also folds surround sources down to stereo. */
private fun audioProcessors(element: Element): List<AudioProcessor> {
    val db = element.num("volume").coerceIn(VOLUME_DB_MIN, VOLUME_DB_MAX)
    val gain = if (db == VOLUME_DB_MIN) 0f else 10.0.pow(db / 20).toFloat()
    val mixer = ChannelMixingAudioProcessor()
    for (channels in 1..6) {
        mixer.putChannelMixingMatrix(ChannelMixingMatrix.createForConstantPower(channels, minOf(channels, 2)).scaleBy(gain))
    }
    return listOf(mixer)
}

/** Scale and clockwise rotation about the centre, then an offset in canvas pixels: classic's transform order. */
private fun transform(element: Element, size: Size, scale: Double): Effect? {
    val scaleX = element.num("transform.scaleX").toFloat()
    val scaleY = element.num("transform.scaleY").toFloat()
    val degrees = element.num("transform.rotate").toFloat()
    val x = (element.num("transform.positionX") * scale).toFloat()
    val y = (element.num("transform.positionY") * scale).toFloat()
    if (scaleX == 1f && scaleY == 1f && degrees == 0f && x == 0f && y == 0f) return null
    val matrix = Matrix().apply {
        postScale(scaleX * size.width, scaleY * size.height)
        // GL's y axis points up, so a clockwise turn is a negative angle here.
        postRotate(-degrees)
        postScale(1f / size.width, 1f / size.height)
        postTranslate(2 * x / size.width, -2 * y / size.height)
    }
    return MatrixTransformation { matrix }
}

/** Media3 fills gaps with opaque black, which would hide the layers below, so those stretches are made transparent. */
private class Layers(tracks: List<Track>, media: Set<String>, private val size: Size) : VideoCompositorSettings {
    private val spans = tracks.map { track ->
        track.elements.filter { it.mediaId in media }.map { ticksToUs(it.startTime)..<ticksToUs(it.end) }
    }

    override fun getOutputSize(inputSizes: List<Size>) = size

    override fun getOverlaySettings(inputId: Int, presentationTimeUs: Long): OverlaySettings {
        val visible = spans[inputId].any { presentationTimeUs in it }
        return object : OverlaySettings {
            override fun getAlphaScale() = if (visible) 1f else 0f
        }
    }
}

/** Draws whichever element of a text track is on screen. Elements on one track never overlap. */
private class TextTrackOverlay(
    private val elements: List<Element>,
    private val size: Size,
    private val canvasHeight: Int,
    private val scale: Double,
) : BitmapOverlay() {
    private val nothing = createBitmap(1, 1)
    private var drawnId: String? = null
    private var drawn = nothing

    private fun active(us: Long) = elements.find { us >= ticksToUs(it.startTime) && us < ticksToUs(it.end) }

    override fun getBitmap(presentationTimeUs: Long): Bitmap {
        val element = active(presentationTimeUs) ?: return nothing
        if (element.id != drawnId) {
            drawn = drawText(element, canvasHeight, scale)
            drawnId = element.id
        }
        return drawn
    }

    override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings {
        val element = active(presentationTimeUs)
        val anchor = Pair(
            ((element?.num("transform.positionX") ?: 0.0) * scale * 2 / size.width).toFloat(),
            (-(element?.num("transform.positionY") ?: 0.0) * scale * 2 / size.height).toFloat(),
        )
        return object : OverlaySettings {
            override fun getAlphaScale() = element?.num("opacity")?.toFloat() ?: 0f
            override fun getRotationDegrees() = -(element?.num("transform.rotate")?.toFloat() ?: 0f)
            override fun getScale(): Pair<Float, Float> = Pair(
                element?.num("transform.scaleX")?.toFloat() ?: 1f,
                element?.num("transform.scaleY")?.toFloat() ?: 1f,
            )
            override fun getBackgroundFrameAnchor() = anchor
        }
    }
}

private const val FONT_SIZE_SCALE_REFERENCE = 90
private const val MAX_TEXT_BITMAP_SIDE = 4096f

/**
 * Text sized and padded as in classic's `text/primitives.ts`. Unlike classic, the block is always centred on
 * the element's position, so changing the alignment doesn't also move the text.
 */
fun drawText(element: Element, canvasHeight: Int, scale: Double): Bitmap {
    val lines = element.str("content").split("\n")
    val bold = element.str("fontWeight") == "bold"
    val italic = element.str("fontStyle") == "italic"
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = element.color("color")
        textSize = (element.num("fontSize") * canvasHeight * scale / FONT_SIZE_SCALE_REFERENCE).toFloat()
        typeface = Typeface.create(
            element.str("fontFamily"),
            when {
                bold && italic -> Typeface.BOLD_ITALIC
                bold -> Typeface.BOLD
                italic -> Typeface.ITALIC
                else -> Typeface.NORMAL
            },
        )
        letterSpacing = (element.num("letterSpacing") * scale / textSize).toFloat()
        isUnderlineText = element.str("textDecoration") == "underline"
        isStrikeThruText = element.str("textDecoration") == "line-through"
    }
    val widths = lines.map(paint::measureText)
    val textWidth = maxOf(1f, widths.max())
    val lineHeight = (paint.textSize * element.num("lineHeight")).toFloat()
    val textHeight = lineHeight * lines.size

    val hasBackground = element.bool("background.enabled")
    val padScale = if (hasBackground) (element.num("fontSize") / 15 * scale).toFloat() else 0f
    val padX = element.num("background.paddingX").toFloat() * padScale
    val padY = element.num("background.paddingY").toFloat() * padScale
    val width = textWidth + padX * 2
    val height = textHeight + padY * 2

    val bitmap = createBitmap(
        ceil(width.coerceAtMost(MAX_TEXT_BITMAP_SIDE)).toInt(),
        ceil(height.coerceAtMost(MAX_TEXT_BITMAP_SIDE)).toInt(),
    )
    val canvas = Canvas(bitmap)
    canvas.translate((bitmap.width - width) / 2, (bitmap.height - height) / 2)
    if (hasBackground) {
        val radius = minOf(width, height) / 2 * (element.num("background.cornerRadius").toFloat() / 100)
        val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = element.color("background.color") }
        canvas.drawRoundRect(RectF(0f, 0f, width, height), radius, radius, fill)
    }
    val baseline = lineHeight / 2 - (paint.descent() + paint.ascent()) / 2
    lines.forEachIndexed { index, line ->
        val x = when (element.str("textAlign")) {
            "left" -> 0f
            "right" -> textWidth - widths[index]
            else -> (textWidth - widths[index]) / 2
        }
        canvas.drawText(line, padX + x, padY + index * lineHeight + baseline, paint)
    }
    return bitmap
}

private fun Element.color(key: String) = runCatching { str(key).toColorInt() }.getOrDefault(android.graphics.Color.WHITE)
