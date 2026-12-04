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
                .putBoolean("tutorialSeen", true).putInt("editorTour", -1).putString("theme", theme).commit();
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
        // tabs
        click(a, "Seleção"); idle(); shot("g02b-editor-aba-selecao");
        click(a, "Tempo"); idle(); shot("g02c-editor-aba-tempo");
        click(a, "Mais opções"); idle(); shot("g02d-editor-menu"); dismissDialogs();
        // test mode + results
        click(a, "Testar"); advance(1200); shot("g09-teste");
        ((com.chartmaker.mobile.screens.TestScreen) a.top()).onFinished(); advance(900); shot("g10-resultado");
        a.pop(); idle();
        a.pop(); idle();
        shot("g03-charts");
        // chart settings + tap tempo
        a.push(new com.chartmaker.mobile.screens.ChartSettingsScreen(a, ((ProjectScreen) a.top()).session(), ((ProjectScreen) a.top()).session().project.charts.get(0), false, null));
        idle(); advance(300); shot("g11-config-chart");
        click(a, "Descobrir BPM"); idle(); advance(300); shot("g12-descobrir-bpm"); dismissDialogs();
        a.pop(); idle();
        // export
        click(a, "Exportar"); idle(); advance(300); shot("g13-exportar");
        click(a, "Codename"); idle(); advance(300); shot("g14-exportar-opcoes");
        a.pop(); idle(); a.pop(); idle(); a.pop(); idle();
        // settings + calibration
        click(a, "Configurações"); idle(); advance(300); shot("g15-configuracoes");
        a.push(new com.chartmaker.mobile.screens.CalibrationScreen(a)); idle(); advance(400); shot("g16-calibrar");
    }

    @Test @Config(qualifiers = "w360dp-h800dp-xhdpi")
    public void emptyStates() throws Exception {
        RuntimeEnvironment.getApplication().getSharedPreferences("settings", 0).edit()
                .putBoolean("tutorialSeen", true).putInt("editorTour", -1).putString("theme", "dark").commit();
        a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle(); advance(600);
        shot("g17-projetos-vazio");
        Project p = new Project();
        p.name = "Mod novo";
        a.store.save(p);
        a.push(new ProjectScreen(a, a.store.load(p.id)));
        idle(); advance(600);
        shot("g18-charts-vazio");
    }

    @Test @Config(qualifiers = "w360dp-h800dp-xhdpi")
    public void lightScreens() throws Exception {
        open("light");
        shot("g19-projetos-claro");
        Project p = a.store.load(a.store.list().get(0).id);
        a.push(new ProjectScreen(a, p)); idle(); advance(400);
        shot("g20-charts-claro");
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
    public void tablet() throws Exception {
        open("dark");
        Project p2 = SampleProject.create(a.store);
        a.rebuildTop(); idle(); advance(600);
        shot("g08b-projetos-tablet");
        openEditor(); shot("g08-editor-tablet");
    }
}
