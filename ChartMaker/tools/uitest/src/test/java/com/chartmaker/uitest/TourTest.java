package com.chartmaker.uitest;

import static com.chartmaker.uitest.Ui.*;
import static org.junit.Assert.*;

import android.os.Build;
import android.view.View;

import com.chartmaker.core.model.Chart;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.screens.EditorScreen;
import com.chartmaker.mobile.screens.EditorView;
import com.chartmaker.mobile.screens.TestScreen;
import com.chartmaker.mobile.ui.Settings;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/**
 * First run → tutorial pages → "Abrir o projeto de exemplo" → the interactive tour in the editor, done with real
 * touches sent through the window (so they pass through the tour overlay's hole, as on a phone).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34}, manifest = Config.NONE, qualifiers = "w360dp-h800dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class TourTest {
    private MainActivity a;
    private String tag;

    private void shot(String name) { Shots.take(root(a), tag + name); }

    private String counter() {
        for (View v : all(root(a))) { String l = label(v); if (l.startsWith("TUTORIAL · ")) return l; }
        return "";
    }

    @Test public void sampleAndTour() throws Exception {
        tag = System.getProperty("shots.prefix", "app") + "-api" + Build.VERSION.SDK_INT + "-";
        org.robolectric.shadows.ShadowLog.stream = System.out;
        a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        // tutorial pages (animated illustrations)
        for (int i = 0; i < 8; i++) {
            if (i == 3) { advance(600); shot("t01-tutorial-hold"); }
            click(a, "Próximo");
            idle();
        }
        shot("t02-tutorial-fim");
        click(a, "Abrir o projeto de exemplo");
        waitBg(5000);
        idle();
        advance(100);
        assertTrue("editor do exemplo aberto", a.top() instanceof EditorScreen);
        EditorScreen ed = (EditorScreen) a.top();
        Chart c = ed.chartForTest();
        assertTrue("exemplo tem notas", c.notes.size() > 20);
        assertEquals("TUTORIAL · 1 DE 7", counter());
        shot("t03-tour-grade");

        // a touch outside the hole is blocked: "Testar" must not open
        advance(400); // screen transition finished
        // touches outside the highlight are blocked, on the balloon too: "Testar" must not open
        View tb = need(root(a), "Testar");
        tapThroughWindow(a, tb);
        assertTrue("toque fora do destaque bloqueado", a.top() == ed);

        click(a, "Próximo");
        advance(300);
        assertEquals("TUTORIAL · 2 DE 7", counter());
        shot("t04-tour-colocar");

        EditorView ev = findType(root(a), EditorView.class);
        int[] loc = new int[2];
        ev.getLocationInWindow(loc);
        float x = loc[0] + ev.getWidth() - ev.getWidth() * 0.06f;     // last column (player, right arrow)
        float y = loc[1] + ev.getHeight() * 0.62f;
        int before = c.notes.size();
        tapWindow(a, x, y);
        if (ed.chartForTest().notes.size() < before) tapWindow(a, x, y); // landed on an existing note: put it back
        assertEquals("nota colocada (o toque passou pelo destaque do tour)", before + 1, ed.chartForTest().notes.size());
        assertEquals("TUTORIAL · 3 DE 7", counter());
        shot("t05-tour-apagar");

        int n1 = ed.chartForTest().notes.size();
        tapWindow(a, x, y);
        assertEquals("nota apagada", n1 - 1, ed.chartForTest().notes.size());
        assertEquals("TUTORIAL · 4 DE 7", counter());

        int holds = holds(ed.chartForTest());
        dragWindow(a, x, y, x, y + ev.getHeight() * 0.18f, 12);
        assertEquals("hold criado", holds + 1, holds(ed.chartForTest()));
        assertEquals("TUTORIAL · 5 DE 7", counter());
        shot("t06-tour-tocar");

        tapThroughWindow(a, need(root(a), "Tocar"));
        advance(200);
        assertEquals("TUTORIAL · 6 DE 7", counter());
        shot("t07-tour-abas");
        tapThroughWindow(a, need(root(a), "Próximo"));
        advance(200);
        assertEquals("TUTORIAL · 7 DE 7", counter());
        shot("t08-tour-testar");

        tapThroughWindow(a, need(root(a), "Testar"));
        idle();
        advance(300);
        assertTrue("modo de teste aberto pelo tour", a.top() instanceof TestScreen);
        assertEquals("tour concluído", -1, Settings.editorTourStep());
        assertEquals("", counter());
    }

    private static int holds(Chart c) {
        int k = 0;
        for (com.chartmaker.core.model.Note n : c.notes) if (n.length > 0) k++;
        return k;
    }

    @Test public void skipFromTutorialAndRestartFromSettings() throws Exception {
        tag = System.getProperty("shots.prefix", "app") + "-api" + Build.VERSION.SDK_INT + "-";
        a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        click(a, "Pular");
        idle();
        // reopen from Configurações
        click(a, "Configurações");
        idle();
        click(a, "Tutorial interativo (projeto de exemplo)");
        waitBg(5000);
        advance(100);
        assertTrue(a.top() instanceof EditorScreen);
        assertEquals("TUTORIAL · 1 DE 7", counter());
        click(a, "Pular tutorial");
        idle();
        assertEquals(-1, Settings.editorTourStep());
        assertEquals("", counter());
        // the sample is reused, not duplicated
        a.onBackPressed(); idle(); a.onBackPressed(); idle();
        click(a, "Configurações");
        idle();
        click(a, "Tutorial interativo (projeto de exemplo)");
        waitBg(5000);
        assertEquals(1, a.store.list().size());
    }
}
