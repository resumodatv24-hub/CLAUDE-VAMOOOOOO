package com.chartmaker.uitest;

import static com.chartmaker.uitest.Ui.*;

import android.os.Build;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Project;
import com.chartmaker.core.sample.SampleProject;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.screens.EditorScreen;
import com.chartmaker.mobile.screens.EditorView;
import com.chartmaker.mobile.screens.ProjectScreen;
import com.chartmaker.mobile.screens.ProjectsScreen;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.util.ArrayList;
import java.util.List;

/** Screenshots of the main screens with the sample project, in several sizes and themes. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, manifest = Config.NONE)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class GalleryTest {

    private MainActivity a;
    private EditorScreen editor;

    private String tag() { return System.getProperty("shots.prefix", "app") + "-"; }

    private void open(String theme) throws Exception {
        RuntimeEnvironment.getApplication().getSharedPreferences("settings", 0).edit()
                .putBoolean("tutorialSeen", true).putString("theme", theme).commit();
        org.robolectric.shadows.ShadowLog.stream = System.out;
        a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        Project p = SampleProject.create(a.store);
        a.rebuildTop();
        idle();
    }

    private void openEditor() throws Exception {
        Project p = a.store.load(a.store.list().get(0).id);
        ProjectScreen ps = new ProjectScreen(a, p);
        a.push(ps);
        editor = new EditorScreen(a, ps.session(), ps.session().project.charts.get(0));
        a.push(editor);
        idle();
        advance(50);
        // move to section 3 and select a few notes so the selection style shows up
        EditorView ev = findType(root(a), EditorView.class);
        Chart c = editor.chartForTest();
        ev.setTime(c.sectionStarts()[2] - c.msPerBeat() / 2);
        List<Note> sel = new ArrayList<Note>();
        for (Note n : c.notes) if (n.time >= c.sectionStarts()[3] && n.time < c.sectionStarts()[3] + c.msPerBeat() * 2) sel.add(n);
        ev.setSelection(sel);
        idle();
    }

    private void shot(String name) { Shots.take(top(a), tag() + name); }

    @Test @Config(qualifiers = "w360dp-h800dp-xhdpi")
    public void portraitDark() throws Exception {
        open("dark");
        shot("g01-projetos");
        openEditor();
        shot("g02-editor");
        a.pop(); idle();
        shot("g03-charts");
    }

    @Test @Config(qualifiers = "w360dp-h800dp-xhdpi")
    public void portraitLight() throws Exception { open("light"); openEditor(); shot("g04-editor-claro"); }

    @Test @Config(qualifiers = "w360dp-h800dp-xhdpi")
    public void portraitAmoled() throws Exception { open("amoled"); openEditor(); shot("g05-editor-amoled"); }

    @Test @Config(qualifiers = "w800dp-h360dp-land-xhdpi")
    public void landscape() throws Exception { open("dark"); openEditor(); shot("g06-editor-paisagem"); }

    @Test @Config(qualifiers = "w320dp-h568dp-hdpi")
    public void smallPhone() throws Exception { open("dark"); openEditor(); shot("g07-editor-pequeno"); }

    @Test @Config(qualifiers = "w800dp-h1280dp-mdpi")
    public void tablet() throws Exception { open("dark"); openEditor(); shot("g08-editor-tablet"); }
}
