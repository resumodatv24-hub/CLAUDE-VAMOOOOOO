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
        f.setPadding(U.dp(16), U.dp(8), U.dp(16), U.dp(32));
        sv.addView(f);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        f.addView(header("Tema"));
        FlowLayout themes = new FlowLayout(ctx);
        String[][] opts = {{"dark", "Escuro"}, {"amoled", "Preto (AMOLED)"}, {"light", "Claro"}};
        for (final String[] o : opts) {
            TextView b = U.button(ctx, (Settings.theme().equals(o[0]) ? "✓ " : "") + o[1], Settings.theme().equals(o[0]) ? U.PRIMARY : U.NORMAL);
            b.setOnClickListener(U.click(new Runnable() {
                @Override public void run() { Settings.setTheme(o[0]); act.applyWindowColors(); act.rebuildTop(); }
            }));
            themes.addView(b);
        }
        f.addView(themes);

        f.addView(header("Editor"));
        f.addView(U.switchRow(ctx, "Forma de onda", "Desenha a onda da música atrás da grade (calculada uma vez e guardada em cache)", Settings.waveform(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setWaveform(v); }
        }));
        f.addView(U.switchRow(ctx, "Som das notas", "Toca um clique quando a reprodução passa por uma nota", Settings.hitSounds(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setHitSounds(v); }
        }));
        f.addView(U.switchRow(ctx, "Vibrar ao colocar nota", null, Settings.haptics(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setHaptics(v); }
        }));
        f.addView(U.switchRow(ctx, "Manter a tela ligada no editor", null, Settings.keepScreenOn(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setKeepScreenOn(v); }
        }));
        LinearLayout snapRow = U.hbox(ctx);
        snapRow.setPadding(U.dp(4), U.dp(10), U.dp(4), U.dp(10));
        LinearLayout st = U.vbox(ctx);
        st.addView(U.text(ctx, "Snap padrão", 16, Theme.text, false));
        st.addView(U.text(ctx, "Grade de encaixe usada ao abrir o editor", 13, Theme.textDim, false));
        snapRow.addView(st, U.weight(1));
        final TextView snapBtn = U.button(ctx, EditorScreen.snapName(Settings.snap()), U.NORMAL);
        snapBtn.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                String[] items = new String[EditorScreen.SNAPS.length];
                for (int i = 0; i < items.length; i++) items[i] = EditorScreen.snapName(EditorScreen.SNAPS[i]);
                U.choose(ctx, "Snap padrão", items, new U.Fn<Integer>() {
                    @Override public void call(Integer w) { Settings.setSnap(EditorScreen.SNAPS[w]); snapBtn.setText(EditorScreen.snapName(EditorScreen.SNAPS[w])); }
                });
            }
        }));
        snapRow.addView(snapBtn);
        f.addView(snapRow);

        f.addView(header("Modo de teste"));
        f.addView(U.switchRow(ctx, "Downscroll", "As notas descem até os receptores na parte de baixo", Settings.downscroll(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setDownscroll(v); }
        }));

        f.addView(header("Segurança dos dados"));
        f.addView(U.switchRow(ctx, "Backups automáticos", "Cria uma cópia do projeto ao abrir e a cada 5 minutos de edição (mantém as 10 mais recentes)", Settings.autoBackup(), new U.Fn<Boolean>() {
            @Override public void call(Boolean v) { Settings.setAutoBackup(v); }
        }));
        TextView info = U.text(ctx, "Os projetos são salvos automaticamente no armazenamento interno do app, menos de 1 segundo após cada alteração. Para guardar fora do aparelho, use \"Exportar projeto (.zip)\" no menu do projeto.", 13, Theme.textDim, false);
        info.setPadding(U.dp(4), U.dp(4), U.dp(4), U.dp(8));
        f.addView(info);

        f.addView(header("Ajuda"));
        TextView tut = U.button(ctx, "Ver tutorial inicial", U.NORMAL);
        tut.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.push(new TutorialScreen(act, false)); } }));
        f.addView(tut, U.lp(U.MATCH, U.WRAP));
        TextView about = U.text(ctx, "ChartMaker Mobile " + com.chartmaker.mobile.BuildInfo.VERSION + "\nExportação: Psych Engine 1.0+, Psych Engine 0.7.3 ou anterior, Codename Engine, FNF V-Slice.\nFunciona 100% offline.", 13, Theme.textDim, false);
        about.setPadding(U.dp(4), U.dp(16), U.dp(4), 0);
        f.addView(about);
        return root;
    }

    private TextView header(String s) {
        TextView t = U.text(ctx, s.toUpperCase(), 12.5f, Theme.accent, true);
        t.setPadding(U.dp(2), U.dp(18), 0, U.dp(4));
        return t;
    }
}
