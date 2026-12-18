package com.pngtuber.studio.render

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.RectF
import com.pngtuber.studio.engine.Engine
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * Desenha um quadro do avatar.
 * - Prévia (transparent = false): fundo escuro, avatar centralizado.
 * - Avatar flutuante (transparent = true): sem fundo, avatar "em pé" no rodapé da janela,
 *   com espaço em cima para o pulinho não ser cortado.
 */
class AvatarRenderer(private val transparent: Boolean) {

    companion object {
        const val PREVIEW_BG = 0xFF2A1B4D.toInt()
    }

    private val bmpPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val dimPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
        colorFilter = PorterDuffColorFilter(0x66000000, PorterDuff.Mode.SRC_ATOP)
    }
    private val placeholderFill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x55000000 }
    private val placeholderStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        color = 0xCCFFFFFF.toInt()
        pathEffect = DashPathEffect(floatArrayOf(24f, 16f), 0f)
    }
    private val placeholderText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.CENTER
        isFakeBoldText = true
    }
    private val dst = RectF()

    fun draw(c: Canvas, w: Int, h: Int, now: Long) {
        val s = Engine.settings
        val st = Engine.state
        if (!transparent) c.drawColor(PREVIEW_BG)

        val list = Engine.repo.expressions
        if (list.isEmpty()) return
        val e = list[st.exprIndex.coerceIn(0, list.size - 1)]

        val talking = st.isTalking(now)
        val canBlink = e.blink != null || (talking && e.blinkTalk != null)
        val blinking = s.blink && canBlink && st.isBlinking(now)
        val name = when {
            blinking && talking -> e.blinkTalk ?: e.talk ?: e.idle
            blinking -> e.blink ?: e.idle
            talking -> e.talk ?: e.idle
            else -> e.idle
        }
        val bmp = name?.let { Engine.images.get(it) }

        // Tamanho: na janela flutuante sobra espaço em cima para o pulinho e o "pop".
        val scale = if (transparent) 0.96f / (1f + s.bounceHeight + 0.08f) else 0.78f
        val base = min(w, h) * scale
        var bw = base
        var bh = base
        if (bmp != null && bmp.height > 0) {
            val ar = bmp.width.toFloat() / bmp.height
            if (ar >= 1f) bh = base / ar else bw = base * ar
        }
        val cx = w / 2f
        val feetY = if (transparent) h * 0.99f else h / 2f + bh / 2f

        var dx = 0f
        var dy = 0f
        var sx = 1f
        var sy = 1f

        // Pulinho ao começar a falar (com uma leve esticada)
        val hp = st.hopProgress(now, s, talking)
        if (hp >= 0f) {
            val k = sin(PI * hp).toFloat()
            dy -= s.bounceHeight * bh * k
            sy += 0.05f * k
            sx -= 0.035f * k
        }
        // Respiração quando está calado
        if (s.breathing && !talking) {
            val b = sin(2 * PI * (now % 3200) / 3200.0).toFloat()
            sy += 0.012f * b
            sx -= 0.006f * b
        }
        // "Pop" ao trocar de expressão
        if (s.exprPop) {
            val p = (now - st.exprChangedAt) / 220f
            if (p in 0f..1f) {
                val k = sin(PI * p).toFloat() * 0.07f
                sx += k; sy += k
            }
        }
        // Tremidinha quando grita
        if (s.shake && talking && st.shouting) {
            dx += sin(now / 18.0).toFloat() * 0.02f * bw
            dy += cos(now / 23.0).toFloat() * 0.012f * bh
        }

        c.save()
        c.translate(cx + dx, feetY + dy)
        c.scale(if (s.mirror) -sx else sx, sy)
        dst.set(-bw / 2f, -bh, bw / 2f, 0f)
        if (bmp != null) {
            c.drawBitmap(bmp, null, dst, if (s.dimIdle && !talking) dimPaint else bmpPaint)
        } else {
            if (s.mirror) c.scale(-1f, 1f)
            drawPlaceholder(c, dst)
        }
        c.restore()
    }

    private fun drawPlaceholder(c: Canvas, r: RectF) {
        val pad = r.width() * 0.06f
        val rr = r.width() * 0.08f
        c.drawRoundRect(r.left + pad, r.top + pad, r.right - pad, r.bottom - pad, rr, rr, placeholderFill)
        placeholderStroke.strokeWidth = r.width() * 0.012f
        c.drawRoundRect(r.left + pad, r.top + pad, r.right - pad, r.bottom - pad, rr, rr, placeholderStroke)
        placeholderText.textSize = r.width() * 0.075f
        val y = r.centerY()
        c.drawText("Sem imagem", r.centerX(), y - placeholderText.textSize * 0.2f, placeholderText)
        placeholderText.textSize = r.width() * 0.05f
        c.drawText("adicione em Avatar e expressões", r.centerX(), y + placeholderText.textSize * 1.4f, placeholderText)
    }
}
