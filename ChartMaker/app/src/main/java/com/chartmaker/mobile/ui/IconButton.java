package com.chartmaker.mobile.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

/**
 * Touch-friendly button (at least 48dp): vector icon with optional small label underneath; supports toggled and
 * disabled states. Holding it shows a tooltip with its description (Android's native tooltip).
 */
public class IconButton extends View {
    private int icon;
    private String label;
    private boolean checked, pressedState;
    private final Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint bp = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private Integer tint = null;
    private final int minW;

    public IconButton(Context c, int icon, String label) {
        super(c);
        this.icon = icon;
        this.label = label;
        setClickable(true);
        setFocusable(true);
        tp.setTextAlign(Paint.Align.CENTER);
        tp.setTextSize(U.sp(11));
        minW = label == null ? U.dp(Theme.TOUCH) : U.dp(58);
        if (label != null) setContentDescription(label);
    }

    @Override
    public void setContentDescription(CharSequence d) {
        super.setContentDescription(d);
        setTooltipText(d); // long press shows the name of the button
    }

    public void setIcon(int i) { icon = i; invalidate(); }
    public void setLabel(String l) { label = l; if (l != null) setContentDescription(l); requestLayout(); invalidate(); }
    public String getLabel() { return label; }
    public void setChecked(boolean c) { if (checked != c) { checked = c; invalidate(); } }
    public boolean isChecked() { return checked; }
    public void setTint(Integer color) { tint = color; invalidate(); }

    @Override public void setEnabled(boolean e) { super.setEnabled(e); invalidate(); }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        int w = minW;
        if (label != null) w = Math.max(w, (int) tp.measureText(label) + U.dp(14));
        int h = label == null ? U.dp(Theme.TOUCH) : U.dp(58);
        setMeasuredDimension(resolveSize(w, wSpec), resolveSize(h, hSpec));
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (!isEnabled()) return false;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: pressedState = true; animate().scaleX(0.92f).scaleY(0.92f).setDuration(80).start(); invalidate(); break;
            case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL: pressedState = false; animate().scaleX(1f).scaleY(1f).setDuration(Theme.ANIM_FAST).start(); invalidate(); break;
            default: break;
        }
        return super.onTouchEvent(e);
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        float pad = U.dp(3);
        r.set(pad, pad, w - pad, h - pad);
        float rad = U.dpf(Theme.R_M);
        if (checked) {
            bp.setColor(Theme.accentSoft);
            c.drawRoundRect(r, rad, rad, bp);
        } else if (pressedState) {
            bp.setColor(Theme.alpha(Theme.text, 0.1f));
            c.drawRoundRect(r, rad, rad, bp);
        }
        int col = !isEnabled() ? Theme.alpha(Theme.textDim, 0.4f) : (checked ? Theme.accent : (tint != null ? tint : Theme.text));
        if (label == null) {
            Icons.draw(c, icon, w / 2f, h / 2f, U.dp(22), col);
        } else {
            Icons.draw(c, icon, w / 2f, U.dp(21), U.dp(21), col);
            tp.setColor(!isEnabled() ? Theme.alpha(Theme.textDim, 0.4f) : (checked ? Theme.accent : Theme.textDim));
            tp.setFakeBoldText(checked);
            c.drawText(label, w / 2f, h - U.dp(9), tp);
        }
    }
}
