package com.pngtuber.studio.ui

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable

/** Fundo xadrez para mostrar a transparência das imagens. */
class CheckerDrawable(private val cell: Float) : Drawable() {
    private val a = Paint().apply { color = 0xFF3A3450.toInt() }
    private val b = Paint().apply { color = 0xFF2A2540.toInt() }

    override fun draw(canvas: Canvas) {
        val r = bounds
        canvas.drawRect(r, a)
        var y = r.top.toFloat()
        var row = 0
        while (y < r.bottom) {
            var x = r.left.toFloat() + if (row % 2 == 0) 0f else cell
            while (x < r.right) {
                canvas.drawRect(x, y, minOf(x + cell, r.right.toFloat()), minOf(y + cell, r.bottom.toFloat()), b)
                x += cell * 2
            }
            y += cell
            row++
        }
    }

    override fun setAlpha(alpha: Int) {}
    override fun setColorFilter(colorFilter: ColorFilter?) {}
    @Deprecated("Deprecated in Java")
    override fun getOpacity() = PixelFormat.OPAQUE
}
