package com.chartmaker.mobile.ui;

import android.content.Context;
import android.view.View;
import android.view.ViewGroup;

/** Lays children left-to-right, wrapping to new rows. */
public class FlowLayout extends ViewGroup {
    private final int gap;

    public FlowLayout(Context c) { super(c); gap = U.dp(2); }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        int padH = getPaddingLeft() + getPaddingRight(), padV = getPaddingTop() + getPaddingBottom();
        boolean unbounded = MeasureSpec.getMode(wSpec) == MeasureSpec.UNSPECIFIED;
        int maxW = unbounded ? Integer.MAX_VALUE : Math.max(0, MeasureSpec.getSize(wSpec) - padH);
        int x = 0, y = 0, rowH = 0, usedW = 0;
        for (int i = 0; i < getChildCount(); i++) {
            View v = getChildAt(i);
            if (v.getVisibility() == GONE) continue;
            measureChild(v, MeasureSpec.makeMeasureSpec(unbounded ? 0 : maxW, unbounded ? MeasureSpec.UNSPECIFIED : MeasureSpec.AT_MOST),
                    MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED));
            int cw = childW(v), ch = childH(v);
            if (x > 0 && x + cw > maxW) { x = 0; y += rowH + gap; rowH = 0; }
            x += cw + gap;
            usedW = Math.max(usedW, x - gap);
            rowH = Math.max(rowH, ch);
        }
        int w = MeasureSpec.getMode(wSpec) == MeasureSpec.EXACTLY ? MeasureSpec.getSize(wSpec)
                : (unbounded ? usedW + padH : Math.min(usedW + padH, MeasureSpec.getSize(wSpec)));
        setMeasuredDimension(w, resolveSize(y + rowH + padV, hSpec));
    }

    private static int childW(View v) {
        ViewGroup.LayoutParams lp = v.getLayoutParams();
        int m = lp instanceof MarginLayoutParams ? ((MarginLayoutParams) lp).leftMargin + ((MarginLayoutParams) lp).rightMargin : 0;
        return v.getMeasuredWidth() + m;
    }

    private static int childH(View v) {
        ViewGroup.LayoutParams lp = v.getLayoutParams();
        int m = lp instanceof MarginLayoutParams ? ((MarginLayoutParams) lp).topMargin + ((MarginLayoutParams) lp).bottomMargin : 0;
        return v.getMeasuredHeight() + m;
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
        int x0 = getPaddingLeft(), maxW = r - l - getPaddingLeft() - getPaddingRight();
        int x = 0, y = getPaddingTop(), rowH = 0;
        for (int i = 0; i < getChildCount(); i++) {
            View v = getChildAt(i);
            if (v.getVisibility() == GONE) continue;
            int cw = childW(v), ch = childH(v);
            if (x > 0 && x + cw > maxW) { x = 0; y += rowH + gap; rowH = 0; }
            ViewGroup.LayoutParams lp = v.getLayoutParams();
            int ml = 0, mt = 0;
            if (lp instanceof MarginLayoutParams) { ml = ((MarginLayoutParams) lp).leftMargin; mt = ((MarginLayoutParams) lp).topMargin; }
            v.layout(x0 + x + ml, y + mt, x0 + x + ml + v.getMeasuredWidth(), y + mt + v.getMeasuredHeight());
            x += cw + gap;
            rowH = Math.max(rowH, ch);
        }
    }

    @Override
    protected LayoutParams generateDefaultLayoutParams() { return new MarginLayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT); }

    @Override
    protected boolean checkLayoutParams(LayoutParams p) { return true; }
}
