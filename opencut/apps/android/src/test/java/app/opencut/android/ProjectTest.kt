package app.opencut.android

import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test

class ProjectTest {
    private val asset = MediaAsset(name = "a.mp4", type = "video", size = 1, lastModified = 0, duration = 2.0, uri = "content://x")

    @Test fun roundTrips() {
        val project = newProject("Férias", CanvasSize(1080, 1920)).let {
            it.withTracks(
                it.tracks.appendMain(listOf(mediaElement(asset))).place(textElement("Olá\n\"mundo\"", 0, it.settings.canvasSize)),
            )
        }
        assertEquals(project, ProjectJson.decodeFromString<Project>(ProjectJson.encodeToString(project)))
        assertEquals(2 * TICKS_PER_SECOND, project.tracks.main.elements[0].duration)
    }

    /** A project as opencut-classic v31 writes it: param values keep their JSON types, absent fields stay absent. */
    @Test fun readsAndWritesTheClassicSchema() {
        val text = checkNotNull(javaClass.getResource("/classic-v31.json")).readText()
        val project = ProjectJson.decodeFromString<Project>(text)
        val clip = project.tracks.main.elements.single()
        assertEquals(1.5, clip.rate, 0.0)
        assertEquals(-6.0, clip.num("volume"), 0.0)
        assertEquals(ProjectJson.parseToJsonElement(text), ProjectJson.encodeToJsonElement(Project.serializer(), project))
    }

    @Test fun textTracksHaveNoMutedField() {
        val project = newProject("p", CanvasSize(1920, 1080)).let { it.withTracks(it.tracks.place(textElement("x", 0, it.settings.canvasSize))) }
        val scene = ProjectJson.encodeToJsonElement(Scene.serializer(), project.scenes[0]).jsonObject
        assertFalse("muted" in scene.toString().substringAfter("\"overlay\"").substringBefore("\"main\":"))
        assertEquals("Main scene", scene.getValue("name").jsonPrimitive.content)
    }

    /** Opening and re-saving a project with features this app doesn't know would drop them, so it must refuse. */
    @Test fun refusesUnknownFields() {
        val json = ProjectJson.encodeToString(newProject("p", CanvasSize(1920, 1080)))
        assertThrows(SerializationException::class.java) {
            ProjectJson.decodeFromString<Project>(json.replaceFirst("\"scenes\"", "\"plugins\":[],\"scenes\""))
        }
    }
}
