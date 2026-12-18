package com.pngtuber.studio.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import com.pngtuber.studio.engine.Engine

/** Barrinha com o volume do microfone e uma marca no volume mínimo para falar. */
class MicMeterView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x55FFFFFF }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val mark = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFFFFFFF.toInt() }
    private val r = RectF()

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val rad = h / 2
        r.set(0f, 0f, w, h)
        canvas.drawRoundRect(r, rad, rad, bg)

        val s = Engine.settings
        val lvl = Engine.state.level
        fill.color = when {
            Engine.muted -> 0xFF777777.toInt()
            lvl >= s.shoutLevel -> 0xFFFF4D6D.toInt()
            lvl >= s.threshold -> 0xFF4ADE80.toInt()
            else -> 0xFFFBBF24.toInt()
        }
        if (lvl > 0f) {
            r.set(0f, 0f, (w * lvl).coerceAtLeast(h), h)
            canvas.drawRoundRect(r, rad, rad, fill)
        }
        val mx = w * s.threshold
        canvas.drawRect(mx - 1.5f * resources.displayMetrics.density, -2f,
            mx + 1.5f * resources.displayMetrics.density, h + 2f, mark)
        postInvalidateOnAnimation()
    }
}
