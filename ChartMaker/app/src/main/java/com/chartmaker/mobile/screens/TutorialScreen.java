package com.chartmaker.mobile.screens;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.chartmaker.mobile.MainActivity;
import com.chartmaker.mobile.Screen;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Settings;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

/** First-run tutorial: how to make the first chart, step by step. */
public class TutorialScreen extends Screen {
    private final boolean firstRun;
    private int page = 0;

    private static final String[][] PAGES = {
            {"Bem-vindo ao ChartMaker", "Aqui você cria charts de Friday Night Funkin' direto no celular e exporta para Psych Engine, Codename Engine ou V-Slice.\n\nO caminho é: criar um projeto → criar um chart → importar a música → colocar as notas → testar → exportar."},
            {"1. Projeto e chart", "Na tela inicial toque em \"+ Novo projeto\". Dentro do projeto, toque em \"+ Novo chart\" e preencha o nome da música, o BPM, a velocidade e a dificuldade.\n\nNa mesma tela, em Áudio, toque em \"Importar arquivo\" para escolher a música (OGG, MP3 ou WAV). Os vocais são opcionais."},
            {"2. Colocando notas", "Com a ferramenta ✎ Notas, toque numa célula da grade para colocar uma nota. Toque numa nota para apagá-la.\n\nPara uma nota sustentada (hold), encoste numa célula vazia e arraste para baixo.\n\nAs colunas da esquerda são do oponente e as da direita, do jogador (ou escolha mostrar só um lado)."},
            {"3. Navegando", "Arraste a régua da esquerda ou use dois dedos para rolar a música. Faça pinça para mudar o zoom (quantos passos aparecem).\n\n▶ toca a música a partir da linha colorida no topo. \"Snap\" muda a grade de encaixe (1/16 = um passo)."},
            {"4. Editando", "Com ▢ Selecionar, toque nas notas ou arraste numa área vazia para selecionar várias. Depois mova arrastando, ou use a barra: excluir, duplicar, copiar, colar, aumentar/diminuir hold, espelhar e trocar de lado.\n\n↶ desfaz e ↷ refaz. Tudo é salvo automaticamente."},
            {"5. Testar e exportar", "O botão ◎ abre o modo de teste: as notas descem com a música e você toca nas 4 faixas para ver acertos e erros (ou use o autoplay).\n\nPara exportar, abra o menu ⋮ → Exportar (ou o botão de exportar no projeto), escolha a engine e salve numa pasta ou em ZIP."},
    };

    public TutorialScreen(MainActivity a, boolean firstRun) {
        super(a);
        this.firstRun = firstRun;
    }

    @Override
    public View build() {
        LinearLayout root = U.vbox(ctx);
        root.setBackgroundColor(Theme.bg);
        root.addView(topBar("Tutorial", "Passo " + (page + 1) + " de " + PAGES.length, !firstRun));
        ScrollView sv = new ScrollView(ctx);
        LinearLayout body = U.vbox(ctx);
        body.setPadding(U.dp(20), U.dp(12), U.dp(20), U.dp(20));
        sv.addView(body);
        root.addView(sv, new LinearLayout.LayoutParams(U.MATCH, 0, 1));

        Art art = new Art(ctx, page);
        int artH = isLandscape() ? U.dp(140) : U.dp(220);
        body.addView(art, U.lp(U.MATCH, artH));
        TextView t = U.text(ctx, PAGES[page][0], 22, Theme.text, true);
        t.setPadding(0, U.dp(16), 0, U.dp(8));
        body.addView(t);
        body.addView(U.text(ctx, PAGES[page][1], 16, Theme.textDim, false));

        LinearLayout nav = U.hbox(ctx);
        nav.setPadding(U.dp(12), U.dp(8), U.dp(12), U.dp(12));
        nav.setBackgroundColor(Theme.surface);
        TextView skip = U.button(ctx, page == PAGES.length - 1 ? "" : "Pular", U.GHOST);
        skip.setOnClickListener(U.click(new Runnable() { @Override public void run() { finish(); } }));
        if (page == PAGES.length - 1) skip.setVisibility(View.INVISIBLE);
        TextView back = U.button(ctx, "Voltar", U.NORMAL);
        back.setEnabled(page > 0);
        back.setOnClickListener(U.click(new Runnable() { @Override public void run() { if (page > 0) { page--; act.rebuildTop(); } } }));
        TextView next = U.button(ctx, page == PAGES.length - 1 ? "Começar" : "Próximo", U.PRIMARY);
        next.setOnClickListener(U.click(new Runnable() {
            @Override public void run() {
                if (page < PAGES.length - 1) { page++; act.rebuildTop(); } else finish();
            }
        }));
        nav.addView(skip);
        View space = new View(ctx);
        nav.addView(space, U.weight(1));
        nav.addView(back);
        View gap = new View(ctx);
        nav.addView(gap, U.lp(U.dp(8), 1));
        nav.addView(next);
        root.addView(nav);
        return root;
    }

    private void finish() {
        Settings.setTutorialSeen(true);
        act.pop();
    }

    @Override
    public boolean onBack() {
        if (page > 0) { page--; act.rebuildTop(); return true; }
        Settings.setTutorialSeen(true);
        return false;
    }

    /** Small illustration of the editor for each page. */
    static class Art extends View {
        private final int page;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();

        Art(Context c, int page) { super(c); this.page = page; }

        @Override
        protected void onDraw(Canvas c) {
            int w = getWidth(), h = getHeight();
            p.setColor(Theme.surface);
            r.set(0, 0, w, h);
            c.drawRoundRect(r, U.dpf(16), U.dpf(16), p);
            if (page == 0 || page == 5) {
                float cx = w / 2f;
                float s = Math.min(w, h) * 0.18f;
                for (int i = 0; i < 4; i++) {
                    float x = cx + (i - 1.5f) * s * 1.25f;
                    p.setColor(Theme.NOTE[i]);
                    r.set(x - s / 2, h / 2f - s / 2 + (i % 2 == 0 ? -s * 0.3f : s * 0.3f), x + s / 2, h / 2f + s / 2 + (i % 2 == 0 ? -s * 0.3f : s * 0.3f));
                    c.drawRoundRect(r, s * 0.25f, s * 0.25f, p);
                }
                if (page == 5) Icons.draw(c, Icons.EXPORT, w - U.dpf(36), U.dpf(36), U.dpf(36), Theme.accent);
                return;
            }
            if (page == 1) {
                Icons.draw(c, Icons.MUSIC, w / 2f, h / 2f, Math.min(w, h) * 0.45f, Theme.accent);
                return;
            }
            // mini grid
            float gx = w * 0.18f, gw = w * 0.64f, colW = gw / 8f;
            for (int i = 0; i < 8; i++) {
                p.setColor(i % 2 == 0 ? Theme.gridA : Theme.gridB);
                c.drawRect(gx + i * colW, U.dpf(12), gx + (i + 1) * colW, h - U.dpf(12), p);
            }
            p.setColor(Theme.sectionLine);
            c.drawRect(gx, h * 0.22f, gx + gw, h * 0.22f + U.dpf(2), p);
            int[][] notes = {{5, 30}, {2, 45}, {7, 55}, {0, 70}, {3, 80}};
            for (int[] n : notes) {
                float x = gx + n[0] * colW, y = h * n[1] / 100f;
                p.setColor(Theme.NOTE[n[0] & 3]);
                r.set(x + 3, y, x + colW - 3, y + colW * 0.6f);
                c.drawRoundRect(r, 6, 6, p);
                if (page == 4 && n[1] >= 45 && n[1] <= 70) {
                    p.setStyle(Paint.Style.STROKE);
                    p.setStrokeWidth(U.dpf(2));
                    p.setColor(Theme.text);
                    c.drawRoundRect(r, 6, 6, p);
                    p.setStyle(Paint.Style.FILL);
                }
            }
            if (page == 2) {
                float x = gx + 6 * colW, y = h * 0.38f;
                p.setColor(Theme.alpha(Theme.NOTE[2], 0.55f));
                c.drawRect(x + colW * 0.37f, y, x + colW * 0.63f, h * 0.78f, p);
                p.setColor(Theme.NOTE[2]);
                r.set(x + 3, y - colW * 0.3f, x + colW - 3, y + colW * 0.3f);
                c.drawRoundRect(r, 6, 6, p);
                drawFinger(c, x + colW / 2, h * 0.78f);
            } else if (page == 3) {
                drawFinger(c, gx - U.dpf(26), h * 0.55f);
                Icons.draw(c, Icons.HAND, gx - U.dpf(26), h * 0.3f, U.dpf(28), Theme.accent);
            } else if (page == 4) {
                p.setStyle(Paint.Style.STROKE);
                p.setColor(Theme.accent);
                p.setStrokeWidth(U.dpf(1.5f));
                c.drawRect(gx - 4, h * 0.42f, gx + gw + 4, h * 0.76f, p);
                p.setStyle(Paint.Style.FILL);
            }
        }

        private void drawFinger(Canvas c, float x, float y) {
            p.setColor(Theme.alpha(Theme.text, 0.25f));
            c.drawCircle(x, y, U.dpf(18), p);
            p.setColor(Theme.alpha(Theme.text, 0.7f));
            c.drawCircle(x, y, U.dpf(8), p);
        }
    }

}
