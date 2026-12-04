package com.chartmaker.mobile.ui;

import android.app.AlertDialog;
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

    public static final int PRIMARY = 0, NORMAL = 1, DANGER = 2, GHOST = 3;

    public static TextView button(Context c, String label, int kind) {
        TextView b = new TextView(c);
        b.setText(label);
        b.setGravity(Gravity.CENTER);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setMinHeight(dp(46));
        b.setMinWidth(dp(64));
        b.setPadding(dp(16), dp(8), dp(16), dp(8));
        b.setClickable(true);
        b.setFocusable(true);
        int bg, fg;
        switch (kind) {
            case PRIMARY: bg = Theme.accent; fg = Theme.accentText; break;
            case DANGER: bg = Theme.alpha(Theme.danger, 0.18f); fg = Theme.danger; break;
            case GHOST: bg = 0x00000000; fg = Theme.accent; break;
            default: bg = Theme.surface2; fg = Theme.text;
        }
        int pressed = kind == GHOST ? Theme.alpha(Theme.accent, 0.15f) : Theme.alpha(Theme.text, 0.2f);
        if (kind != GHOST) pressed = blend(bg, Theme.light ? 0xFF000000 : 0xFFFFFFFF, 0.15f);
        b.setBackground(pressable(bg, pressed, 12));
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
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        e.setBackground(outlined(Theme.surface2, Theme.line, 10));
        e.setPadding(dp(12), dp(10), dp(12), dp(10));
        e.setImeOptions(EditorInfo.IME_ACTION_DONE);
        if (numeric) {
            int t = InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL;
            if (signed) t |= InputType.TYPE_NUMBER_FLAG_SIGNED;
            e.setInputType(t);
        } else {
            e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        }
        e.setMinHeight(dp(46));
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

    /** A labelled form field (label above the given view). */
    public static LinearLayout field(Context c, String label, View input) {
        LinearLayout box = vbox(c);
        TextView t = text(c, label, 13, Theme.textDim, false);
        t.setPadding(dp(2), 0, 0, dp(4));
        box.addView(t);
        box.addView(input, lp(MATCH, WRAP));
        box.setPadding(0, dp(6), 0, dp(8));
        return box;
    }

    public static LinearLayout switchRow(Context c, String title, String desc, boolean value, final Fn<Boolean> onChange) {
        LinearLayout row = hbox(c);
        row.setPadding(dp(4), dp(10), dp(4), dp(10));
        LinearLayout texts = vbox(c);
        texts.addView(text(c, title, 16, Theme.text, false));
        if (desc != null) texts.addView(text(c, desc, 13, Theme.textDim, false));
        row.addView(texts, weight(1));
        final Switch sw = new Switch(c);
        sw.setChecked(value);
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

    public static View divider(Context c) {
        View v = new View(c);
        v.setBackgroundColor(Theme.line);
        v.setLayoutParams(lp(MATCH, Math.max(1, dp(1) / 2)));
        return v;
    }

    // ---------------------------------------------------------------- dialogs

    public static AlertDialog.Builder dialog(Context c) {
        return new AlertDialog.Builder(c, Theme.light ? android.R.style.Theme_Material_Light_Dialog_Alert : android.R.style.Theme_Material_Dialog_Alert);
    }

    public static void toast(Context c, String s) {
        Toast.makeText(c.getApplicationContext(), s, Toast.LENGTH_SHORT).show();
    }

    public static void info(Context c, String title, String msg) {
        dialog(c).setTitle(title).setMessage(msg).setPositiveButton("OK", null).show();
    }

    public static void confirm(Context c, String title, String msg, String ok, final Runnable onOk) {
        dialog(c).setTitle(title).setMessage(msg)
                .setPositiveButton(ok, new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface d, int w) { safe(appContextOr(c), onOk); }
                })
                .setNegativeButton("Cancelar", null).show();
    }

    private static Context appContextOr(Context c) { return c; }

    /** Text prompt dialog. */
    public static void prompt(final Context c, String title, String initial, String hint, boolean numeric, final Fn<String> onOk) {
        final EditText e = input(c, initial, hint, numeric, true);
        LinearLayout box = vbox(c);
        box.setPadding(dp(20), dp(8), dp(20), 0);
        box.addView(e, lp(MATCH, WRAP));
        AlertDialog d = dialog(c).setTitle(title).setView(box)
                .setPositiveButton("OK", new android.content.DialogInterface.OnClickListener() {
                    @Override public void onClick(android.content.DialogInterface di, int w) {
                        final String v = e.getText().toString();
                        safe(c, new Runnable() { @Override public void run() { onOk.call(v); } });
                    }
                })
                .setNegativeButton("Cancelar", null).create();
        if (d.getWindow() != null) d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        d.show();
        e.requestFocus();
        e.selectAll();
    }

    /** Simple list chooser. */
    public static void choose(final Context c, String title, String[] items, final Fn<Integer> onPick) {
        dialog(c).setTitle(title).setItems(items, new android.content.DialogInterface.OnClickListener() {
            @Override public void onClick(android.content.DialogInterface d, final int which) {
                safe(c, new Runnable() { @Override public void run() { onPick.call(which); } });
            }
        }).setNegativeButton("Cancelar", null).show();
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
