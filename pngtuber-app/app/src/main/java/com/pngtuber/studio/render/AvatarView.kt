package com.pngtuber.studio.render

import android.content.Context
import android.graphics.Canvas
import android.graphics.Outline
import android.os.SystemClock
import android.util.AttributeSet
import android.view.View
import android.view.ViewOutlineProvider

/** Mostra o avatar animado (prévia ou avatar flutuante). */
class AvatarView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    /** Fundo transparente (usado no avatar flutuante). Definir antes de exibir. */
    var transparentBg = false

    private val renderer by lazy { AvatarRenderer(transparentBg) }

    /** Arredonda os cantos da prévia. */
    fun roundCorners(radiusDp: Float) {
        val r = radiusDp * resources.displayMetrics.density
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, r)
            }
        }
        clipToOutline = true
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (width <= 0 || height <= 0) return
        renderer.draw(canvas, width, height, SystemClock.uptimeMillis())
        postInvalidateOnAnimation()
    }
}
