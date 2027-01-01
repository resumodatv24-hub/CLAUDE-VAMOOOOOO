package app.opencut.android

import android.app.ActivityManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.net.toUri
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.Size
import androidx.media3.effect.SingleInputVideoGraph
import androidx.media3.exoplayer.ExoTimeoutException
import androidx.media3.transformer.Composition
import androidx.media3.transformer.CompositionPlayer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException

private const val UNDO_LIMIT = 100
private const val PREVIEW_SHORT_SIDE = 540
private const val PREVIEW_SHORT_SIDE_CONSTRAINED = 360

enum class SaveState { Saved, Saving, Failed }
enum class Target { Main, Overlay, Audio }

private val Composition.videoLayers get() = sequences.count { C.TRACK_TYPE_VIDEO in it.trackTypes }

/** Works for [composition] and any other with as many video layers. */
fun buildPlayer(context: Context, composition: Composition, layered: SeekableVideoGraph.Factory) = CompositionPlayer.Builder(context)
    // Compositing costs an extra pass per layer, so a single video track skips it.
    .setVideoGraphFactory(if (composition.videoLayers > 1) layered else SingleInputVideoGraph.Factory())
    .setAudioAttributes(
        AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),
        /* handleAudioFocus = */ true,
    )
    .build()

/** An open project: its edit history, preview player and autosave. Main thread only. */
class Editor(private val app: App, initial: Project, initialMedia: List<MediaAsset>) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    var project by mutableStateOf(initial)
        private set
    var media by mutableStateOf(initialMedia.associateBy { it.id })
        private set
    var missing by mutableStateOf(emptySet<String>())
        private set
    var selectedId by mutableStateOf<String?>(null)
    var playhead by mutableLongStateOf(initial.timelineViewState?.playheadTime ?: 0)
        private set
    var zoom by mutableFloatStateOf(initial.timelineViewState?.zoomLevel?.toFloat() ?: 1f)
    /** Set by the timeline at layout, for turning drags into time. */
    var pixelsPerSecond = 1f
    var isPlaying by mutableStateOf(false)
        private set
    var saveState by mutableStateOf(SaveState.Saved)
        private set
    var isImporting by mutableStateOf(false)
        private set
    var message by mutableStateOf<String?>(null)
    var player by mutableStateOf<CompositionPlayer?>(null)
        private set

    /** What a drag in progress would produce. Shown on the timeline, never saved. */
    var draft by mutableStateOf<Tracks?>(null)

    private val undoStack = mutableStateListOf<Project>()
    private val redoStack = mutableStateListOf<Project>()
    private val saves = Channel<Pair<Project, Collection<MediaAsset>>>(Channel.CONFLATED)
    private var playerLayers = 0
    private var playerSize: Size? = null
    private var isScrubbing = false
    private var graph = SeekableVideoGraph.Factory()
    private var previewing = false

    val tracks get() = draft ?: project.tracks
    val duration get() = project.tracks.duration
    val fps get() = project.settings.fps
    val canvas get() = project.settings.canvasSize
    val selected get() = tracks.find(selectedId)
    val canUndo get() = undoStack.isNotEmpty()
    val canRedo get() = redoStack.isNotEmpty()

    /** Finishes once [close] has been called and the last change is on disk. */
    val saver = scope.launch {
        withContext(NonCancellable) {
            for ((project, media) in saves) {
                saveState = SaveState.Saving
                saveState = try {
                    withContext(Dispatchers.IO) { app.store.save(project, media) }
                    SaveState.Saved
                } catch (e: IOException) {
                    Log.e("Editor", "Autosave failed", e)
                    SaveState.Failed
                }
            }
        }
    }

    // Editing

    fun edit(change: (Tracks) -> Tracks) {
        draft = null
        val next = change(project.tracks)
        if (next != project.tracks) commit(project.withTracks(next))
    }

    fun commitDraft() = draft?.let { tracks -> edit { tracks.tidy() } }

    fun setCanvas(size: CanvasSize) {
        if (size != canvas) commit(project.copy(settings = project.settings.copy(canvasSize = size, canvasSizeMode = "preset")))
    }

    fun undo() = step(undoStack, redoStack)
    fun redo() = step(redoStack, undoStack)

    private fun step(from: MutableList<Project>, to: MutableList<Project>) {
        val target = from.removeLastOrNull() ?: return
        to += project
        show(target)
    }

    private fun commit(next: Project) {
        undoStack += project
        if (undoStack.size > UNDO_LIMIT) undoStack.removeAt(0)
        redoStack.clear()
        show(next)
    }

    private fun show(next: Project) {
        draft = null
        project = next
        playhead = playhead.coerceIn(0, duration)
        if (next.tracks.find(selectedId) == null) selectedId = null
        refreshPlayer()
        save()
    }

    fun save() {
        val view = ViewState(zoomLevel = zoom.toDouble(), playheadTime = playhead)
        saves.trySend(project.copy(timelineViewState = view) to media.values)
    }

    fun close() {
        stopPreview()
        save()
        saves.close()
        scope.cancel()
    }

    // Media

    private suspend fun updateMissing(): Boolean {
        val all = media.values
        val unreadable = withContext(Dispatchers.IO) {
            all.filterNot { app.contentResolver.canRead(it.uri.toUri()) }.map { it.id }.toSet()
        }
        if (unreadable == missing) return false
        missing = unreadable
        return true
    }

    fun import(uris: List<Uri>, target: Target) = importing {
        val assets = uris.mapNotNull { importOne(it) }
        media = media + assets.associateBy { it.id }
        edit { tracks ->
            when (target) {
                Target.Main -> tracks.appendMain(assets.map { mediaElement(it) })
                else -> {
                    var at = playhead.roundToFrame(fps)
                    assets.fold(tracks) { result, asset ->
                        result.place(mediaElement(asset, at)).also { at += asset.durationTicks ?: DEFAULT_ELEMENT_DURATION }
                    }
                }
            }
        }
    }

    /** Points a missing asset at a newly picked file, keeping every clip that uses it. */
    fun relink(assetId: String, uri: Uri) = importing {
        val old = media[assetId] ?: return@importing
        val new = importOne(uri) ?: return@importing
        val needed = project.tracks.all.flatMap { it.elements }.filter { it.mediaId == assetId && it.sourceDuration != null }
            .maxOfOrNull { it.trimStart + it.duration * it.rate } ?: 0.0
        if (new.type != old.type || (new.durationTicks ?: 0) + fps.ticksPerFrame < needed) {
            message = app.getString(R.string.error_relink_mismatch)
            return@importing
        }
        media = media + (assetId to new.copy(id = assetId))
        missing = missing - assetId
        refreshPlayer()
        save()
    }

    private suspend fun importOne(uri: Uri): MediaAsset? {
        val dir = app.store.dir(project.metadata.id)
        return try {
            withContext(Dispatchers.IO) { importMedia(app, uri, dir) }
        } catch (e: ImportException) {
            message = app.getString(e.messageId, *e.args)
            null
        } catch (e: IOException) {
            Log.e("Editor", "Import failed", e)
            message = app.getString(R.string.error_import, e.message.orEmpty())
            null
        } catch (e: SecurityException) {
            Log.e("Editor", "Import refused", e)
            message = app.getString(R.string.error_import, e.message.orEmpty())
            null
        }
    }

    private fun importing(block: suspend () -> Unit) {
        scope.launch {
            isImporting = true
            try {
                block()
            } finally {
                isImporting = false
            }
        }
    }

    // Preview

    /** Lower on weak devices, and on hot ones the next time the editor comes to the front. */
    var previewShortSide = PREVIEW_SHORT_SIDE
        private set

    fun startPreview() {
        previewing = true
        val lowRam = app.getSystemService(ActivityManager::class.java).isLowRamDevice
        val hot = Build.VERSION.SDK_INT >= 29 &&
            app.getSystemService(PowerManager::class.java).currentThermalStatus >= PowerManager.THERMAL_STATUS_SEVERE
        previewShortSide = if (lowRam || hot) PREVIEW_SHORT_SIDE_CONSTRAINED else PREVIEW_SHORT_SIDE
        // One unreadable file would make the whole player fail.
        scope.launch { if (updateMissing() || player == null) refreshPlayer() }
    }

    fun stopPreview() {
        previewing = false
        releasePlayer()
    }

    private fun releasePlayer() {
        player?.release()
        player = null
        isPlaying = false
    }

    fun togglePlay() {
        // There is no player after a failure, so playing or seeking is also how to try again.
        if (player == null) refreshPlayer()
        val player = player ?: return
        if (isPlaying) return player.pause()
        if (playhead >= duration - fps.ticksPerFrame) seek(0)
        player.play()
    }

    fun seek(time: Long) {
        playhead = time.coerceIn(0, duration)
        val player = player ?: return refreshPlayer()
        // Media3's scrubbing mode skips seeks separately for each layer, so with several of them this does it instead.
        if (isScrubbing && playerLayers > 1 && player.playbackState == Player.STATE_BUFFERING) return
        graph.seek(player, playerPosition())
    }

    fun stepFrame(frames: Int) {
        player?.pause()
        seek(playhead.roundToFrame(fps) + frames * fps.ticksPerFrame)
    }

    fun setScrubbing(scrubbing: Boolean) {
        if (scrubbing) player?.pause()
        isScrubbing = scrubbing
        player?.isScrubbingModeEnabled = scrubbing && playerLayers == 1
        if (!scrubbing) seek(playhead)
    }

    fun followPlayer() {
        player?.let { playhead = usToTicks(it.currentPosition * 1000).coerceIn(0, duration) }
    }

    /** Rounded up so a frame's own start time never lands just before it, and kept on the last frame at the end. */
    private fun playerPosition(): Long {
        val last = maxOf(0, duration - fps.ticksPerFrame)
        return (ticksToUs(minOf(playhead, last)) + 999) / 1000
    }

    private fun refreshPlayer() {
        if (!previewing) return
        // A player without a composition throws on seek, so an empty timeline has no player at all.
        val size = canvas.scaledTo(previewShortSide)
        val composition = buildComposition(project, media - missing, size) ?: return releasePlayer()
        val layers = composition.videoLayers
        if (player == null || size != playerSize || layers != playerLayers) {
            releasePlayer()
            graph = SeekableVideoGraph.Factory()
            player = newPlayer(composition)
            playerLayers = layers
            playerSize = size
        }
        player?.run {
            pause()
            setComposition(composition, playerPosition())
            prepare()
            graph.clear(this)
        }
    }

    private fun newPlayer(composition: Composition) = buildPlayer(app, composition, graph)
        .also { created ->
            created.addListener(object : Player.Listener {
                override fun onIsPlayingChanged(playing: Boolean) {
                    isPlaying = playing
                }

                override fun onPlaybackStateChanged(state: Int) {
                    if (state == Player.STATE_READY && isScrubbing && playerLayers > 1 && created.currentPosition != playerPosition()) seek(playhead)
                }

                override fun onPlayerError(error: PlaybackException) {
                    // This can arrive in the middle of setComposition, where releasing isn't safe.
                    scope.launch(Dispatchers.Main) { if (player === created) recover(error) }
                }
            })
        }

    /** A CompositionPlayer never works again after an error, even with a new composition, so it is replaced. */
    private fun recover(error: PlaybackException) {
        Log.e("Editor", "Preview failed", error)
        releasePlayer()
        if (generateSequence<Throwable>(error) { it.cause }.any { it is ExoTimeoutException }) {
            // A slow device took too long to let go of the previous decoders. The project itself is fine.
            refreshPlayer()
        } else {
            message = app.getString(R.string.error_preview, error.errorCodeName)
            scope.launch { if (updateMissing()) refreshPlayer() }
        }
    }

    // Export

    fun export(shortSide: Int, quality: Quality) {
        if (project.tracks.all.any { track -> track.elements.any { it.mediaId in missing } }) {
            message = app.getString(R.string.error_export_missing)
            return
        }
        val size = canvas.scaledTo(shortSide)
        val composition = buildComposition(project, media, size) ?: return
        val bitrate = quality.bitrate(size, fps)
        val dir = app.exports
        dir.listFiles()?.forEach { it.delete() }
        val needed = bitrate / 8 * (duration / TICKS_PER_SECOND + 1) * 3 / 2
        if (dir.usableSpace < needed) {
            message = app.getString(R.string.error_no_space_export, needed / 1_000_000 + 1)
            return
        }
        stopPreview()
        val name = project.metadata.name.replace(Regex("""[\\/:*?"<>|]"""), "_") + ".mp4"
        ExportService.start(app, ExportRequest(composition, name, bitrate, File(dir, name)))
    }
}
