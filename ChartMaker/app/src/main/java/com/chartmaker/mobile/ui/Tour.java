package com.chartmaker.mobile.ui;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Interactive tutorial overlay: dims the screen except a "hole" around a real button or area, shows a balloon
 * pointing at it, and lets touches inside the hole reach the app, so the user does the real action. The screen
 * that owns the tour advances it when the action happens ({@link #next}) — or with "Próximo" for read-only steps.
 */
public final class Tour extends FrameLayout {

    public interface Callbacks { void onStepShown(int index); void onFinished(boolean skipped); }

    /** One step: text, the view to point at (null = no hole) and an optional area inside it. */
    public static final class Step {
        final String title, body;
        final View target;
        final Rect area;
        final boolean needsAction;
        public Step(String title, String body, View target, Rect area, boolean needsAction) {
            this.title = title; this.body = body; this.target = target; this.area = area; this.needsAction = needsAction;
        }
    }

    private final Activity act;
    private final Step[] steps;
    private final Callbacks cb;
    private int index = -1;
    private final RectF hole = new RectF();
    private boolean hasHole;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final LinearLayout card;
    private final TextView title, body, counter;
    private final TextView nextBtn, hint;
    private final int[] loc = new int[2], myLoc = new int[2];
    private final ViewTreeObserver.OnGlobalLayoutListener relayout = new ViewTreeObserver.OnGlobalLayoutListener() {
        @Override public void onGlobalLayout() { if (computeHole()) requestLayout(); }
    };

    private Tour(Activity a, Step[] steps, Callbacks cb) {
        super(a);
        this.act = a;
        this.steps = steps;
        this.cb = cb;
        setWillNotDraw(false);
        setClickable(false);
        card = U.vbox(a);
        card.setBackground(U.outlined(Theme.surface3, Theme.alpha(Theme.accent, 0.6f), Theme.R_L));
        card.setElevation(U.dpf(10));
        card.setPadding(U.dp(Theme.SP_L), U.dp(Theme.SP_M), U.dp(Theme.SP_L), U.dp(Theme.SP_S));
        counter = U.text(a, "", Theme.TS_CAPTION, Theme.accent, true);
        title = U.text(a, "", Theme.TS_LARGE, Theme.text, true);
        title.setPadding(0, U.dp(2), 0, U.dp(Theme.SP_XS));
        body = U.text(a, "", Theme.TS_BODY - 0.5f, Theme.textDim, false);
        body.setLineSpacing(U.dpf(1.5f), 1f);
        card.addView(counter);
        card.addView(title);
        card.addView(body);
        LinearLayout row = U.hbox(a);
        row.setPadding(0, U.dp(Theme.SP_XS), 0, 0);
        TextView skip = U.button(a, "Pular tutorial", U.GHOST);
        skip.setPadding(U.dp(Theme.SP_S), 0, U.dp(Theme.SP_S), 0);
        skip.setOnClickListener(U.click(new Runnable() { @Override public void run() { finish(true); } }));
        row.addView(skip);
        row.addView(U.spacer(a));
        hint = U.text(a, "Faça isso para continuar", Theme.TS_CAPTION, Theme.textFaint, false);
        row.addView(hint);
        nextBtn = U.button(a, "Próximo", U.PRIMARY);
        nextBtn.setOnClickListener(U.click(new Runnable() { @Override public void run() { next(); } }));
        row.addView(nextBtn);
        card.addView(row, U.lp(U.MATCH, U.WRAP));
        addView(card, new FrameLayout.LayoutParams(U.WRAP, U.WRAP));
    }

    /** Shows the tour on top of the activity, starting at step {@code from}. */
    public static Tour start(Activity a, Step[] steps, int from, Callbacks cb) {
        Tour t = new Tour(a, steps, cb);
        ViewGroup content = a.findViewById(android.R.id.content);
        content.addView(t, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        t.getViewTreeObserver().addOnGlobalLayoutListener(t.relayout);
        t.show(Math.max(0, Math.min(steps.length - 1, from)));
        return t;
    }

    public int index() { return index; }
    public boolean isActive() { return getParent() != null; }

    /** Advances to the next step (or finishes after the last). */
    public void next() {
        if (index + 1 >= steps.length) finish(false);
        else show(index + 1);
    }

    private void show(int i) {
        index = i;
        Step s = steps[i];
        counter.setText("TUTORIAL · " + (i + 1) + " DE " + steps.length);
        title.setText(s.title);
        body.setText(s.body);
        nextBtn.setVisibility(s.needsAction ? GONE : VISIBLE);
        nextBtn.setText(i == steps.length - 1 ? "Concluir" : "Próximo");
        hint.setVisibility(s.needsAction ? VISIBLE : GONE);
        computeHole();
        requestLayout();
        card.setAlpha(0f);
        card.setTranslationY(U.dpf(8));
        card.animate().alpha(1f).translationY(0).setDuration(Theme.ANIM).start();
        invalidate();
        if (cb != null) cb.onStepShown(i);
    }

    public void finish(boolean skipped) {
        getViewTreeObserver().removeOnGlobalLayoutListener(relayout);
        if (getParent() instanceof ViewGroup) ((ViewGroup) getParent()).removeView(this);
        if (cb != null) cb.onFinished(skipped);
    }

    /** Removes the overlay without finishing: the owner shows it again later from the saved step. */
    public void detach() {
        getViewTreeObserver().removeOnGlobalLayoutListener(relayout);
        if (getParent() instanceof ViewGroup) ((ViewGroup) getParent()).removeView(this);
    }

    /** Recomputes the hole from the target's position; true when it changed. */
    private boolean computeHole() {
        if (index < 0) return false;
        Step s = steps[index];
        float l = 0, t = 0, r = 0, b = 0;
        boolean has = s.target != null && s.target.isShown() && s.target.getWidth() > 0;
        if (has) {
            s.target.getLocationInWindow(loc);
            getLocationInWindow(myLoc);
            float x = loc[0] - myLoc[0], y = loc[1] - myLoc[1];
            if (s.area != null) { l = x + s.area.left; t = y + s.area.top; r = x + s.area.right; b = y + s.area.bottom; }
            else { l = x; t = y; r = x + s.target.getWidth(); b = y + s.target.getHeight(); }
            float pad = U.dpf(4);
            l -= pad; t -= pad; r += pad; b += pad;
        }
        boolean changed = has != hasHole || hole.left != l || hole.top != t || hole.right != r || hole.bottom != b;
        hasHole = has;
        hole.set(l, t, r, b);
        return changed;
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
        super.onLayout(changed, l, t, r, b);
        computeHole();
        int w = r - l, h = b - t;
        int cw = Math.min(w - U.dp(Theme.SP_L * 2), U.dp(420));
        card.measure(MeasureSpec.makeMeasureSpec(cw, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(h, MeasureSpec.AT_MOST));
        int ch = card.getMeasuredHeight();
        int x = (w - cw) / 2, y;
        float gap = U.dpf(14);
        if (!hasHole) y = (h - ch) / 2;
        else if (hole.bottom + gap + ch < h - U.dp(8)) y = (int) (hole.bottom + gap);           // below the target
        else if (hole.top - gap - ch > U.dp(8)) y = (int) (hole.top - gap - ch);                // above
        else y = (int) Math.max(U.dp(8), Math.min(h - ch - U.dp(8), hole.centerY() < h / 2f ? h - ch - U.dp(16) : U.dp(16)));
        card.layout(x, y, x + cw, y + ch);
    }

    @Override
    protected void onDraw(Canvas c) {
        // the target can move without a layout pass (screen slide-in animation, scrolling): follow it
        if (computeHole()) requestLayout();
        int w = getWidth(), h = getHeight();
        p.setStyle(Paint.Style.FILL);
        p.setColor(Theme.light ? 0x8C000000 : 0xA6000000);
        path.reset();
        path.setFillType(Path.FillType.EVEN_ODD);
        path.addRect(0, 0, w, h, Path.Direction.CW);
        float rad = U.dpf(Theme.R_M);
        if (hasHole) path.addRoundRect(hole, rad, rad, Path.Direction.CW);
        c.drawPath(path, p);
        if (hasHole) {
            float ph = (android.os.SystemClock.uptimeMillis() % 1400) / 1400f;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(U.dpf(2));
            p.setColor(Theme.accent);
            c.drawRoundRect(hole, rad, rad, p);
            float grow = U.dpf(10) * ph;
            p.setColor(Theme.alpha(Theme.accent, 0.6f * (1 - ph)));
            c.drawRoundRect(hole.left - grow, hole.top - grow, hole.right + grow, hole.bottom + grow, rad + grow, rad + grow, p);
            // pointer from the balloon to the hole
            p.setStyle(Paint.Style.FILL);
            p.setColor(Theme.alpha(Theme.accent, 0.9f));
            float cx = Math.max(card.getLeft() + U.dpf(24), Math.min(card.getRight() - U.dpf(24), hole.centerX()));
            path.reset();
            path.setFillType(Path.FillType.WINDING);
            if (card.getTop() >= hole.bottom) {
                path.moveTo(cx, hole.bottom + U.dpf(3)); path.lineTo(cx - U.dpf(9), card.getTop()); path.lineTo(cx + U.dpf(9), card.getTop());
            } else if (card.getBottom() <= hole.top) {
                path.moveTo(cx, hole.top - U.dpf(3)); path.lineTo(cx - U.dpf(9), card.getBottom()); path.lineTo(cx + U.dpf(9), card.getBottom());
            }
            path.close();
            c.drawPath(path, p);
            postInvalidateOnAnimation();
        }
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        float x = e.getX(), y = e.getY();
        boolean inCard = x >= card.getLeft() && x < card.getRight() && y >= card.getTop() && y < card.getBottom();
        if (inCard) { super.dispatchTouchEvent(e); return true; } // the balloon never lets touches fall through
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN && hasHole && hole.contains(x, y)) return false; // goes to the app
        return true; // everything else is blocked while the tour is open
    }

}
