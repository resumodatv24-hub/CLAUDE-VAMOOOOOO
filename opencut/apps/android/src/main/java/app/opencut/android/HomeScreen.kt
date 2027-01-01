package app.opencut.android

import android.text.format.DateUtils
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.Instant

/** Classic's canvas presets, portrait first because that is what a phone usually shoots. */
val CANVAS_PRESETS = listOf(
    "9:16" to CanvasSize(1080, 1920),
    "16:9" to CanvasSize(1920, 1080),
    "1:1" to CanvasSize(1080, 1080),
    "4:3" to CanvasSize(1440, 1080),
)

fun CanvasSize.label() = CANVAS_PRESETS.find { it.second == this }?.first ?: "$width×$height"

fun formatTime(ticks: Long): String {
    val tenths = ticks * 10 / TICKS_PER_SECOND
    return "%02d:%02d.%d".format(tenths / 600, tenths / 10 % 60, tenths % 10)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(model: AppModel) {
    var creating by rememberSaveable { mutableStateOf(false) }
    Scaffold(
        topBar = { TopAppBar(title = { Text(stringResource(R.string.app_name)) }) },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { creating = true },
                // The button hides its text from screen readers and expects the icon to speak.
                icon = { Icon(Icons.Default.Add, stringResource(R.string.new_project)) },
                text = { Text(stringResource(R.string.new_project)) },
                containerColor = MaterialTheme.colorScheme.primary,
            )
        },
    ) { insets ->
        val projects = model.projects ?: return@Scaffold
        if (projects.isEmpty() && model.unreadable == 0) {
            Column(
                Modifier.fillMaxSize().padding(insets).padding(32.dp),
                Arrangement.spacedBy(8.dp, Alignment.CenterVertically),
                Alignment.CenterHorizontally,
            ) {
                Icon(Icons.Default.Movie, null, Modifier.size(48.dp), MaterialTheme.colorScheme.onSurfaceVariant)
                Text(stringResource(R.string.no_projects), style = MaterialTheme.typography.titleMedium)
                Text(
                    stringResource(R.string.no_projects_hint),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }
        LazyVerticalGrid(
            columns = GridCells.Adaptive(156.dp),
            modifier = Modifier.padding(insets),
            contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 96.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (model.unreadable > 0) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Text(stringResource(R.string.unreadable_projects, model.unreadable), color = MaterialTheme.colorScheme.error)
                }
            }
            items(projects, key = { it.project.metadata.id }) { ProjectCard(it, model) }
        }
    }
    if (creating) {
        NewProjectDialog(onDismiss = { creating = false }) { name, canvas ->
            creating = false
            model.create(name, canvas)
        }
    }
}

@Composable
private fun ProjectCard(summary: ProjectSummary, model: AppModel) {
    val project = summary.project
    val id = project.metadata.id
    val name = project.metadata.name
    var menu by remember { mutableStateOf(false) }
    var renaming by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf(false) }

    Column(Modifier.clip(RoundedCornerShape(10.dp)).clickable { model.open(id) }) {
        Box(
            Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceContainerHighest),
            Alignment.Center,
        ) {
            val cover = summary.cover
            if (cover == null) Icon(Icons.Default.Movie, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            else Thumbnail(cover, ticksToUs(summary.coverTime), Modifier.fillMaxSize())
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f).padding(start = 4.dp)) {
                Text(name, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleSmall)
                val updated = DateUtils.getRelativeTimeSpanString(Instant.parse(project.metadata.updatedAt).toEpochMilli())
                Text(
                    "${project.settings.canvasSize.label()} · ${formatTime(project.metadata.duration)}\n$updated",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Default.MoreVert, stringResource(R.string.more)) }
                DropdownMenu(menu, onDismissRequest = { menu = false }) {
                    val copyName = stringResource(R.string.copy_of, name)
                    MenuItem(R.string.rename) { menu = false; renaming = true }
                    MenuItem(R.string.duplicate) { menu = false; model.duplicate(id, copyName) }
                    MenuItem(R.string.delete) { menu = false; deleting = true }
                }
            }
        }
    }

    if (renaming) {
        var text by rememberSaveable { mutableStateOf(name) }
        AlertDialog(
            onDismissRequest = { renaming = false },
            title = { Text(stringResource(R.string.rename)) },
            text = { NameField(text) { text = it } },
            confirmButton = {
                TextButton(enabled = text.isNotBlank(), onClick = { renaming = false; model.rename(id, text.trim()) }) {
                    Text(stringResource(R.string.save))
                }
            },
            dismissButton = { TextButton(onClick = { renaming = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
    if (deleting) {
        AlertDialog(
            onDismissRequest = { deleting = false },
            title = { Text(stringResource(R.string.delete_project_title, name)) },
            text = { Text(stringResource(R.string.delete_project_text)) },
            confirmButton = {
                TextButton(onClick = { deleting = false; model.delete(id) }) {
                    Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = { TextButton(onClick = { deleting = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}

@Composable
private fun MenuItem(label: Int, onClick: () -> Unit) = DropdownMenuItem({ Text(stringResource(label)) }, onClick)

@Composable
private fun NameField(value: String, onChange: (String) -> Unit) = OutlinedTextField(
    value, onChange,
    label = { Text(stringResource(R.string.project_name)) },
    singleLine = true,
    modifier = Modifier.fillMaxWidth(),
)

@Composable
private fun NewProjectDialog(onDismiss: () -> Unit, onCreate: (String, CanvasSize) -> Unit) {
    val fallback = stringResource(R.string.new_project)
    var name by rememberSaveable { mutableStateOf("") }
    var preset by rememberSaveable { mutableStateOf(0) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.new_project)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NameField(name) { name = it }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CANVAS_PRESETS.forEachIndexed { index, (label) ->
                        FilterChip(preset == index, { preset = index }, { Text(label) })
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { onCreate(name.trim().ifEmpty { fallback }, CANVAS_PRESETS[preset].second) }) {
                Text(stringResource(R.string.create))
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
fun Thumbnail(asset: MediaAsset, us: Long, modifier: Modifier = Modifier) {
    val thumbnails = (LocalContext.current.applicationContext as App).thumbnails
    val bitmap by produceState(thumbnails.cached(asset, us), asset.uri, us) { value = thumbnails.load(asset, us) }
    bitmap?.let { Image(it.asImageBitmap(), null, modifier, contentScale = ContentScale.Crop) }
}
