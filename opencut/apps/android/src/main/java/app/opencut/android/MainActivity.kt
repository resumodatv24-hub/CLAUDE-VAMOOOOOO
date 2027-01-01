package app.opencut.android

import android.app.Application
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val OPEN_PROJECT = "project"

class AppModel(application: Application, private val saved: SavedStateHandle) : AndroidViewModel(application) {
    private val app = application as App

    /** Null while loading. */
    var projects by mutableStateOf<List<ProjectSummary>?>(null)
        private set
    var unreadable by mutableStateOf(0)
        private set
    var editor by mutableStateOf<Editor?>(null)
        private set

    init {
        refresh()
        // Set when Android killed the process with a project open.
        saved.get<String>(OPEN_PROJECT)?.let(::open)
    }

    private fun refresh() = change {}

    private fun change(block: () -> Unit) {
        viewModelScope.launch {
            val (list, failed) = withContext(Dispatchers.IO) {
                runCatching(block).onFailure { Log.e("AppModel", "Project change failed", it) }
                app.store.list()
            }
            projects = list
            unreadable = failed
        }
    }

    fun create(name: String, canvas: CanvasSize) {
        val project = newProject(name, canvas)
        viewModelScope.launch {
            withContext(Dispatchers.IO) { app.store.save(project, emptyList()) }
            open(project.metadata.id)
        }
    }

    fun open(id: String) {
        viewModelScope.launch {
            val loaded = withContext(Dispatchers.IO) { runCatching { app.store.load(id) to app.store.loadMedia(id) } }
            loaded.onSuccess { (project, media) ->
                editor = Editor(app, project, media)
                saved[OPEN_PROJECT] = id
            }.onFailure {
                Log.e("AppModel", "Could not open $id", it)
                saved.remove<String>(OPEN_PROJECT)
                refresh()
            }
        }
    }

    fun closeEditor() {
        val closing = editor ?: return
        editor = null
        saved.remove<String>(OPEN_PROJECT)
        closing.close()
        viewModelScope.launch {
            closing.saver.join()
            refresh()
        }
    }

    fun rename(id: String, name: String) = change { app.store.rename(id, name) }
    fun duplicate(id: String, name: String) = change { app.store.duplicate(id, name) }
    fun delete(id: String) = change { app.store.delete(id) }

    override fun onCleared() {
        editor?.close()
    }
}

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            OpenCutTheme {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    val editor = model.editor
                    if (editor == null) HomeScreen(model) else EditorScreen(editor, onClose = model::closeEditor)
                }
            }
        }
    }
}
