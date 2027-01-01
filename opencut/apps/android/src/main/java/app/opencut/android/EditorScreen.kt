package app.opencut.android

import android.view.SurfaceView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.OpenDocument
import androidx.activity.result.contract.ActivityResultContracts.OpenMultipleDocuments
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateRotation
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Redo
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ContentCut
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.FindInPage
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Title
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle

enum class Panel { Volume, Speed, Adjust, Text, Format }

@Composable
fun EditorScreen(editor: Editor, onClose: () -> Unit) {
    val export by ExportService.state.collectAsStateWithLifecycle()
    val exporting = export is ExportState.Running
    var panel by rememberSaveable { mutableStateOf<Panel?>(null) }
    var showExport by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }

    // Decoders are scarce on cheap devices: the preview gives its own up in the background and while exporting.
    LifecycleStartEffect(editor, exporting) {
        if (!exporting) editor.startPreview()
        onStopOrDispose {
            editor.stopPreview()
            editor.save()
        }
    }
    LaunchedEffect(editor.isPlaying) {
        while (editor.isPlaying) withFrameNanos { editor.followPlayer() }
    }
    LaunchedEffect(editor.message) {
        editor.message?.let {
            snackbar.showSnackbar(it)
            editor.message = null
        }
    }
    // A panel edits the selected clip, so it goes away with it.
    LaunchedEffect(editor.selected == null) { if (editor.selected == null && panel != Panel.Format) panel = null }

    BackHandler {
        when {
            panel != null -> panel = null
            editor.selectedId != null -> editor.selectedId = null
            else -> onClose()
        }
    }

    Box(Modifier.fillMaxSize().safeDrawingPadding().imePadding()) {
        BoxWithConstraints {
            val wide = maxWidth > maxHeight
            val toolsHeight = maxHeight * 0.42f
            Column {
                TopBar(editor, onClose) { showExport = true }
                if (editor.isImporting) LinearProgressIndicator(Modifier.fillMaxWidth())
                if (wide) {
                    Row(Modifier.weight(1f)) {
                        Column(Modifier.weight(0.45f).fillMaxHeight()) {
                            Preview(editor, Modifier.weight(1f).fillMaxWidth())
                            Transport(editor)
                        }
                        Tools(editor, panel, { panel = it }, Modifier.weight(0.55f).fillMaxHeight())
                    }
                } else {
                    Preview(editor, Modifier.weight(1f).fillMaxWidth())
                    Transport(editor)
                    Tools(editor, panel, { panel = it }, Modifier.fillMaxWidth().height(toolsHeight))
                }
            }
        }
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter))
    }
    if (showExport || export !is ExportState.Idle) ExportDialog(editor, export) { showExport = false }
}

@Composable
private fun TopBar(editor: Editor, onClose: () -> Unit, onExport: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        IconAction(Icons.AutoMirrored.Default.ArrowBack, R.string.back, onClick = onClose)
        Column(Modifier.weight(1f)) {
            Text(editor.project.metadata.name, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleSmall)
            val failed = editor.saveState == SaveState.Failed
            Text(
                stringResource(
                    when {
                        editor.isImporting -> R.string.importing
                        failed -> R.string.save_failed
                        editor.saveState == SaveState.Saving -> R.string.saving
                        else -> R.string.saved
                    },
                ),
                style = MaterialTheme.typography.labelSmall,
                maxLines = 1,
                color = if (failed) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        IconAction(Icons.AutoMirrored.Default.Undo, R.string.undo, editor.canUndo, editor::undo)
        IconAction(Icons.AutoMirrored.Default.Redo, R.string.redo, editor.canRedo, editor::redo)
        Button(onExport, enabled = editor.duration > 0 && !editor.isImporting) { Text(stringResource(R.string.export)) }
    }
}

@Composable
private fun Transport(editor: Editor) {
    val ready = editor.duration > 0
    Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text(formatTime(editor.playhead), Modifier.widthIn(min = 64.dp), style = MaterialTheme.typography.labelLarge)
        Row {
            IconAction(Icons.Default.SkipPrevious, R.string.previous_frame, ready) { editor.stepFrame(-1) }
            IconAction(
                if (editor.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                if (editor.isPlaying) R.string.pause else R.string.play,
                ready, editor::togglePlay,
            )
            IconAction(Icons.Default.SkipNext, R.string.next_frame, ready) { editor.stepFrame(1) }
        }
        Text(
            formatTime(editor.duration),
            Modifier.widthIn(min = 64.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.labelLarge,
        )
    }
}

@Composable
fun IconAction(icon: ImageVector, label: Int, enabled: Boolean = true, onClick: () -> Unit) =
    IconButton(onClick, enabled = enabled) { Icon(icon, stringResource(label)) }

@Composable
private fun Preview(editor: Editor, modifier: Modifier) {
    val canvas = editor.canvas
    BoxWithConstraints(modifier.background(MaterialTheme.colorScheme.surfaceContainerHighest).clipToBounds(), Alignment.Center) {
        val ratio = canvas.width.toFloat() / canvas.height
        val fitsHeight = maxWidth / maxHeight > ratio
        Box(Modifier.aspectRatio(ratio, matchHeightConstraintsFirst = fitsHeight).background(Color.Black).clipToBounds()) {
            if (editor.duration == 0L) return@Box
            val player = editor.player
            // A released player can hold on to its surface for a while, so the next one never gets the same.
            key(player) {
                AndroidView(::SurfaceView, Modifier.fillMaxSize()) { view ->
                    // A paused player doesn't redraw when its surface is resized; at a fixed size the system scales it.
                    canvas.scaledTo(editor.previewShortSide).let { view.holder.setFixedSize(it.width, it.height) }
                    player?.setVideoSurfaceView(view)
                }
            }
            SelectionFrame(editor)
        }
    }
}

/** The outline of the selected clip. Drag moves it, two fingers scale and rotate; the video follows on release. */
@Composable
private fun SelectionFrame(editor: Editor) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val element = editor.selected?.takeIf { it.isVisual && editor.playhead in it.startTime..it.end }
    val current by rememberUpdatedState(element)
    val perPixel = editor.canvas.width / constraints.maxWidth.toFloat()
    var pan by remember { mutableStateOf(Offset.Zero) }
    var zoom by remember { mutableFloatStateOf(1f) }
    var turn by remember { mutableFloatStateOf(0f) }

    Box(
        Modifier.fillMaxSize()
            .pointerInput(Unit) { detectTapGestures { editor.selectedId = editor.elementAtPlayhead() } }
            .pointerInput(element?.id, perPixel) {
                if (element == null) return@pointerInput
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    var moved = false
                    do {
                        val event = awaitPointerEvent()
                        pan += event.calculatePan()
                        zoom *= event.calculateZoom()
                        turn += event.calculateRotation()
                        if (moved || pan.getDistance() > viewConfiguration.touchSlop || event.changes.size > 1) {
                            moved = true
                            event.changes.forEach { if (it.positionChanged()) it.consume() }
                        }
                    } while (event.changes.any { it.pressed })
                    val target = current
                    if (moved && target != null) {
                        editor.edit { tracks ->
                            tracks.update(target.id) {
                                it.with(
                                    "transform.positionX" to it.num("transform.positionX") + pan.x * perPixel,
                                    "transform.positionY" to it.num("transform.positionY") + pan.y * perPixel,
                                    "transform.scaleX" to (it.num("transform.scaleX") * zoom).coerceIn(0.05, 20.0),
                                    "transform.scaleY" to (it.num("transform.scaleY") * zoom).coerceIn(0.05, 20.0),
                                    "transform.rotate" to (it.num("transform.rotate") + turn) % 360,
                                )
                            }
                        }
                    }
                    pan = Offset.Zero
                    zoom = 1f
                    turn = 0f
                }
            },
    )
    if (element != null) {
        val base = remember(element.params, element.mediaId, editor.canvas) { editor.naturalSize(element) }
        val density = LocalDensity.current
        Box(
            Modifier.align(Alignment.Center)
                .graphicsLayer {
                    translationX = element.num("transform.positionX").toFloat() / perPixel + pan.x
                    translationY = element.num("transform.positionY").toFloat() / perPixel + pan.y
                    rotationZ = element.num("transform.rotate").toFloat() + turn
                }
                .size(
                    with(density) { (base.first / perPixel * element.num("transform.scaleX").toFloat() * zoom).toDp() },
                    with(density) { (base.second / perPixel * element.num("transform.scaleY").toFloat() * zoom).toDp() },
                )
                .border(1.5.dp, Color.White),
        )
    }
}

/** Size in canvas pixels before the element's own scale: contained in the canvas for media, measured for text. */
private fun Editor.naturalSize(element: Element): Pair<Float, Float> {
    if (element.type == "text") {
        val shrink = 0.25
        return drawText(element, canvas.height, shrink).let { (it.width / shrink).toFloat() to (it.height / shrink).toFloat() }
    }
    val asset = media[element.mediaId]
    val width = asset?.width ?: canvas.width
    val height = asset?.height ?: canvas.height
    val fit = minOf(canvas.width.toFloat() / width, canvas.height.toFloat() / height)
    return width * fit to height * fit
}

/** The topmost visual clip under the playhead, or the next one down if that is already selected. */
private fun Editor.elementAtPlayhead(): String? {
    val stack = (project.tracks.overlay + project.tracks.main).filter { it.hidden != true }
        .flatMap { it.elements }.filter { playhead >= it.startTime && playhead < it.end }.map { it.id }
    return stack.getOrNull(stack.indexOf(selectedId) + 1)
}

@Composable
private fun Tools(editor: Editor, panel: Panel?, onPanel: (Panel?) -> Unit, modifier: Modifier) {
    Column(modifier) {
        if (panel != null) {
            PanelContent(editor, panel, onClose = { onPanel(null) })
            return@Column
        }
        val pick = rememberMediaPicker(editor)
        TimelineView(editor, onAdd = { pick(Target.Main) }, Modifier.fillMaxWidth().weight(1f))
        Toolbar(editor, pick, onPanel)
    }
}

@Composable
private fun rememberMediaPicker(editor: Editor): (Target) -> Unit {
    var target by rememberSaveable { mutableStateOf(Target.Main) }
    val visual = rememberLauncherForActivityResult(PickMultipleVisualMedia()) { if (it.isNotEmpty()) editor.import(it, target) }
    val audio = rememberLauncherForActivityResult(OpenMultipleDocuments()) { if (it.isNotEmpty()) editor.import(it, Target.Audio) }
    return { wanted ->
        target = wanted
        if (wanted == Target.Audio) audio.launch(arrayOf("audio/*"))
        else visual.launch(PickVisualMediaRequest(PickVisualMedia.ImageAndVideo))
    }
}

@Composable
private fun Toolbar(editor: Editor, pick: (Target) -> Unit, onPanel: (Panel) -> Unit) {
    val element = editor.selected
    Row(
        Modifier.fillMaxWidth().height(64.dp).horizontalScroll(rememberScrollState()).padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (element == null) {
            val defaultText = stringResource(R.string.default_text)
            Tool(Icons.Default.VideoLibrary, R.string.add_media, !editor.isImporting) { pick(Target.Main) }
            Tool(Icons.Default.Layers, R.string.overlay, !editor.isImporting) { pick(Target.Overlay) }
            Tool(Icons.Default.MusicNote, R.string.audio, !editor.isImporting) { pick(Target.Audio) }
            Tool(Icons.Default.Title, R.string.text) {
                val text = textElement(defaultText, editor.playhead.roundToFrame(editor.fps), editor.canvas)
                editor.edit { it.place(text) }
                editor.selectedId = text.id
                onPanel(Panel.Text)
            }
            Tool(Icons.Default.AspectRatio, R.string.format) { onPanel(Panel.Format) }
            return@Row
        }

        val id = element.id
        val inside = editor.playhead > element.startTime && editor.playhead < element.end
        Tool(Icons.Default.Close, R.string.deselect, showLabel = false) { editor.selectedId = null }
        if (element.mediaId in editor.missing) RelinkTool(editor, element)
        if (element.type == "text") Tool(Icons.Default.Edit, R.string.edit_text) { onPanel(Panel.Text) }
        Tool(Icons.Default.ContentCut, R.string.split, inside) {
            val right = newId()
            editor.edit { it.split(id, editor.playhead.roundToFrame(editor.fps), right) }
            if (editor.project.tracks.find(right) != null) editor.selectedId = right
        }
        Tool(Icons.Default.Delete, R.string.delete) { editor.edit { it.delete(id) } }
        Tool(Icons.Default.ContentCopy, R.string.duplicate) {
            val copy = newId()
            editor.edit { it.duplicate(id, copy) }
            editor.selectedId = copy
        }
        if (element.isVisual) Tool(Icons.Default.Tune, R.string.adjust) { onPanel(Panel.Adjust) }
        if (element.hasAudio) {
            Tool(Icons.AutoMirrored.Default.VolumeUp, R.string.volume, editor.media[element.mediaId]?.hasAudio == true) { onPanel(Panel.Volume) }
            Tool(Icons.Default.Speed, R.string.speed) { onPanel(Panel.Speed) }
        }
        if (element.type == "video" || element.type == "image") {
            val onMain = editor.project.tracks.trackOf(id)?.id == editor.project.tracks.main.id
            Tool(Icons.Default.Layers, if (onMain) R.string.to_overlay else R.string.to_main) { editor.edit { it.switchLayer(id) } }
        }
    }
}

@Composable
private fun RelinkTool(editor: Editor, element: Element) {
    val id = element.mediaId ?: return
    val visual = rememberLauncherForActivityResult(PickVisualMedia()) { uri -> uri?.let { editor.relink(id, it) } }
    val audio = rememberLauncherForActivityResult(OpenDocument()) { uri -> uri?.let { editor.relink(id, it) } }
    Tool(Icons.Default.FindInPage, R.string.relink) {
        when (element.type) {
            "audio" -> audio.launch(arrayOf("audio/*"))
            "image" -> visual.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
            else -> visual.launch(PickVisualMediaRequest(PickVisualMedia.VideoOnly))
        }
    }
}

@Composable
private fun Tool(icon: ImageVector, label: Int, enabled: Boolean = true, showLabel: Boolean = true, onClick: () -> Unit) {
    TextButton(onClick, Modifier.fillMaxHeight(), enabled, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp)) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(icon, if (showLabel) null else stringResource(label), Modifier.size(24.dp))
            if (showLabel) Text(stringResource(label), style = MaterialTheme.typography.labelSmall, maxLines = 1)
        }
    }
}
