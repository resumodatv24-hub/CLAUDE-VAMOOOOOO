package app.opencut.android

import android.Manifest
import android.content.ClipData
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.FormatAlignLeft
import androidx.compose.material.icons.automirrored.filled.FormatAlignRight
import androidx.compose.material.icons.filled.FormatAlignCenter
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.core.graphics.toColorInt
import androidx.core.net.toUri
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.roundToInt

private const val MIN_SPEED = 0.25f
private const val MAX_SPEED = 4f
private const val MAX_SCALE = 4f
private const val TYPING_PAUSE_MS = 500L

@Composable
fun PanelContent(editor: Editor, panel: Panel, onClose: () -> Unit) {
    val title = when (panel) {
        Panel.Volume -> R.string.volume
        Panel.Speed -> R.string.speed
        Panel.Adjust -> R.string.adjust
        Panel.Text -> R.string.text
        Panel.Format -> R.string.format
    }
    Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text(stringResource(title), style = MaterialTheme.typography.titleSmall)
        TextButton(onClose) { Text(stringResource(R.string.done)) }
    }
    Column(
        Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        Arrangement.spacedBy(8.dp),
    ) {
        if (panel == Panel.Format) return@Column FormatPanel(editor)
        val element = editor.selected ?: return@Column
        fun set(vararg values: Pair<String, Any>) = editor.edit { tracks -> tracks.update(element.id) { it.with(*values) } }
        when (panel) {
            Panel.Volume -> VolumePanel(element, ::set)
            Panel.Speed -> SpeedPanel(editor, element)
            Panel.Adjust -> AdjustPanel(element, ::set)
            Panel.Text -> TextPanel(element, ::set)
            Panel.Format -> Unit
        }
    }
}

/** Shows the value while dragging and applies it on release, so one drag is one undo step and one re-render. */
@Composable
private fun ValueSlider(label: Int, value: Float, range: ClosedFloatingPointRange<Float>, format: (Float) -> String, onSet: (Float) -> Unit) {
    var shown by remember(value) { mutableFloatStateOf(value.coerceIn(range)) }
    val name = stringResource(label)
    Column {
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
            Text(name, style = MaterialTheme.typography.bodyMedium)
            Text(format(shown), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Slider(shown, { shown = it }, Modifier.semantics { contentDescription = name }, valueRange = range, onValueChangeFinished = { onSet(shown) })
    }
}

@Composable
private fun SwitchRow(label: Int, checked: Boolean, onChange: (Boolean) -> Unit) =
    Row(
        Modifier.fillMaxWidth().clickable { onChange(!checked) },
        Arrangement.SpaceBetween,
        Alignment.CenterVertically,
    ) {
        Text(stringResource(label), style = MaterialTheme.typography.bodyMedium)
        Switch(checked, onChange)
    }

@Composable
private fun VolumePanel(element: Element, set: (Array<out Pair<String, Any>>) -> Unit) {
    ValueSlider(
        R.string.volume, element.num("volume").toFloat(), VOLUME_DB_MIN.toFloat()..VOLUME_DB_MAX.toFloat(),
        { "%+.1f dB".format(it) },
    ) { set(arrayOf("volume" to (it * 10).roundToInt() / 10.0)) }
    SwitchRow(R.string.mute, element.bool("muted")) { set(arrayOf("muted" to it)) }
}

@Composable
private fun SpeedPanel(editor: Editor, element: Element) {
    // Logarithmic, so 1x sits in the middle.
    ValueSlider(
        R.string.speed, ln(element.rate.toFloat()) / ln(2f), ln(MIN_SPEED) / ln(2f)..ln(MAX_SPEED) / ln(2f),
        { "%.2f×".format(2f.pow(it)) },
    ) { value -> editor.edit { it.setRate(element.id, (2f.pow(value) * 100).roundToInt() / 100.0) } }
    Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
        listOf(0.5, 1.0, 1.5, 2.0, 4.0).forEach { rate ->
            FilterChip(element.rate == rate, { editor.edit { it.setRate(element.id, rate) } }, { Text("$rate×") })
        }
    }
    element.retime?.let { retime ->
        SwitchRow(R.string.keep_pitch, retime.maintainPitch == true) { keep ->
            editor.edit { tracks -> tracks.update(element.id) { it.copy(retime = retime.copy(maintainPitch = keep)) } }
        }
    }
}

@Composable
private fun AdjustPanel(element: Element, set: (Array<out Pair<String, Any>>) -> Unit) {
    ValueSlider(R.string.scale, element.num("transform.scaleX").toFloat(), 0.1f..MAX_SCALE, { "%.0f%%".format(it * 100) }) {
        // Keeps the proportion of a project whose width and height were scaled apart.
        val ratio = element.num("transform.scaleY") / element.num("transform.scaleX")
        set(arrayOf("transform.scaleX" to it.toDouble(), "transform.scaleY" to it * ratio))
    }
    ValueSlider(R.string.rotation, element.num("transform.rotate").toFloat(), -180f..180f, { "%.0f°".format(it) }) {
        set(arrayOf("transform.rotate" to it.roundToInt()))
    }
    ValueSlider(R.string.opacity, element.num("opacity").toFloat(), 0f..1f, { "%.0f%%".format(it * 100) }) {
        set(arrayOf("opacity" to (it * 100).roundToInt() / 100.0))
    }
    OutlinedButton({
        set(
            arrayOf(
                "transform.positionX" to 0, "transform.positionY" to 0, "transform.scaleX" to 1, "transform.scaleY" to 1,
                "transform.rotate" to 0, "opacity" to 1,
            ),
        )
    }) { Text(stringResource(R.string.reset)) }
}

@Composable
private fun TextPanel(element: Element, set: (Array<out Pair<String, Any>>) -> Unit) {
    val content = element.str("content")
    var text by rememberSaveable(element.id, content) { mutableStateOf(content) }
    // Applied when typing pauses: every edit is an undo step and rebuilds the preview.
    val apply by rememberUpdatedState { set(arrayOf("content" to text)) }
    LaunchedEffect(text) {
        delay(TYPING_PAUSE_MS)
        apply()
    }
    DisposableEffect(element.id) { onDispose { apply() } }
    OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth(), maxLines = 3)
    ValueSlider(R.string.text_size, element.num("fontSize").toFloat(), 2f..40f, { "%.0f".format(it) }) {
        set(arrayOf("fontSize" to it.roundToInt()))
    }
    Swatches(element.str("color")) { set(arrayOf("color" to it)) }
    Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
        val bold = element.str("fontWeight") == "bold"
        val italic = element.str("fontStyle") == "italic"
        FilterChip(bold, { set(arrayOf("fontWeight" to if (bold) "normal" else "bold")) }, { Text(stringResource(R.string.bold)) })
        FilterChip(italic, { set(arrayOf("fontStyle" to if (italic) "normal" else "italic")) }, { Text(stringResource(R.string.italic)) })
        listOf(
            Triple("left", Icons.AutoMirrored.Default.FormatAlignLeft, R.string.align_left),
            Triple("center", Icons.Default.FormatAlignCenter, R.string.align_center),
            Triple("right", Icons.AutoMirrored.Default.FormatAlignRight, R.string.align_right),
        ).forEach { (align, icon, label) ->
            FilterChip(element.str("textAlign") == align, { set(arrayOf("textAlign" to align)) }, { Icon(icon, stringResource(label)) })
        }
    }
    val background = element.bool("background.enabled")
    SwitchRow(R.string.text_background, background) { set(arrayOf("background.enabled" to it)) }
    if (background) Swatches(element.str("background.color")) { set(arrayOf("background.color" to it)) }
}

private val SWATCHES = listOf("#ffffff", "#000000", "#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899")

@Composable
private fun Swatches(value: String, onPick: (String) -> Unit) =
    Row(Modifier.horizontalScroll(rememberScrollState())) {
        SWATCHES.forEach { hex ->
            val picked = hex.equals(value, ignoreCase = true)
            val name = stringResource(R.string.color, hex)
            Box(
                Modifier.size(48.dp).clip(CircleShape).clickable { onPick(hex) }
                    .semantics { contentDescription = name; selected = picked }
                    .padding(8.dp)
                    .border(if (picked) 3.dp else 1.dp, if (picked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, CircleShape)
                    .padding(if (picked) 5.dp else 1.dp)
                    .background(Color(hex.toColorInt()), CircleShape),
            )
        }
    }

@Composable
private fun FormatPanel(editor: Editor) =
    Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
        CANVAS_PRESETS.forEach { (label, size) ->
            FilterChip(editor.canvas == size, { editor.setCanvas(size) }, { Text(label) })
        }
    }

// Export

@Composable
fun ExportDialog(editor: Editor, state: ExportState, onDismiss: () -> Unit) {
    val context = LocalContext.current
    fun close() {
        ExportService.dismiss()
        onDismiss()
    }
    when (state) {
        ExportState.Idle -> ExportOptions(editor, onDismiss)
        is ExportState.Running -> AlertDialog(
            onDismissRequest = {},
            title = { Text(stringResource(R.string.exporting)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    LinearProgressIndicator({ state.percent / 100f }, Modifier.fillMaxWidth())
                    Text("${state.percent}%")
                    Text(stringResource(R.string.export_hint), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            confirmButton = {
                TextButton({
                    ExportService.cancel(context)
                    onDismiss()
                }) { Text(stringResource(R.string.cancel)) }
            },
        )
        is ExportState.Failed -> AlertDialog(
            onDismissRequest = ::close,
            text = { Text(stringResource(R.string.export_failed, state.code)) },
            confirmButton = { TextButton(::close) { Text(stringResource(R.string.done)) } },
        )
        is ExportState.Done -> ExportDone(state, ::close)
    }
}

@Composable
private fun ExportOptions(editor: Editor, onDismiss: () -> Unit) {
    var shortSide by rememberSaveable { mutableIntStateOf(1080) }
    var quality by rememberSaveable { mutableStateOf(Quality.Medium) }
    // Only shows the progress notification; the export runs the same whatever the answer.
    val askNotifications = rememberLauncherForActivityResult(RequestPermission()) {
        editor.export(shortSide, quality)
        onDismiss()
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.export)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.resolution))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(480, 720, 1080).forEach { FilterChip(shortSide == it, { shortSide = it }, { Text("${it}p") }) }
                }
                Text(stringResource(R.string.quality))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(Quality.Low to R.string.quality_low, Quality.Medium to R.string.quality_medium, Quality.High to R.string.quality_high)
                        .forEach { (value, label) -> FilterChip(quality == value, { quality = value }, { Text(stringResource(label)) }) }
                }
                val bitrate = quality.bitrate(editor.canvas.scaledTo(shortSide), editor.fps)
                val megabytes = (bitrate / 8.0 * editor.duration / TICKS_PER_SECOND / 1e6).roundToInt() + 1
                Text(stringResource(R.string.export_format, megabytes), color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        },
        confirmButton = {
            Button({
                if (Build.VERSION.SDK_INT >= 33) {
                    askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    editor.export(shortSide, quality)
                    onDismiss()
                }
            }) { Text(stringResource(R.string.export)) }
        },
        dismissButton = { TextButton(onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
private fun ExportDone(done: ExportState.Done, onClose: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var status by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }

    val savedToGallery = stringResource(R.string.saved_to_gallery)
    val savedFile = stringResource(R.string.saved_file)
    val saveError = stringResource(R.string.error_save)

    fun save(success: String, block: () -> Unit) = scope.saving({ busy = it }) {
        status = try {
            withContext(Dispatchers.IO) { block() }
            success
        } catch (e: IOException) {
            saveError.format(e.message.orEmpty())
        }
    }

    val saveAs = rememberLauncherForActivityResult(CreateDocument("video/mp4")) { uri ->
        if (uri != null) save(savedFile) { copyToDocument(context, done.file, uri) }
    }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(R.string.export_done)) },
        text = {
            Column(Modifier.fillMaxWidth()) {
                if (Build.VERSION.SDK_INT >= 29) {
                    Button({ save(savedToGallery) { copyToGallery(context, done.file, done.name) } }, Modifier.fillMaxWidth(), !busy) {
                        Text(stringResource(R.string.save_to_gallery))
                    }
                }
                OutlinedButton({ saveAs.launch(done.name) }, Modifier.fillMaxWidth(), !busy) { Text(stringResource(R.string.save_as)) }
                OutlinedButton({ share(context, done.file) }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.share)) }
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                status?.let { Text(it, Modifier.padding(top = 8.dp)) }
            }
        },
        confirmButton = { TextButton(onClose, enabled = !busy) { Text(stringResource(R.string.done)) } },
    )
}

private fun CoroutineScope.saving(onBusy: (Boolean) -> Unit, block: suspend () -> Unit) = launch {
    onBusy(true)
    try {
        block()
    } finally {
        onBusy(false)
    }
}

private fun copyTo(context: Context, file: File, uri: Uri) {
    val out = context.contentResolver.openOutputStream(uri) ?: throw IOException("No stream for $uri")
    out.use { target -> file.inputStream().use { it.copyTo(target) } }
}

private fun copyToDocument(context: Context, file: File, uri: Uri) = try {
    copyTo(context, file, uri)
} catch (e: IOException) {
    // The picker already created the document; don't leave a broken video behind.
    runCatching { DocumentsContract.deleteDocument(context.contentResolver, uri) }
    throw e
}

@androidx.annotation.RequiresApi(29)
private fun copyToGallery(context: Context, file: File, name: String) {
    val resolver = context.contentResolver
    val values = ContentValues().apply {
        put(MediaStore.Video.Media.DISPLAY_NAME, name)
        put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
        put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/OpenCut")
        put(MediaStore.Video.Media.IS_PENDING, 1)
    }
    val uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values) ?: throw IOException("MediaStore refused the file")
    try {
        copyTo(context, file, uri)
        resolver.update(uri, ContentValues().apply { put(MediaStore.Video.Media.IS_PENDING, 0) }, null, null)
    } catch (e: IOException) {
        resolver.delete(uri, null, null)
        throw e
    }
}

private fun share(context: Context, file: File) {
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    val send = Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    send.clipData = ClipData.newRawUri(null, uri)
    context.startActivity(Intent.createChooser(send, null))
}
