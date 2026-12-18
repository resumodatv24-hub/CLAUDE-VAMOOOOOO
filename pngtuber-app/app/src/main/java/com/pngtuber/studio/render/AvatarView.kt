package com.pngtuber.studio.render

import android.content.Context
import android.graphics.Canvas
import android.os.SystemClock
import android.util.AttributeSet
import android.view.View

/**
 * Mostra o avatar animado. Quando [frameAspect] > 0, desenha só dentro de um
 * retângulo com a proporção do vídeo (o resto fica escuro), igual ao vídeo final.
 */
class AvatarView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    /** Fundo transparente (usado no avatar flutuante). Definir antes de exibir. */
    var transparentBg = false

    var frameAspect = 0f
        set(value) {
            field = value
            invalidate()
        }

    private val renderer by lazy { AvatarRenderer(transparentBg) }

    /** Arredonda os cantos da prévia. */
    fun roundCorners(radiusDp: Float) {
        val r = radiusDp * resources.displayMetrics.density
        outlineProvider = object : android.view.ViewOutlineProvider() {
            override fun getOutline(view: View, outline: android.graphics.Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, r)
            }
        }
        clipToOutline = true
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val vw = width
        val vh = height
        if (vw <= 0 || vh <= 0) return
        val now = SystemClock.uptimeMillis()
        if (frameAspect > 0f) {
            var fw = vw.toFloat()
            var fh = fw / frameAspect
            if (fh > vh) {
                fh = vh.toFloat()
                fw = fh * frameAspect
            }
            val left = (vw - fw) / 2f
            val top = (vh - fh) / 2f
            canvas.save()
            canvas.translate(left, top)
            canvas.clipRect(0f, 0f, fw, fh)
            renderer.draw(canvas, fw.toInt(), fh.toInt(), now, false)
            canvas.restore()
        } else {
            renderer.draw(canvas, vw, vh, now, false)
        }
        postInvalidateOnAnimation()
    }
}
