package com.chartmaker.mobile.screens;

import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.ui.FlowLayout;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

/** App and editor preferences. */
public class SettingsScreen extends Screen {
    public SettingsScreen(MainActivity a) { super(a); }

    @Override
    public View build() {
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Configurações", null, true));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout f = U.vbox(ctx);
        f.setPadding(U.dp(Theme.SP_L), 0, U.dp(Theme.SP_L), U.dp(Theme.SP_XXL));
        sv.addView(f);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        f.addView(U.header(ctx, "Aparência"));
        LinearLayout themeCard = U.card(ctx);
        themeCard.addView(U.text(ctx, "Tema", Theme.TS_LARGE, Theme.text, false));
        FlowLayout themes = new FlowLayout(ctx);
        String[][] opts = {{"dark", "Escuro"}, {"amoled", "Preto (AMOLED)"}, {"light", "Claro"}};
        for (final String[] o : opts) {
            TextView b = U.chip(ctx, (Settings.theme().equals(o[0]) ? "✓ " : "") + o[1], Settings.theme().equals(o[0]));
            b.setOnClickListener(U.click(new Runnable() {
                @Override public void run() { Settings.setTheme(o[0]); act.applyWindowColors(); act.rebuildTop(); }
            }));
            themes.addView(b);
        }
        themeCard.addView(themes);
        f.addView(themeCard);

        f.addView(U.header(ctx, "Áudio e sincronia"));
        LinearLayout audio = U.card(ctx);
        LinearLayout cal = U.hbox(ctx);
        LinearLayout ct = U.vbox(ctx);
        ct.addView(U.text(ctx, "Calibrar áudio", Theme.TS_LARGE, Theme.text, false));
        String calInfo = Settings.calibrated()
                ? String.format(java.util.Locale.US, "Toques: %.0f ms · ajuste visual: %+.0f ms", Settings.tapLatencyMs(), Settings.audioLatencyMs())
                : "Ainda não calibrado. Leva 1 minuto; recomendado com fone Bluetooth.";
        ct.addView(U.text(ctx, calInfo, Theme.TS_SMALL, Theme.textDim, false));
        cal.addView(ct, U.weight(1));
        TextView calBtn = U.button(ctx, "Abrir", U.OUTLINE);
        calBtn.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new CalibrationScreen(act)); } }));
        cal.addView(calBtn);
        cal.setPadding(0, U.dp(Theme.SP_XS), 0, U.dp(Theme.SP_XS));
        audio.addView(cal);
        audio.addView(U.divider(ctx));
        audio.addView(U.switchRow(ctx, "Som das notas", "Clique quando a reprodução passa por uma nota (sai junto com a música, sem atraso extra)", Settings.hitSounds(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setHitSounds(v); }
        }));
        audio.addView(U.divider(ctx));
        audio.addView(U.switchRow(ctx, "Metrônomo", "Clique em cada batida; mais forte no início de cada seção", Settings.metronome(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setMetronome(v); }
        }));
        f.addView(audio);

        f.addView(U.header(ctx, "Editor"));
        LinearLayout ed = U.card(ctx);
        ed.addView(U.switchRow(ctx, "Forma de onda", "Desenha a onda da música atrás da grade (calculada uma vez e guardada em cache)", Settings.waveform(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setWaveform(v); }
        }));
        ed.addView(U.divider(ctx));
        ed.addView(U.switchRow(ctx, "Vibrar ao colocar nota", null, Settings.haptics(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setHaptics(v); }
        }));
        ed.addView(U.divider(ctx));
        ed.addView(U.switchRow(ctx, "Manter a tela ligada no editor", null, Settings.keepScreenOn(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setKeepScreenOn(v); }
        }));
        ed.addView(U.divider(ctx));
        LinearLayout snapRow = U.hbox(ctx);
        snapRow.setPadding(U.dp(Theme.SP_XS), U.dp(Theme.SP_M), U.dp(Theme.SP_XS), U.dp(Theme.SP_S));
        LinearLayout st = U.vbox(ctx);
        st.addView(U.text(ctx, "Snap padrão", Theme.TS_LARGE, Theme.text, false));
        st.addView(U.text(ctx, "Grade de encaixe usada ao abrir o editor", Theme.TS_SMALL, Theme.textDim, false));
        snapRow.addView(st, U.weight(1));
        final TextView snapBtn = U.button(ctx, EditorScreen.snapName(Settings.snap()), U.NORMAL);
        snapBtn.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                String[] items = new String[EditorScreen.SNAPS.length];
                int cur = -1;
                for (int i = 0; i < items.length; i++) { items[i] = EditorScreen.snapName(EditorScreen.SNAPS[i]); if (EditorScreen.SNAPS[i] == Settings.snap()) cur = i; }
                U.choose(ctx, "Snap padrão", items, null, cur, new U.Fn<Integer>() {
                    @Override public void call(Integer w) { Settings.setSnap(EditorScreen.SNAPS[w]); snapBtn.setText(EditorScreen.snapName(EditorScreen.SNAPS[w])); }
                });
            }
        }));
        snapRow.addView(snapBtn);
        ed.addView(snapRow);
        f.addView(ed);

        f.addView(U.header(ctx, "Modo de teste"));
        LinearLayout test = U.card(ctx);
        test.addView(U.switchRow(ctx, "Downscroll", "As notas descem até os receptores na parte de baixo", Settings.downscroll(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setDownscroll(v); }
        }));
        f.addView(test);

        f.addView(U.header(ctx, "Segurança dos dados"));
        LinearLayout data = U.card(ctx);
        data.addView(U.switchRow(ctx, "Backups automáticos", "Cria uma cópia do projeto ao abrir e a cada 5 minutos de edição (mantém as 10 mais recentes)", Settings.autoBackup(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setAutoBackup(v); }
        }));
        data.addView(U.note(ctx, "Os projetos são salvos automaticamente no armazenamento interno do app, menos de 1 segundo após cada alteração. Para guardar fora do aparelho, use \"Exportar projeto (.zip)\" no menu do projeto."));
        f.addView(data);

        f.addView(U.header(ctx, "Ajuda"));
        LinearLayout help = U.card(ctx);
        TextView tour = U.button(ctx, "Tutorial interativo (projeto de exemplo)", U.PRIMARY);
        tour.setOnClickListener(U.click(new Runnable() { @Override public void run() { TutorialScreen.openSample(act, true); } }));
        help.addView(tour, U.lp(U.MATCH, U.WRAP));
        TextView tut = U.button(ctx, "Ver as dicas de gestos", U.NORMAL);
        tut.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new TutorialScreen(act, false)); } }));
        help.addView(tut, U.lpm(U.MATCH, U.WRAP, 0, U.dp(Theme.SP_S), 0, 0));
        f.addView(help);

        TextView about = U.text(ctx, "ChartMaker Mobile " + com.chartmaker.mobile.BuildInfo.VERSION + "\nExportação: Psych Engine 1.0+, Psych Engine 0.7.3 ou anterior, Codename Engine, FNF V-Slice.\nFunciona 100% offline. A música do projeto de exemplo é gerada pelo próprio app.", Theme.TS_SMALL, Theme.textFaint, false);
        about.setPadding(U.dp(Theme.SP_XS), U.dp(Theme.SP_XL), U.dp(Theme.SP_XS), 0);
        about.setLineSpacing(U.dpf(2), 1f);
        f.addView(about);
        return root;
    }

    @Override public void onShown() { /* values may have changed in the calibration screen */ }
}
