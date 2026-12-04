package com.chartmaker.uitest;

import static com.chartmaker.uitest.Ui.*;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.content.pm.ProviderInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.view.View;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Project;
import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.screens.EditorScreen;
import com.chartmaker.mobile.screens.EditorView;
import com.chartmaker.mobile.screens.PlayfieldView;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.shadows.ShadowMediaMetadataRetriever;
import org.robolectric.shadows.ShadowMediaPlayer;
import org.robolectric.shadows.util.DataSource;

import java.io.File;
import java.util.zip.ZipFile;

/**
 * Full user flow on a phone-sized screen: tutorial → new project → new chart → import music → place notes →
 * play → test mode → export (ZIP and folder). Saves a screenshot of every step in target/shots.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {26, 34}, manifest = Config.NONE, qualifiers = "w360dp-h800dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class FlowTest {
    private MainActivity a;
    private String tag;
    private File work;

    @Before public void setUp() throws Exception {
        tag = System.getProperty("shots.prefix", "app") + "-api" + Build.VERSION.SDK_INT + "-";
        work = new File(RuntimeEnvironment.getApplication().getCacheDir(), "work");
        work.mkdirs();
        org.robolectric.shadows.ShadowLog.stream = System.out;
    }

    static String visibleText(View root) {
        StringBuilder sb = new StringBuilder();
        for (View v : all(root)) { String l = label(v); if (!l.isEmpty()) sb.append(" [").append(l.replace('\n', ' ')).append(']'); }
        return sb.toString();
    }

    private void shot(String name) { Shots.take(top(a), tag + name); }

    @Test public void fullFlow() throws Exception {
        a = Robolectric.buildActivity(MainActivity.class).setup().get();
        idle();
        // 1. first run tutorial
        shot("01-tutorial");
        click(a, "Pular");
        shot("02-projetos-vazio");

        // 2. new project
        click(a, "Novo projeto");
        android.widget.EditText name = findType(top(a), android.widget.EditText.class);
        assertNotNull("campo de nome do projeto", name);
        name.setText("Meu Mod");
        shot("03-novo-projeto");
        click(a, "Criar");
        idle();
        shot("04-projeto");

        // 3. new chart + music import
        click(a, "Novo chart");
        shot("05-novo-chart");
        File wav = Wav.clickTrack(new File(work, "musica-teste.wav"), 120, 12);
        ShadowMediaMetadataRetriever.addMetadata(DataSource.toDataSource(wav.getAbsolutePath()), android.media.MediaMetadataRetriever.METADATA_KEY_DURATION, "12000");
        click(a, "Importar");
        answerPicker(a, Uri.fromFile(wav));
        waitBg(3000);
        Project p = a.store.load(a.store.list().get(0).id);
        File stored = new File(a.store.audioDir(p.id), new File(a.store.audioDir(p.id).list()[0]).getName());
        ShadowMediaMetadataRetriever.addMetadata(DataSource.toDataSource(stored.getAbsolutePath()), android.media.MediaMetadataRetriever.METADATA_KEY_DURATION, "12000");
        ShadowMediaPlayer.addMediaInfo(DataSource.toDataSource(stored.getAbsolutePath()), new ShadowMediaPlayer.MediaInfo(12000, 0));
        if (dialog() != null && find(top(a), "Atenção") != null) dismissDialogs();
        shot("06-chart-com-musica");
        click(a, "Criar chart e abrir editor");
        idle();
        assertTrue("editor aberto", a.top() instanceof EditorScreen);
        advance(100);
        // the interactive tour starts by itself the first time an editor opens; this flow skips it
        assertNotNull("tour aberto", find(root(a), "Pular tutorial"));
        shot("07-editor-tour");
        click(a, "Pular tutorial");
        idle();
        assertNull("tour fechado", find(root(a), "Pular tutorial"));
        assertEquals(-1, com.chartmaker.mobile.ui.Settings.editorTourStep());
        shot("07b-editor-vazio");

        // 4. place notes
        EditorView ev = findType(root(a), EditorView.class);
        assertNotNull(ev);
        int w = ev.getWidth(), h = ev.getHeight();
        float gutter = 50 * 2f;
        float colW = (w - gutter - 12 - 8) / 8f;
        float y0 = Math.max(56 * 2f, h * 0.2f) + 30;
        for (int i = 0; i < 8; i++) {
            float x = gutter + (i + 0.5f) * colW + (i >= 4 ? 12 : 0);
            tap(ev, x, y0 + i * 52 * 2 / 2f * 2);
        }
        // a hold
        float hx = gutter + 5.5f * colW + 12;
        drag(ev, hx, y0 + 900, hx, y0 + 1150, 10);
        Chart c = ((EditorScreen) a.top()).chartForTest();
        assertTrue("notas colocadas: " + c.notes.size(), c.notes.size() >= 8);
        boolean hasHold = false;
        for (com.chartmaker.core.model.Note n : c.notes) if (n.length > 0) hasHold = true;
        assertTrue("hold criado", hasHold);
        shot("08-editor-notas");

        // 5. play/pause and selection
        click(a, "Tocar");
        advance(500);
        shot("09-tocando");
        click(a, "Tocar");
        click(a, "Selecionar");
        drag(ev, gutter + 2, y0 - 10, w - 10, y0 + 500, 8);
        shot("10-selecao");

        // 6. test mode
        click(a, "Testar");
        advance(800);
        PlayfieldView pf = findType(root(a), PlayfieldView.class);
        assertNotNull("modo de teste aberto", pf);
        tap(pf, pf.getWidth() * 0.1f, pf.getHeight() * 0.5f);
        shot("11-teste");
        // results card (the end of the song is simulated: the audio clock here is the wall clock)
        ((com.chartmaker.mobile.screens.TestScreen) a.top()).onFinished();
        advance(900);
        assertNotNull("resultado", find(root(a), "Repetir"));
        shot("11b-resultado");
        click(a, "Voltar ao editor");
        idle();
        assertTrue(a.top() instanceof EditorScreen);

        // 7. export ZIP (Psych 1.0)
        a.store.save(p); // no-op safety
        openExport();
        shot("12-exportar");
        click(a, "Psych Engine");
        click(a, "1.0.0 ou superior");
        shot("13-exportar-opcoes");
        click(a, "Salvar como ZIP");
        if (dialog() != null && find(top(a), "Exportar mesmo assim") != null) click(a, "Exportar mesmo assim");
        File zip = new File(work, "saida.zip");
        answerPicker(a, Uri.fromFile(zip));
        waitBg(3000);
        assertTrue("zip criado", zip.isFile() && zip.length() > 0);
        try (ZipFile z = new ZipFile(zip)) {
            assertNotNull("chart no zip", z.stream().filter(e -> e.getName().endsWith(".json")).findFirst().orElse(null));
        }
        shot("14-exportado-zip");
        dismissDialogs();

        // 8. export to a folder (SAF tree) through a file-backed DocumentsProvider
        File outDir = new File(work, "pasta");
        outDir.mkdirs();
        FileDocsProvider.base = outDir;
        ProviderInfo info = new ProviderInfo();
        info.authority = FileDocsProvider.AUTHORITY;
        info.exported = true;
        info.grantUriPermissions = true;
        info.readPermission = "android.permission.MANAGE_DOCUMENTS";
        info.writePermission = "android.permission.MANAGE_DOCUMENTS";
        Robolectric.buildContentProvider(FileDocsProvider.class).create(info);
        click(a, "Salvar em uma pasta");
        if (dialog() != null && find(top(a), "Exportar mesmo assim") != null) click(a, "Exportar mesmo assim");
        answerPicker(a, DocumentsContract.buildTreeDocumentUri(FileDocsProvider.AUTHORITY, "root"));
        waitBg(3000);
        int files = countFiles(outDir);
        assertTrue("arquivos gravados na pasta: " + files + " tela:" + visibleText(top(a)), files >= 2);
        shot("15-exportado-pasta");
    }

    private void openExport() {
        click(a, "Mais opções");
        chooseItem("Exportar");
        idle();
    }

    static int countFiles(File d) {
        int n = 0;
        File[] k = d.listFiles();
        if (k != null) for (File f : k) n += f.isDirectory() ? countFiles(f) : 1;
        return n;
    }
}
