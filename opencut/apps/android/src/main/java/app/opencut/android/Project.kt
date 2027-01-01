package app.opencut.android

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import java.time.Instant
import java.util.UUID

// The project schema is opencut-classic's `SerializedProject` (storage version 31), field for field,
// so projects can move between clients once the rewrite settles on a shared format.
// All times are integer ticks, as in classic's `rust/crates/time`.

const val TICKS_PER_SECOND = 120_000L
const val PROJECT_VERSION = 31
const val VOLUME_DB_MIN = -60.0
const val VOLUME_DB_MAX = 20.0
val DEFAULT_ELEMENT_DURATION = 5 * TICKS_PER_SECOND

val ProjectJson = Json {
    encodeDefaults = true
    explicitNulls = false
}

fun newId() = UUID.randomUUID().toString()
fun nowIso() = Instant.now().toString()

@Serializable
data class FrameRate(val numerator: Int, val denominator: Int) {
    val ticksPerFrame get() = TICKS_PER_SECOND * denominator / numerator
}

@Serializable
data class CanvasSize(val width: Int, val height: Int)

@Serializable
data class Background(val type: String = "color", val color: String? = null, val blurIntensity: Double? = null)

@Serializable
data class Settings(
    val fps: FrameRate = FrameRate(30, 1),
    val canvasSize: CanvasSize = CanvasSize(1920, 1080),
    val canvasSizeMode: String? = null,
    val lastCustomCanvasSize: CanvasSize? = null,
    val originalCanvasSize: CanvasSize? = null,
    val background: Background = Background(color = "#000000"),
)

@Serializable
data class Metadata(
    val id: String,
    val name: String,
    val thumbnail: String? = null,
    val duration: Long = 0,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class Retime(val rate: Double, val maintainPitch: Boolean? = null)

@Serializable
data class Element(
    val type: String,
    val id: String = newId(),
    val name: String,
    val duration: Long,
    val startTime: Long = 0,
    val trimStart: Long = 0,
    val trimEnd: Long = 0,
    val sourceDuration: Long? = null,
    val params: Map<String, JsonPrimitive>,
    val mediaId: String? = null,
    val sourceType: String? = null,
    val isSourceAudioEnabled: Boolean? = null,
    val hidden: Boolean? = null,
    val retime: Retime? = null,
) {
    val end get() = startTime + duration
    val rate get() = retime?.rate ?: 1.0
    val hasAudio get() = type == "video" || type == "audio"
    val isVisual get() = type != "audio"

    fun num(key: String) = params[key]?.doubleOrNull ?: DEFAULT_PARAMS[key]?.doubleOrNull ?: 0.0
    fun str(key: String) = params[key]?.contentOrNull ?: DEFAULT_PARAMS[key]?.contentOrNull ?: ""
    fun bool(key: String) = params[key]?.booleanOrNull ?: false
    fun with(vararg values: Pair<String, Any>) = copy(
        params = params + values.associate { (key, value) ->
            key to when (value) {
                is Number -> JsonPrimitive(value)
                is Boolean -> JsonPrimitive(value)
                else -> JsonPrimitive(value.toString())
            }
        },
    )
}

@Serializable
data class Track(
    val id: String = newId(),
    val name: String,
    val type: String,
    val elements: List<Element> = emptyList(),
    val muted: Boolean? = null,
    val hidden: Boolean? = null,
)

@Serializable
data class Tracks(val overlay: List<Track>, val main: Track, val audio: List<Track>)

@Serializable
data class Scene(
    val id: String = newId(),
    val name: String,
    val isMain: Boolean,
    val tracks: Tracks,
    val bookmarks: List<JsonElement> = emptyList(),
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class ViewState(val zoomLevel: Double = 1.0, val scrollLeft: Double = 0.0, val playheadTime: Long = 0)

@Serializable
data class Project(
    val metadata: Metadata,
    val scenes: List<Scene>,
    val currentSceneId: String,
    val settings: Settings,
    val version: Int = PROJECT_VERSION,
    val timelineViewState: ViewState? = null,
) {
    val tracks get() = scenes.first { it.id == currentSceneId }.tracks

    fun withTracks(tracks: Tracks) = copy(
        scenes = scenes.map { if (it.id == currentSceneId) it.copy(tracks = tracks, updatedAt = nowIso()) else it },
        metadata = metadata.copy(duration = tracks.duration, updatedAt = nowIso()),
    )
}

/** Same shape as classic's `MediaAssetData`, plus the Android `uri` the file is read from. */
@Serializable
data class MediaAsset(
    val id: String = newId(),
    val name: String,
    val type: String,
    val size: Long,
    val lastModified: Long,
    val width: Int? = null,
    val height: Int? = null,
    /** Seconds, as in classic. */
    val duration: Double? = null,
    val hasAudio: Boolean? = null,
    val uri: String,
) {
    val durationTicks get() = duration?.let { Math.round(it * TICKS_PER_SECOND) }
}

private val VISUAL_PARAMS = mapOf(
    "transform.positionX" to JsonPrimitive(0),
    "transform.positionY" to JsonPrimitive(0),
    "transform.scaleX" to JsonPrimitive(1),
    "transform.scaleY" to JsonPrimitive(1),
    "transform.rotate" to JsonPrimitive(0),
    "opacity" to JsonPrimitive(1),
    "blendMode" to JsonPrimitive("normal"),
)
private val AUDIO_PARAMS = mapOf("volume" to JsonPrimitive(0), "muted" to JsonPrimitive(false))
private val TEXT_PARAMS = mapOf(
    "content" to JsonPrimitive("Default text"),
    "fontSize" to JsonPrimitive(15),
    "fontFamily" to JsonPrimitive("Arial"),
    "color" to JsonPrimitive("#ffffff"),
    "textAlign" to JsonPrimitive("center"),
    "fontWeight" to JsonPrimitive("normal"),
    "fontStyle" to JsonPrimitive("normal"),
    "textDecoration" to JsonPrimitive("none"),
    "letterSpacing" to JsonPrimitive(0),
    "lineHeight" to JsonPrimitive(1.2),
    "background.enabled" to JsonPrimitive(false),
    "background.color" to JsonPrimitive("#000000"),
    "background.cornerRadius" to JsonPrimitive(0),
    "background.paddingX" to JsonPrimitive(30),
    "background.paddingY" to JsonPrimitive(42),
    "background.offsetX" to JsonPrimitive(0),
    "background.offsetY" to JsonPrimitive(0),
)
private val DEFAULT_PARAMS = VISUAL_PARAMS + AUDIO_PARAMS + TEXT_PARAMS

fun newProject(name: String, canvas: CanvasSize): Project {
    val now = nowIso()
    val scene = Scene(
        name = "Main scene",
        isMain = true,
        tracks = Tracks(
            overlay = emptyList(),
            main = Track(name = "Main Track", type = "video", muted = false, hidden = false),
            audio = emptyList(),
        ),
        createdAt = now,
        updatedAt = now,
    )
    return Project(
        metadata = Metadata(id = newId(), name = name, createdAt = now, updatedAt = now),
        scenes = listOf(scene),
        currentSceneId = scene.id,
        settings = Settings(canvasSize = canvas, canvasSizeMode = "preset"),
    )
}

fun mediaElement(asset: MediaAsset, startTime: Long = 0) = Element(
    type = asset.type,
    name = asset.name,
    duration = asset.durationTicks ?: DEFAULT_ELEMENT_DURATION,
    startTime = startTime,
    sourceDuration = asset.durationTicks,
    mediaId = asset.id,
    sourceType = if (asset.type == "audio") "upload" else null,
    params = when (asset.type) {
        "video" -> VISUAL_PARAMS + AUDIO_PARAMS
        "audio" -> AUDIO_PARAMS
        else -> VISUAL_PARAMS
    },
)

fun textElement(content: String, startTime: Long, canvas: CanvasSize) = Element(
    type = "text",
    name = "Text",
    duration = DEFAULT_ELEMENT_DURATION,
    startTime = startTime,
    params = TEXT_PARAMS + VISUAL_PARAMS,
).with(
    "content" to content,
    // Font size is relative to canvas height, so classic's default of 15 overflows a portrait canvas.
    "fontSize" to if (canvas.height > canvas.width) 6 else 15,
)
