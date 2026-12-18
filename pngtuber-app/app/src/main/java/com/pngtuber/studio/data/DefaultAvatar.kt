package com.pngtuber.studio.data

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF

/**
 * Desenha um avatar de exemplo (um bichinho redondo de orelhinhas) para o app
 * já funcionar na primeira vez que for aberto. Cada expressão tem 4 imagens:
 * parado, falando, piscando e piscando falando.
 */
object DefaultAvatar {

    private const val S = 600f
    private const val K = S / 640f // as coordenadas abaixo foram pensadas numa tela de 640

    private enum class Eyes { NORMAL, HAPPY, SURPRISED, ANGRY, SAD }
    private enum class Mouth { NORMAL, HAPPY, ANGRY, SAD, SURPRISED }

    private data class Spec(val name: String, val emoji: String, val eyes: Eyes, val mouth: Mouth, val body: Int)

    private val specs = listOf(
        Spec("Normal", "🙂", Eyes.NORMAL, Mouth.NORMAL, 0xFFB9A3FF.toInt()),
        Spec("Feliz", "😄", Eyes.HAPPY, Mouth.HAPPY, 0xFFC4B0FF.toInt()),
        Spec("Surpreso", "😮", Eyes.SURPRISED, Mouth.SURPRISED, 0xFFB9A3FF.toInt()),
        Spec("Bravo", "😠", Eyes.ANGRY, Mouth.ANGRY, 0xFFD69ACB.toInt()),
        Spec("Triste", "😢", Eyes.SAD, Mouth.SAD, 0xFFA3A9FF.toInt()),
    )

    private val outline = 0xFF2B1E4A.toInt()
    private val mouthDark = 0xFF3A1630.toInt()

    fun create(store: ImageStore): List<Expression> = specs.map { sp ->
        Expression(
            name = sp.name,
            emoji = sp.emoji,
            idle = store.save(draw(sp, talking = false, blinking = false)),
            talk = store.save(draw(sp, talking = true, blinking = false)),
            blink = store.save(draw(sp, talking = false, blinking = true)),
            blinkTalk = store.save(draw(sp, talking = true, blinking = true)),
        )
    }

    private fun stroke(color: Int, w: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = w
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        this.color = color
    }

    private fun fill(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        this.color = color
    }

    private fun draw(sp: Spec, talking: Boolean, blinking: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(S.toInt(), S.toInt(), Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.scale(K, K)

        val body = fill(sp.body)
        val line = stroke(outline, 10f)

        // Orelhas
        for (side in listOf(-1f, 1f)) {
            val ear = Path().apply {
                moveTo(320 + side * 165, 215f)
                lineTo(320 + side * 185, 55f)
                lineTo(320 + side * 60, 160f)
                close()
            }
            c.drawPath(ear, body)
            c.drawPath(ear, line)
            val inner = Path().apply {
                moveTo(320 + side * 150, 185f)
                lineTo(320 + side * 168, 95f)
                lineTo(320 + side * 95, 158f)
                close()
            }
            c.drawPath(inner, fill(0xFFFF9EC4.toInt()))
        }

        // Corpo
        val bodyRect = RectF(90f, 140f, 550f, 600f)
        c.drawOval(bodyRect, body)
        // brilho
        c.drawOval(RectF(150f, 190f, 260f, 250f), fill(0x55FFFFFF))
        c.drawOval(bodyRect, line)

        // Bochechas
        val cheek = fill(0x99FF7FAA.toInt())
        c.drawOval(RectF(150f, 385f, 225f, 425f), cheek)
        c.drawOval(RectF(415f, 385f, 490f, 425f), cheek)

        drawBrows(c, sp.eyes)
        drawEyes(c, sp.eyes, blinking)
        drawMouth(c, sp.mouth, talking)

        if (sp.eyes == Eyes.SAD) {
            val tear = Path().apply {
                moveTo(410f, 375f)
                quadTo(395f, 405f, 410f, 415f)
                quadTo(425f, 405f, 410f, 375f)
                close()
            }
            c.drawPath(tear, fill(0xFF7EC8FF.toInt()))
        }
        if (sp.eyes == Eyes.ANGRY) {
            // marquinha de raiva
            val p = stroke(0xFFE0245E.toInt(), 9f)
            c.drawLine(440f, 200f, 470f, 230f, p)
            c.drawLine(470f, 200f, 440f, 230f, p)
        }
        return bmp
    }

    private fun drawBrows(c: Canvas, eyes: Eyes) {
        val p = stroke(outline, 11f)
        when (eyes) {
            Eyes.ANGRY -> {
                c.drawLine(195f, 262f, 278f, 298f, p)
                c.drawLine(445f, 262f, 362f, 298f, p)
            }
            Eyes.SAD -> {
                c.drawLine(200f, 292f, 275f, 266f, p)
                c.drawLine(440f, 292f, 365f, 266f, p)
            }
            Eyes.SURPRISED -> {
                c.drawArc(RectF(195f, 240f, 285f, 280f), 200f, 140f, false, p)
                c.drawArc(RectF(355f, 240f, 445f, 280f), 200f, 140f, false, p)
            }
            else -> Unit
        }
    }

    private fun drawEyes(c: Canvas, eyes: Eyes, blinking: Boolean) {
        val centers = listOf(240f, 400f)
        val line = stroke(outline, 10f)
        if (eyes == Eyes.HAPPY) {
            for (x in centers) {
                val p = Path().apply { moveTo(x - 35, 345f); quadTo(x, 285f, x + 35, 345f) }
                c.drawPath(p, line)
            }
            return
        }
        if (blinking) {
            for (x in centers) {
                val p = Path().apply { moveTo(x - 35, 330f); quadTo(x, 362f, x + 35, 330f) }
                c.drawPath(p, line)
            }
            return
        }
        val white = fill(Color.WHITE)
        val pupil = fill(outline)
        val shine = fill(Color.WHITE)
        for (x in centers) {
            when (eyes) {
                Eyes.SURPRISED -> {
                    val r = RectF(x - 48, 282f, x + 48, 378f)
                    c.drawOval(r, white); c.drawOval(r, line)
                    c.drawCircle(x, 332f, 16f, pupil)
                    c.drawCircle(x - 6, 325f, 6f, shine)
                }
                else -> {
                    val top = if (eyes == Eyes.ANGRY) 300f else 285f
                    val r = RectF(x - 38, top, x + 38, 378f)
                    c.drawOval(r, white); c.drawOval(r, line)
                    val py = if (eyes == Eyes.SAD) 348f else 338f
                    c.drawCircle(x, py, 22f, pupil)
                    c.drawCircle(x - 8, py - 10, 8f, shine)
                }
            }
        }
    }

    private fun drawMouth(c: Canvas, mouth: Mouth, open: Boolean) {
        val line = stroke(outline, 9f)
        val dark = fill(mouthDark)
        val tongue = fill(0xFFFF6F91.toInt())
        if (!open) {
            when (mouth) {
                Mouth.NORMAL -> c.drawPath(Path().apply { moveTo(290f, 425f); quadTo(320f, 455f, 350f, 425f) }, line)
                Mouth.HAPPY -> c.drawPath(Path().apply { moveTo(268f, 420f); quadTo(320f, 478f, 372f, 420f) }, line)
                Mouth.ANGRY -> c.drawPath(Path().apply { moveTo(285f, 448f); quadTo(320f, 425f, 355f, 448f) }, line)
                Mouth.SAD -> c.drawPath(Path().apply { moveTo(288f, 452f); quadTo(320f, 418f, 352f, 452f) }, line)
                Mouth.SURPRISED -> {
                    val r = RectF(305f, 425f, 335f, 460f)
                    c.drawOval(r, dark); c.drawOval(r, stroke(outline, 7f))
                }
            }
            return
        }
        val shape: Path = when (mouth) {
            Mouth.NORMAL -> Path().apply { addOval(RectF(285f, 410f, 355f, 472f), Path.Direction.CW) }
            Mouth.HAPPY -> Path().apply {
                moveTo(262f, 412f); lineTo(378f, 412f); quadTo(375f, 520f, 320f, 520f)
                quadTo(265f, 520f, 262f, 412f); close()
            }
            Mouth.ANGRY -> Path().apply { addRoundRect(RectF(268f, 412f, 372f, 482f), 22f, 22f, Path.Direction.CW) }
            Mouth.SAD -> Path().apply {
                moveTo(280f, 475f); quadTo(320f, 392f, 360f, 475f); quadTo(320f, 462f, 280f, 475f); close()
            }
            Mouth.SURPRISED -> Path().apply { addOval(RectF(288f, 405f, 352f, 495f), Path.Direction.CW) }
        }
        c.drawPath(shape, dark)
        c.save()
        c.clipPath(shape)
        val b = RectF(); shape.computeBounds(b, true)
        if (mouth == Mouth.ANGRY) {
            c.drawRect(b.left, b.top, b.right, b.top + 16f, fill(Color.WHITE))
        } else {
            c.drawOval(RectF(b.centerX() - b.width() * 0.38f, b.bottom - b.height() * 0.42f,
                b.centerX() + b.width() * 0.38f, b.bottom + b.height() * 0.3f), tongue)
        }
        c.restore()
        c.drawPath(shape, line)
    }
}
