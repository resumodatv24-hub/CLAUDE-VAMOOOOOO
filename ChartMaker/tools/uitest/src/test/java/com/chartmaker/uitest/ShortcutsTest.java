package com.chartmaker.uitest;

import static com.chartmaker.uitest.Ui.*;
import static org.junit.Assert.*;

import android.os.Build;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;
import com.chartmaker.core.model.Project;
import com.chartmaker.core.sample.SampleProject;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.screens.EditorScreen;
import com.chartmaker.mobile.screens.EditorView;
import com.chartmaker.mobile.screens.ProjectScreen;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.util.Iterator;

/**
 * Mobile editing shortcuts through the real buttons: select the section, copy, paste at the play line, undo,
 * "Seção → próx." and the automatic fix offered by "Verificar problemas".
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34}, manifest = Config.NONE, qualifiers = "w360dp-h800dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class ShortcutsTest {

    private static int inRange(Chart c, double t0, double t1) {
        int k = 0;
        for (Note n : c.notes) if (n.time >= t0 - 0.5 && n.time < t1 - 0.5) k++;
        return k;
    }

    @Test public void shortcutsAndAutoFix() throws Exception {
        String tag = System.getProperty("shots.prefix", "app") + "-api" + Build.VERSION.SDK_INT + "-";
        RuntimeEnvironment.getApplication().getSharedPreferences("settings", 0).edit()
                .putBoolean("tutorialSeen", true).putInt("editorTour", -1).commit();
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        Project p = SampleProject.create(a.store);
        Chart c0 = p.charts.get(0);
        double[] st0 = c0.sectionStarts();
        // a section with notes (S) followed by one (T) that we empty; plus a duplicated note to fix later
        int S = -1;
        for (int i = 1; i + 3 < st0.length && S < 0; i++) {
            int k = 0;
            for (Note n : c0.notes) if (n.time >= st0[i] - 0.5 && n.time < st0[i + 1] - 0.5) k++;
            if (k >= 4) S = i;
        }
        assertTrue("seção com notas no exemplo", S > 0);
        final int T = S + 1;
        for (Iterator<Note> it = c0.notes.iterator(); it.hasNext(); ) { Note n = it.next(); if (n.time >= st0[T] - 0.5 && n.time < st0[T + 2] - 0.5) it.remove(); } // T and T+1 empty
        c0.sortNotes();
        Note dupOf = c0.notes.get(c0.notes.size() - 1); // far from the sections used below
        c0.notes.add(new Note(dupOf.time, dupOf.data));
        c0.sortNotes();
        a.store.save(p);

        ProjectScreen ps = new ProjectScreen(a, a.store.load(p.id));
        a.push(ps);
        EditorScreen ed = new EditorScreen(a, ps.session(), ps.session().project.charts.get(0));
        a.push(ed);
        idle(); advance(400);
        Chart c = ed.chartForTest();
        double[] st = c.sectionStarts();
        EditorView ev = findType(root(a), EditorView.class);
        int sec3 = inRange(c, st[S], st[T]);
        assertTrue("seção S tem notas", sec3 > 0);
        assertEquals("seção T vazia", 0, inRange(c, st[T], st[T + 1]));

        // 1) select section 3 → copy → play line at section 4 → paste
        ev.setTime(st[S] + 1);
        click(a, "Seleção"); idle();
        click(a, "Selecionar as notas da seção atual"); idle();
        assertEquals("seleção = notas da seção", sec3, ev.selectionSize());
        click(a, "Copiar"); idle();
        ev.setTime(st[T]);
        int total = c.notes.size();
        click(a, "Colar na linha"); idle();
        assertEquals("todas coladas", total + sec3, c.notes.size());
        double first = Double.MAX_VALUE;
        for (Note n : ev.getSelection()) first = Math.min(first, n.time);
        assertEquals("a primeira nota colada fica na linha", st[T], first, 1);
        Shots.take(root(a), tag + "s01-colado-na-linha");
        // 2) undo
        click(a, "Desfazer"); idle();
        assertEquals("desfeito", total, c.notes.size());
        // 3) one tap: duplicate section 3 into section 4
        ev.setTime(st[S] + 1);
        click(a, "Duplicar as notas desta seção na próxima"); idle();
        assertEquals("seção duplicada na próxima", sec3, inRange(c, st[T], st[T + 1]));
        assertEquals("linha foi para a seção seguinte", st[T], ev.getTime(), 1);
        Shots.take(root(a), tag + "s02-secao-para-proxima");

        // 4) verify → fix duplicates (with confirmation)
        int before = c.notes.size();
        click(a, "Mais opções"); idle();
        chooseItem("Verificar problemas"); idle();
        Shots.take(top(a), tag + "s03-verificar");
        click(a, "Corrigir"); idle();
        chooseItem("Remover notas duplicadas"); idle();
        Shots.take(top(a), tag + "s04-confirmar-correcao");
        click(a, "Corrigir"); idle();
        assertEquals("duplicada removida", before - 1, c.notes.size());
        dismissDialogs();
    }
}
