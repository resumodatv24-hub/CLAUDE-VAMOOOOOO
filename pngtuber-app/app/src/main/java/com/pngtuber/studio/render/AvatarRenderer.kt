package com.pngtuber.studio.render

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.Rect
import android.graphics.RectF
import com.pngtuber.studio.data.Expression
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Settings
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * Desenha um quadro do avatar. Usado tanto pela tela (preview) quanto pelo
 * gravador de vídeo, então o vídeo fica igual ao que se vê.
 */
class AvatarRenderer(private val transparent: Boolean) {

    private val bmpPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val dimPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
        colorFilter = PorterDuffColorFilter(0x66000000, PorterDuff.Mode.SRC_ATOP)
    }
    private val placeholderStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        color = 0xAAFFFFFF.toInt()
        pathEffect = DashPathEffect(floatArrayOf(24f, 16f), 0f)
    }
    private val placeholderText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.CENTER
    }
    private val chipBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x99000000.toInt() }
    private val chipActive = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF8B5CF6.toInt() }
    private val chipText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.CENTER
        isFakeBoldText = true
    }
    private val dst = RectF()
    private val src = Rect()

    fun draw(c: Canvas, w: Int, h: Int, now: Long, drawExpressionBar: Boolean) {
        val s = Engine.settings
        val st = Engine.state
        if (!transparent) drawBackground(c, w, h, s)

        val list = Engine.repo.expressions
        if (list.isEmpty()) return
        val idx = st.exprIndex.coerceIn(0, list.size - 1)
        val e = list[idx]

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

        val base = min(w, h) * s.scale
        var bw = base
        var bh = base
        if (bmp != null && bmp.height > 0) {
            val ar = bmp.width.toFloat() / bmp.height
            if (ar >= 1f) bh = base / ar else bw = base * ar
        }

        val cx = w / 2f + s.offsetX * w
        val feetY = h / 2f + bh / 2f + s.offsetY * h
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
            drawPlaceholder(c, dst)
        }
        c.restore()

        if (drawExpressionBar) drawBar(c, w, h, list, idx)
    }

    private fun drawBackground(c: Canvas, w: Int, h: Int, s: Settings) {
        if (s.bgType == "image") {
            val bg = s.bgImage?.let { Engine.images.get(it) }
            if (bg != null) {
                drawCenterCrop(c, bg, w, h)
                return
            }
        }
        c.drawColor(bgColor(s))
    }

    private fun drawCenterCrop(c: Canvas, bmp: Bitmap, w: Int, h: Int) {
        val viewAr = w.toFloat() / h
        val bmpAr = bmp.width.toFloat() / bmp.height
        if (bmpAr > viewAr) {
            val cw = (bmp.height * viewAr).toInt()
            val x = (bmp.width - cw) / 2
            src.set(x, 0, x + cw, bmp.height)
        } else {
            val ch = (bmp.width / viewAr).toInt()
            val y = (bmp.height - ch) / 2
            src.set(0, y, bmp.width, y + ch)
        }
        dst.set(0f, 0f, w.toFloat(), h.toFloat())
        c.drawBitmap(bmp, src, dst, bmpPaint)
    }

    private fun drawPlaceholder(c: Canvas, r: RectF) {
        placeholderStroke.strokeWidth = r.width() * 0.012f
        val pad = r.width() * 0.08f
        c.drawRoundRect(r.left + pad, r.top + pad, r.right - pad, r.bottom - pad,
            r.width() * 0.08f, r.width() * 0.08f, placeholderStroke)
        placeholderText.textSize = r.width() * 0.07f
        c.drawText("Sem imagem", r.centerX(), r.centerY(), placeholderText)
    }

    /** Desenha os botões de expressão dentro do vídeo (quando a opção de ocultar está desligada). */
    private fun drawBar(c: Canvas, w: Int, h: Int, list: List<Expression>, active: Int) {
        val unit = min(w, h) / 18f
        chipText.textSize = unit * 0.9f
        val padX = unit * 0.8f
        val chipH = unit * 2f
        val gap = unit * 0.5f
        val maxW = w - unit * 2
        val widths = list.map { (chipText.measureText(it.label()) + padX * 2).coerceAtMost(maxW) }

        // Quebra os botões em linhas, como na tela
        val rows = mutableListOf<MutableList<Int>>(mutableListOf())
        var rowW = 0f
        widths.forEachIndexed { i, cw ->
            val need = if (rows.last().isEmpty()) cw else rowW + gap + cw
            if (need > maxW && rows.last().isNotEmpty()) {
                rows += mutableListOf(i)
                rowW = cw
            } else {
                rows.last() += i
                rowW = need
            }
        }

        val ty = chipH / 2 - (chipText.descent() + chipText.ascent()) / 2
        var y = h - unit * 1.5f - rows.size * chipH - (rows.size - 1) * gap
        for (row in rows) {
            val total = row.sumOf { widths[it].toDouble() }.toFloat() + gap * (row.size - 1)
            var x = (w - total) / 2f
            for (i in row) {
                val cw = widths[i]
                dst.set(x, y, x + cw, y + chipH)
                c.drawRoundRect(dst, chipH / 2, chipH / 2, if (i == active) chipActive else chipBg)
                c.drawText(list[i].label(), x + cw / 2, y + ty, chipText)
                x += cw + gap
            }
            y += chipH + gap
        }
    }

    companion object {
        fun bgColor(s: Settings): Int = when (s.bgType) {
            "green" -> 0xFF00B140.toInt()
            "blue" -> 0xFF0047BB.toInt()
            "magenta" -> 0xFFFF00FF.toInt()
            "black" -> Color.BLACK
            "white" -> Color.WHITE
            "gray" -> 0xFF2B2B33.toInt()
            "pink" -> 0xFFFFC2D9.toInt()
            else -> s.bgColor
        }
    }
}
