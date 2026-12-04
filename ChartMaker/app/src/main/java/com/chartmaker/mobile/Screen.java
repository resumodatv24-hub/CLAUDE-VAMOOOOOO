package com.chartmaker.mobile;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.chartmaker.mobile.ui.IconButton;
import com.chartmaker.mobile.ui.Icons;
import com.chartmaker.mobile.ui.Theme;
import com.chartmaker.mobile.ui.U;

/** A full-screen page. Screens build their views in code and are rebuilt on theme / orientation changes. */
public abstract class Screen {
    protected final MainActivity act;
    protected final Context ctx;

    protected Screen(MainActivity act) {
        this.act = act;
        this.ctx = act;
    }

    /** Creates the view tree. May be called several times (rotation, theme change). */
    public abstract View build();

    public void onShown() {}
    public void onHidden() {}
    /** Called once when the screen is removed for good. */
    public void onDestroy() {}
    /** Activity paused (app in background) while this screen is visible. */
    public void onPause() {}
    /** @return true when the back press was consumed. */
    public boolean onBack() { return false; }
    /** Default: rebuild the view for the new orientation / size. */
    public void onConfigChanged() { act.rebuildTop(); }

    protected boolean isLandscape() {
        return ctx.getResources().getDisplayMetrics().widthPixels > ctx.getResources().getDisplayMetrics().heightPixels;
    }

    /** Standard top bar: optional back button, title (+subtitle) and action buttons on the right. */
    protected LinearLayout topBar(String title, String subtitle, boolean back, View... actions) {
        LinearLayout bar = U.hbox(ctx);
        bar.setBackgroundColor(Theme.surface);
        bar.setPadding(U.dp(4), U.dp(2), U.dp(4), U.dp(2));
        bar.setMinimumHeight(U.dp(54));
        if (back) {
            IconButton b = new IconButton(ctx, Icons.BACK, null);
            b.setContentDescription("Voltar");
            b.setOnClickListener(U.click(new Runnable() { @Override public void run() { act.onBackPressed(); } }));
            bar.addView(b);
        } else {
            View pad = new View(ctx);
            bar.addView(pad, U.lp(U.dp(12), 1));
        }
        LinearLayout texts = U.vbox(ctx);
        TextView t = U.text(ctx, title, 19, Theme.text, true);
        t.setSingleLine(true);
        t.setEllipsize(android.text.TextUtils.TruncateAt.END);
        texts.addView(t);
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView s = U.text(ctx, subtitle, 12.5f, Theme.textDim, false);
            s.setSingleLine(true);
            s.setEllipsize(android.text.TextUtils.TruncateAt.END);
            texts.addView(s);
        }
        texts.setGravity(Gravity.CENTER_VERTICAL);
        bar.addView(texts, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        for (View a : actions) if (a != null) bar.addView(a);
        return bar;
    }

    protected IconButton action(int icon, String desc, Runnable r) {
        IconButton b = new IconButton(ctx, icon, null);
        b.setContentDescription(desc);
        b.setOnClickListener(U.click(r));
        b.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { U.toast(ctx, v.getContentDescription().toString()); return true; }
        });
        return b;
    }
}
