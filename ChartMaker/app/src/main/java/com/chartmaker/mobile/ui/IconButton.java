package com.chartmaker.mobile.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

/** Touch-friendly button: vector icon with optional small label underneath; supports toggled/disabled states. */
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
        tp.setTextSize(U.sp(10.5f));
        minW = label == null ? U.dp(46) : U.dp(56);
        if (label != null) setContentDescription(label);
    }

    public void setIcon(int i) { icon = i; invalidate(); }
    public void setLabel(String l) { label = l; if (l != null) setContentDescription(l); requestLayout(); invalidate(); }
    public void setChecked(boolean c) { if (checked != c) { checked = c; invalidate(); } }
    public boolean isChecked() { return checked; }
    public void setTint(Integer color) { tint = color; invalidate(); }

    @Override public void setEnabled(boolean e) { super.setEnabled(e); invalidate(); }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        int w = minW;
        if (label != null) w = Math.max(w, (int) tp.measureText(label) + U.dp(14));
        int h = label == null ? U.dp(46) : U.dp(54);
        setMeasuredDimension(resolveSize(w, wSpec), resolveSize(h, hSpec));
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (!isEnabled()) return false;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: pressedState = true; invalidate(); break;
            case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL: pressedState = false; invalidate(); break;
            default: break;
        }
        return super.onTouchEvent(e);
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        float pad = U.dp(3);
        r.set(pad, pad, w - pad, h - pad);
        if (checked) {
            bp.setColor(Theme.alpha(Theme.accent, 0.22f));
            c.drawRoundRect(r, U.dp(10), U.dp(10), bp);
        } else if (pressedState) {
            bp.setColor(Theme.alpha(Theme.text, 0.12f));
            c.drawRoundRect(r, U.dp(10), U.dp(10), bp);
        }
        int col = !isEnabled() ? Theme.alpha(Theme.textDim, 0.4f) : (checked ? Theme.accent : (tint != null ? tint : Theme.text));
        if (label == null) {
            Icons.draw(c, icon, w / 2f, h / 2f, U.dp(22), col);
        } else {
            Icons.draw(c, icon, w / 2f, U.dp(19), U.dp(20), col);
            tp.setColor(!isEnabled() ? Theme.alpha(Theme.textDim, 0.4f) : (checked ? Theme.accent : Theme.textDim));
            c.drawText(label, w / 2f, h - U.dp(9), tp);
        }
    }
}
