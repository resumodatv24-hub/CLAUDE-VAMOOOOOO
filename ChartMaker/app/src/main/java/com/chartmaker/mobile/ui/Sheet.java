package com.chartmaker.mobile.ui;

import android.app.Dialog;
import android.content.Context;
import android.content.DialogInterface;
import android.graphics.drawable.ColorDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * The app's dialog: a rounded card with title, message or custom content, an optional list and up to three
 * buttons, opening with a short scale/fade. Its builder mirrors AlertDialog.Builder so screens read the same.
 */
public final class Sheet {
    private final Context c;
    private CharSequence title, message;
    private View content;
    private CharSequence[] items;
    private int[] itemIcons;
    private int checkedItem = -1;
    private DialogInterface.OnClickListener itemListener;
    private CharSequence posText, negText, neuText;
    private DialogInterface.OnClickListener pos, neg, neu;
    private boolean cancelable = true, danger, wide;
    private DialogInterface.OnDismissListener onDismiss;

    public Sheet(Context c) { this.c = c; }

    public Sheet setTitle(CharSequence t) { title = t; return this; }
    public Sheet setMessage(CharSequence m) { message = m; return this; }
    public Sheet setView(View v) { content = v; return this; }
    public Sheet setItems(CharSequence[] it, DialogInterface.OnClickListener l) { items = it; itemListener = l; return this; }
    /** List with one vector icon per item (Icons ids; 0 = none). */
    public Sheet setItems(CharSequence[] it, int[] icons, DialogInterface.OnClickListener l) { items = it; itemIcons = icons; itemListener = l; return this; }
    /** Marks one list item as the current choice. */
    public Sheet setChecked(int i) { checkedItem = i; return this; }
    public Sheet setPositiveButton(CharSequence t, DialogInterface.OnClickListener l) { posText = t; pos = l; return this; }
    public Sheet setNegativeButton(CharSequence t, DialogInterface.OnClickListener l) { negText = t; neg = l; return this; }
    public Sheet setNeutralButton(CharSequence t, DialogInterface.OnClickListener l) { neuText = t; neu = l; return this; }
    public Sheet setCancelable(boolean b) { cancelable = b; return this; }
    /** Shows the positive button in the danger color (destructive actions). */
    public Sheet setDanger(boolean b) { danger = b; return this; }
    /** Allows a wider card (forms). */
    public Sheet setWide(boolean b) { wide = b; return this; }
    public Sheet setOnDismissListener(DialogInterface.OnDismissListener l) { onDismiss = l; return this; }

    public Dialog show() {
        Dialog d = create();
        d.show();
        return d;
    }

    public Dialog create() {
        final Dialog d = new Dialog(c);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setCancelable(cancelable);
        d.setCanceledOnTouchOutside(cancelable);
        if (onDismiss != null) d.setOnDismissListener(onDismiss);

        final LinearLayout card = U.vbox(c);
        card.setBackground(U.outlined(Theme.surface3, Theme.alpha(Theme.line, 0.9f), Theme.R_XL));
        card.setElevation(U.dpf(12));
        int padH = U.dp(Theme.SP_XL);
        card.setPadding(0, U.dp(Theme.SP_XL - 2), 0, U.dp(Theme.SP_S));

        if (title != null) {
            TextView t = U.text(c, title.toString(), Theme.TS_TITLE, Theme.text, true);
            t.setPadding(padH, 0, padH, U.dp(Theme.SP_S));
            card.addView(t);
        }
        LinearLayout body = U.vbox(c);
        if (message != null) {
            TextView m = U.text(c, message.toString(), Theme.TS_BODY, Theme.textDim, false);
            m.setLineSpacing(U.dpf(2), 1f);
            m.setPadding(padH, 0, padH, U.dp(Theme.SP_S));
            m.setTextIsSelectable(false);
            body.addView(m);
        }
        if (content != null) {
            if (content.getParent() instanceof ViewGroup) ((ViewGroup) content.getParent()).removeView(content);
            body.addView(content, U.lp(U.MATCH, U.WRAP));
        }
        if (items != null) {
            for (int i = 0; i < items.length; i++) {
                final int which = i;
                LinearLayout row = U.hbox(c);
                row.setMinimumHeight(U.dp(Theme.TOUCH + 4));
                row.setPadding(padH, U.dp(6), padH, U.dp(6));
                row.setBackground(U.pressable(0x00000000, Theme.alpha(Theme.text, 0.08f), 0));
                row.setClickable(true);
                int icon = itemIcons != null && i < itemIcons.length ? itemIcons[i] : 0;
                boolean checked = i == checkedItem;
                if (icon != 0) {
                    IconView iv = new IconView(c, icon, checked ? Theme.accent : Theme.textDim, 22);
                    row.addView(iv, U.lpm(U.dp(26), U.dp(26), 0, 0, U.dp(Theme.SP_L), 0));
                }
                TextView tv = U.text(c, items[i].toString(), Theme.TS_LARGE - 0.5f, checked ? Theme.accent : Theme.text, checked);
                row.addView(tv, U.weight(1));
                if (checked) row.addView(new IconView(c, Icons.CHECK, Theme.accent, 20), U.lp(U.dp(24), U.dp(24)));
                row.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) {
                        d.dismiss();
                        if (itemListener != null) U.safe(c, new Runnable() { @Override public void run() { itemListener.onClick(d, which); } });
                    }
                });
                body.addView(row, U.lp(U.MATCH, U.WRAP));
            }
        }
        int screenW = c.getResources().getDisplayMetrics().widthPixels;
        int screenH = c.getResources().getDisplayMetrics().heightPixels;
        MaxScroll sv = new MaxScroll(c, (int) (screenH * 0.86f) - U.dp(170));
        sv.setVerticalScrollBarEnabled(false);
        sv.addView(body);
        card.addView(sv, U.lp(U.MATCH, U.WRAP));

        if (posText != null || negText != null || neuText != null) {
            LinearLayout buttons = U.hbox(c);
            buttons.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
            buttons.setPadding(U.dp(Theme.SP_M), U.dp(Theme.SP_S), U.dp(Theme.SP_M), U.dp(Theme.SP_XS));
            if (neuText != null) {
                buttons.addView(button(d, neuText, U.GHOST, neu, DialogInterface.BUTTON_NEUTRAL));
                View sp = new View(c);
                buttons.addView(sp, new LinearLayout.LayoutParams(0, 1, 1f));
            }
            if (negText != null) buttons.addView(button(d, negText, U.GHOST, neg, DialogInterface.BUTTON_NEGATIVE));
            if (posText != null) buttons.addView(button(d, posText, danger ? U.DANGER_SOLID : U.PRIMARY, pos, DialogInterface.BUTTON_POSITIVE),
                    U.lpm(U.WRAP, U.WRAP, U.dp(Theme.SP_XS), 0, 0, 0));
            card.addView(buttons, U.lp(U.MATCH, U.WRAP));
        } else if (items == null) {
            card.setPadding(0, card.getPaddingTop(), 0, U.dp(Theme.SP_L));
        }

        FrameLayout frame = new FrameLayout(c);
        int maxW = U.dp(wide ? 560 : 440);
        int w = Math.min(maxW, screenW - U.dp(Theme.SP_XL * 2 - 8));
        frame.addView(card, new FrameLayout.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        frame.setPadding(0, U.dp(Theme.SP_XL), 0, U.dp(Theme.SP_XL));
        d.setContentView(frame);

        Window win = d.getWindow();
        if (win != null) {
            win.setBackgroundDrawable(new ColorDrawable(0x00000000));
            win.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            win.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            win.setDimAmount(Theme.light ? 0.4f : 0.6f);
            win.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        // open animation
        card.setAlpha(0f);
        card.setScaleX(0.94f);
        card.setScaleY(0.94f);
        d.setOnShowListener(new DialogInterface.OnShowListener() {
            @Override public void onShow(DialogInterface di) {
                card.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(Theme.ANIM).setInterpolator(new DecelerateInterpolator(2f)).start();
            }
        });
        return d;
    }

    private TextView button(final Dialog d, CharSequence text, int kind, final DialogInterface.OnClickListener l, final int which) {
        TextView b = U.button(c, text.toString(), kind);
        b.setMinWidth(U.dp(72));
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                if (l != null) U.safe(c, new Runnable() { @Override public void run() { l.onClick(d, which); } });
            }
        });
        return b;
    }

    // ---------------------------------------------------------------- busy indicator

    /** A non-cancelable "working…" card (replaces the deprecated ProgressDialog). */
    public static Dialog progress(Context c, String message) {
        LinearLayout row = U.hbox(c);
        row.setPadding(U.dp(Theme.SP_XL), U.dp(Theme.SP_XS), U.dp(Theme.SP_XL), U.dp(Theme.SP_S));
        ProgressBar pb = new ProgressBar(c);
        pb.setIndeterminate(true);
        if (android.os.Build.VERSION.SDK_INT >= 21) pb.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(Theme.accent));
        row.addView(pb, U.lp(U.dp(40), U.dp(40)));
        TextView t = U.text(c, message, Theme.TS_BODY, Theme.text, false);
        t.setPadding(U.dp(Theme.SP_L), 0, 0, 0);
        row.addView(t, U.weight(1));
        return new Sheet(c).setView(row).setCancelable(false).create();
    }

    /** ScrollView that never grows taller than maxH (long dialogs scroll inside the card). */
    static final class MaxScroll extends ScrollView {
        private final int maxH;
        MaxScroll(Context c, int maxH) { super(c); this.maxH = Math.max(U.dp(120), maxH); setVerticalScrollBarEnabled(false); }
        @Override protected void onMeasure(int w, int h) {
            super.onMeasure(w, MeasureSpec.makeMeasureSpec(maxH, MeasureSpec.AT_MOST));
        }
    }

    /** Small view that draws one vector icon. */
    public static final class IconView extends View {
        private final int icon, color;
        private final float sizeDp;
        public IconView(Context c, int icon, int color, float sizeDp) { super(c); this.icon = icon; this.color = color; this.sizeDp = sizeDp; }
        @Override protected void onDraw(android.graphics.Canvas cv) { Icons.draw(cv, icon, getWidth() / 2f, getHeight() / 2f, U.dpf(sizeDp), color); }
    }
}
