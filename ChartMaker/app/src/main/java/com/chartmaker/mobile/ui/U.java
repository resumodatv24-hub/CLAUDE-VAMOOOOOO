package com.chartmaker.mobile.ui;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.text.InputType;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

/** Small toolkit for building the UI in code (the app uses no XML layouts and no support libraries). */
public final class U {
    private U() {}

    public interface Fn<T> { void call(T t); }

    private static float density = 2f, scaled = 2f;
    public static Context appContext;

    public static void init(Context c) {
        appContext = c.getApplicationContext();
        density = c.getResources().getDisplayMetrics().density;
        scaled = c.getResources().getDisplayMetrics().scaledDensity;
    }

    public static int dp(float v) { return Math.round(v * density); }
    public static float dpf(float v) { return v * density; }
    public static float sp(float v) { return v * scaled; }

    // ---------------------------------------------------------------- drawables

    public static GradientDrawable rounded(int fill, float rDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(dpf(rDp));
        return g;
    }

    public static GradientDrawable outlined(int fill, int stroke, float rDp) {
        GradientDrawable g = rounded(fill, rDp);
        g.setStroke(dp(1), stroke);
        return g;
    }

    public static StateListDrawable pressable(int normal, int pressed, float rDp) {
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_pressed}, rounded(pressed, rDp));
        s.addState(new int[]{-android.R.attr.state_enabled}, rounded(Theme.alpha(normal, 0.45f), rDp));
        s.addState(new int[]{}, rounded(normal, rDp));
        return s;
    }

    // ---------------------------------------------------------------- views

    public static TextView text(Context c, String s, float sizeSp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    /** Button kinds: filled accent, neutral, soft danger, text-only, filled danger, accent outline. */
    public static final int PRIMARY = 0, NORMAL = 1, DANGER = 2, GHOST = 3, DANGER_SOLID = 4, OUTLINE = 5;

    public static TextView button(Context c, String label, int kind) {
        TextView b = new TextView(c);
        b.setText(label);
        b.setGravity(Gravity.CENTER);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, Theme.TS_BODY);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setMinHeight(dp(Theme.TOUCH));
        b.setMinWidth(dp(64));
        b.setPadding(dp(Theme.SP_L + 2), dp(Theme.SP_S), dp(Theme.SP_L + 2), dp(Theme.SP_S));
        b.setClickable(true);
        b.setFocusable(true);
        b.setLetterSpacing(0.01f);
        int bg, fg;
        switch (kind) {
            case PRIMARY: bg = Theme.accent; fg = Theme.accentText; break;
            case DANGER: bg = Theme.alpha(Theme.danger, 0.16f); fg = Theme.danger; break;
            case DANGER_SOLID: bg = Theme.danger; fg = 0xFFFFFFFF; break;
            case GHOST: case OUTLINE: bg = 0x00000000; fg = Theme.accent; break;
            default: bg = Theme.surface2; fg = Theme.text;
        }
        int pressed = (kind == GHOST || kind == OUTLINE) ? Theme.alpha(Theme.accent, 0.14f) : blend(bg, Theme.light ? 0xFF000000 : 0xFFFFFFFF, 0.14f);
        StateListDrawable sl = pressable(bg, pressed, Theme.R_M);
        if (kind == OUTLINE) {
            sl = new StateListDrawable();
            sl.addState(new int[]{android.R.attr.state_pressed}, outlined(pressed, Theme.alpha(Theme.accent, 0.7f), Theme.R_M));
            sl.addState(new int[]{}, outlined(0x00000000, Theme.alpha(Theme.accent, 0.55f), Theme.R_M));
        }
        b.setBackground(sl);
        b.setTextColor(new ColorStateList(new int[][]{{-android.R.attr.state_enabled}, {}}, new int[]{Theme.alpha(fg, 0.45f), fg}));
        return b;
    }

    public static int blend(int a, int b, float t) {
        int ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, aa = (a >>> 24);
        int br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
        return (aa << 24) | (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
    }

    public static EditText input(Context c, String value, String hint, boolean numeric, boolean signed) {
        EditText e = new EditText(c);
        e.setText(value == null ? "" : value);
        e.setHint(hint);
        e.setSingleLine(true);
        e.setTextColor(Theme.text);
        e.setHintTextColor(Theme.alpha(Theme.textDim, 0.7f));
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, Theme.TS_LARGE - 0.5f);
        StateListDrawable st = new StateListDrawable();
        st.addState(new int[]{android.R.attr.state_focused}, outlined(Theme.surface2, Theme.accent, Theme.R_M));
        st.addState(new int[]{}, outlined(Theme.surface2, Theme.line, Theme.R_M));
        e.setBackground(st);
        e.setPadding(dp(Theme.SP_M + 2), dp(Theme.SP_M - 1), dp(Theme.SP_M + 2), dp(Theme.SP_M - 1));
        e.setImeOptions(EditorInfo.IME_ACTION_DONE);
        if (numeric) {
            int t = InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL;
            if (signed) t |= InputType.TYPE_NUMBER_FLAG_SIGNED;
            e.setInputType(t);
        } else {
            e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        }
        e.setMinHeight(dp(Theme.TOUCH));
        return e;
    }

    public static LinearLayout vbox(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    public static LinearLayout hbox(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    public static LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    public static LinearLayout.LayoutParams lpm(int w, int h, int l, int t, int r, int b) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.setMargins(l, t, r, b);
        return p;
    }
    public static LinearLayout.LayoutParams weight(float w) {
        return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w);
    }

    public static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    /**
     * Flexible empty space for rows. (A plain View with weight and WRAP_CONTENT height would measure as tall as the
     * whole parent — that made the old tutorial text disappear.)
     */
    public static View spacer(Context c) {
        View v = new View(c);
        v.setLayoutParams(new LinearLayout.LayoutParams(0, 1, 1f));
        return v;
    }

    /** A labelled form field (label above the given view). */
    public static LinearLayout field(Context c, String label, View input) {
        LinearLayout box = vbox(c);
        TextView t = text(c, label, Theme.TS_SMALL, Theme.textDim, false);
        t.setPadding(dp(2), 0, 0, dp(Theme.SP_XS + 2));
        box.addView(t);
        box.addView(input, lp(MATCH, WRAP));
        box.setPadding(0, dp(6), 0, dp(8));
        return box;
    }

    public static LinearLayout switchRow(Context c, String title, String desc, boolean value, final Fn<Boolean> onChange) {
        LinearLayout row = hbox(c);
        row.setPadding(dp(Theme.SP_XS), dp(Theme.SP_M), dp(Theme.SP_XS), dp(Theme.SP_M));
        row.setMinimumHeight(dp(Theme.TOUCH + 8));
        LinearLayout texts = vbox(c);
        texts.addView(text(c, title, Theme.TS_LARGE, Theme.text, false));
        if (desc != null) {
            TextView d = text(c, desc, Theme.TS_SMALL, Theme.textDim, false);
            d.setPadding(0, dp(2), dp(Theme.SP_S), 0);
            texts.addView(d);
        }
        row.addView(texts, weight(1));
        final Switch sw = new Switch(c);
        sw.setChecked(value);
        sw.setThumbTintList(new ColorStateList(new int[][]{{android.R.attr.state_checked}, {}}, new int[]{Theme.accent, Theme.light ? 0xFFFFFFFF : 0xFFB8BFCC}));
        sw.setTrackTintList(new ColorStateList(new int[][]{{android.R.attr.state_checked}, {}}, new int[]{Theme.alpha(Theme.accent, 0.5f), Theme.alpha(Theme.textDim, 0.4f)}));
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override public void onCheckedChanged(CompoundButton b, final boolean v) {
                safe(b.getContext(), new Runnable() { @Override public void run() { onChange.call(v); } });
            }
        });
        row.addView(sw);
        row.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { sw.setChecked(!sw.isChecked()); }
        });
        return row;
    }

    // ---------------------------------------------------------------- building blocks

    /** Card container: surface color, large radius, hairline border. */
    public static LinearLayout card(Context c) {
        LinearLayout l = vbox(c);
        l.setBackground(outlined(Theme.surface, Theme.alpha(Theme.line, 0.8f), Theme.R_L));
        l.setPadding(dp(Theme.SP_L), dp(Theme.SP_M + 2), dp(Theme.SP_L), dp(Theme.SP_M + 2));
        return l;
    }

    /** Pressable card (rows in lists). */
    public static LinearLayout pressCard(Context c) {
        LinearLayout l = card(c);
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_pressed}, outlined(blend(Theme.surface, Theme.accent, 0.08f), Theme.alpha(Theme.accent, 0.6f), Theme.R_L));
        s.addState(new int[]{}, outlined(Theme.surface, Theme.alpha(Theme.line, 0.8f), Theme.R_L));
        l.setBackground(s);
        l.setClickable(true);
        l.setFocusable(true);
        return l;
    }

    /** Small all-caps accent header between groups of a form. */
    public static TextView header(Context c, String s) {
        TextView t = text(c, s.toUpperCase(java.util.Locale.ROOT), TS_HEADER, Theme.accent, true);
        t.setLetterSpacing(0.08f);
        t.setPadding(dp(2), dp(Theme.SP_XL - 2), 0, dp(Theme.SP_S));
        return t;
    }

    private static final float TS_HEADER = 12f;

    /** Secondary explanatory text. */
    public static TextView note(Context c, String s) {
        TextView t = text(c, s, Theme.TS_SMALL, Theme.textDim, false);
        t.setLineSpacing(dpf(1.5f), 1f);
        t.setPadding(dp(2), dp(Theme.SP_XS), dp(2), dp(Theme.SP_S));
        return t;
    }

    /** Rounded selectable chip. */
    public static TextView chip(Context c, String label, boolean selected) {
        TextView b = text(c, label, Theme.TS_SMALL, selected ? Theme.accent : Theme.text, selected);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(40));
        b.setPadding(dp(Theme.SP_M + 2), dp(Theme.SP_XS), dp(Theme.SP_M + 2), dp(Theme.SP_XS));
        int bg = selected ? Theme.accentSoft : Theme.surface2;
        b.setBackground(pressable(bg, blend(bg, Theme.accent, 0.2f), 20));
        b.setClickable(true);
        return b;
    }

    /** Empty state: illustration, title, explanation and an optional main action. */
    public static LinearLayout emptyState(Context c, int art, String title, String desc, String action, Runnable onAction) {
        LinearLayout box = vbox(c);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(Theme.SP_XL), dp(Theme.SP_XL), dp(Theme.SP_XL), dp(Theme.SP_XL));
        Illustration ill = new Illustration(c, art);
        box.addView(ill, lp(dp(200), dp(140)));
        TextView t = text(c, title, Theme.TS_TITLE, Theme.text, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(Theme.SP_L), 0, dp(Theme.SP_S));
        box.addView(t);
        TextView d = text(c, desc, Theme.TS_BODY, Theme.textDim, false);
        d.setGravity(Gravity.CENTER);
        d.setLineSpacing(dpf(2), 1f);
        box.addView(d, lp(Math.min(dp(420), c.getResources().getDisplayMetrics().widthPixels - dp(48)), WRAP));
        if (action != null) {
            TextView b = button(c, action, PRIMARY);
            b.setOnClickListener(click(onAction));
            box.addView(b, lpm(WRAP, WRAP, 0, dp(Theme.SP_XL), 0, 0));
        }
        return box;
    }

    public static View divider(Context c) {
        View v = new View(c);
        v.setBackgroundColor(Theme.line);
        v.setLayoutParams(lp(MATCH, Math.max(1, dp(1) / 2)));
        return v;
    }

    // ---------------------------------------------------------------- dialogs

    public static Sheet dialog(Context c) { return new Sheet(c); }

    public static void toast(Context c, String s) {
        Toast.makeText(c.getApplicationContext(), s, Toast.LENGTH_SHORT).show();
    }

    public static void info(Context c, String title, String msg) {
        dialog(c).setTitle(title).setMessage(msg).setPositiveButton("OK", null).show();
    }

    public static void confirm(Context c, String title, String msg, String ok, final Runnable onOk) {
        dialog(c).setTitle(title).setMessage(msg)
                .setDanger(isDestructive(ok))
                .setPositiveButton(ok, new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { onOk.run(); }
                })
                .setNegativeButton("Cancelar", null).show();
    }

    static boolean isDestructive(String s) {
        String l = s.toLowerCase(java.util.Locale.ROOT);
        return l.startsWith("excluir") || l.startsWith("apagar") || l.startsWith("remover") || l.startsWith("descartar") || l.startsWith("substituir");
    }

    /** Text prompt dialog. */
    public static void prompt(final Context c, String title, String initial, String hint, boolean numeric, final Fn<String> onOk) {
        final EditText e = input(c, initial, hint, numeric, true);
        LinearLayout box = vbox(c);
        box.setPadding(dp(Theme.SP_XL), dp(Theme.SP_XS), dp(Theme.SP_XL), dp(Theme.SP_XS));
        box.addView(e, lp(MATCH, WRAP));
        android.app.Dialog d = dialog(c).setTitle(title).setView(box)
                .setPositiveButton("OK", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface di, int w) { onOk.call(e.getText().toString()); }
                })
                .setNegativeButton("Cancelar", null).create();
        if (d.getWindow() != null) d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        d.show();
        e.requestFocus();
        e.selectAll();
    }

    /** Simple list chooser. */
    public static void choose(final Context c, String title, String[] items, final Fn<Integer> onPick) {
        choose(c, title, items, null, -1, onPick);
    }

    /** List chooser with icons (Icons ids, may be null) and the current choice marked (-1 = none). */
    public static void choose(final Context c, String title, String[] items, int[] icons, int checked, final Fn<Integer> onPick) {
        dialog(c).setTitle(title).setItems(items, icons, new android.content.DialogInterface.OnClickListener() {
            @Override public void onClick(android.content.DialogInterface d, final int which) { onPick.call(which); }
        }).setChecked(checked).setNegativeButton("Cancelar", null).show();
    }

    // ---------------------------------------------------------------- error safety

    /** Runs code and turns any exception into an error dialog instead of crashing the app. */
    public static void safe(Context c, Runnable r) {
        try {
            r.run();
        } catch (Throwable t) {
            Log.e("ChartMaker", "UI action failed", t);
            try {
                info(c, "Algo deu errado", t.getClass().getSimpleName() + (t.getMessage() != null ? ": " + t.getMessage() : ""));
            } catch (Throwable ignored) { }
        }
    }

    public static View.OnClickListener click(final Runnable r) {
        return new View.OnClickListener() {
            @Override public void onClick(View v) { safe(v.getContext(), r); }
        };
    }

    public static double parseNum(String s, double def) {
        if (s == null) return def;
        try { return Double.parseDouble(s.trim().replace(',', '.')); } catch (NumberFormatException e) { return def; }
    }
}
