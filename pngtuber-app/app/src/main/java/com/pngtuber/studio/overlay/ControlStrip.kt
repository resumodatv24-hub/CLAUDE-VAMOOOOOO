package com.pngtuber.studio.overlay

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.pngtuber.studio.R
import com.pngtuber.studio.engine.Engine

/**
 * Faixa vertical na borda da tela com os botões de expressão, o cadeado do avatar,
 * o botão de esconder a faixa e o botão de parar.
 * Na gravação, essa faixa fica fora do recorte do vídeo.
 */
class ControlStrip(
    ctx: Context,
    onRight: Boolean,
    private val onStopOrClose: () -> Unit,
    private val onHide: () -> Unit,
    private val onToggleLock: () -> Unit,
) : LinearLayout(ctx) {

    companion object {
        const val WIDTH_DP = 64
    }

    enum class Mode { LIVE, RECORDING, SAVING }

    private val dp = resources.displayMetrics.density
    private val ui = Handler(Looper.getMainLooper())
    private val timer = TextView(ctx)
    private val column = LinearLayout(ctx)
    private val action = ImageView(ctx)
    private val actionLabel = TextView(ctx)
    private val lock = ImageView(ctx)
    private val lockLabel = TextView(ctx)
    private var mode = Mode.LIVE
    private var startNs = 0L

    private val tick = object : Runnable {
        override fun run() {
            if (mode != Mode.RECORDING) return
            val secs = (System.nanoTime() - startNs) / 1_000_000_000L
            timer.text = String.format("● %02d:%02d", secs / 60, secs % 60)
            ui.postDelayed(this, 500)
        }
    }

    init {
        orientation = VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        setBackgroundColor(0xE6120D1F.toInt())
        setPadding(0, px(4), 0, px(8))

        // Esconder a faixa: a seta aponta para a borda, para onde a faixa vai.
        val hide = ImageView(ctx).apply {
            setImageResource(if (onRight) R.drawable.ic_chevron_right else R.drawable.ic_chevron_left)
            setPadding(px(6), px(6), px(6), px(6))
            background = circle(0x22FFFFFF)
            contentDescription = "Esconder os botões"
            setOnClickListener { onHide() }
        }
        addView(hide, LayoutParams(px(34), px(34)).apply { bottomMargin = px(4) })

        timer.apply {
            setTextColor(0xFFFF4D6D.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            gravity = Gravity.CENTER
            isSingleLine = true
        }
        addView(timer, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        val scroll = ScrollView(ctx).apply {
            isVerticalScrollBarEnabled = false
            isFillViewport = true
        }
        column.orientation = VERTICAL
        column.gravity = Gravity.CENTER
        scroll.addView(column, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))
        addView(scroll, LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f))

        lock.apply {
            setPadding(px(8), px(8), px(8), px(8))
            setOnClickListener { onToggleLock() }
        }
        addView(lock, LayoutParams(px(36), px(36)).apply { topMargin = px(6) })
        lockLabel.apply {
            setTextColor(0xCCFFFFFF.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
            gravity = Gravity.CENTER
        }
        addView(lockLabel, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        action.apply {
            setPadding(px(11), px(11), px(11), px(11))
            setColorFilter(Color.WHITE)
            setOnClickListener { if (mode != Mode.SAVING) onStopOrClose() }
        }
        addView(action, LayoutParams(px(44), px(44)).apply { topMargin = px(4) })
        actionLabel.apply {
            setTextColor(0xCCFFFFFF.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
            gravity = Gravity.CENTER
        }
        addView(actionLabel, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        rebuild()
        setMode(Mode.LIVE)
        setLocked(Engine.settings.avatarLocked)
    }

    /** Mostra se o avatar está preso no lugar. */
    fun setLocked(locked: Boolean) {
        lock.setImageResource(if (locked) R.drawable.ic_lock else R.drawable.ic_lock_open)
        lock.background = if (locked) circle(0xFF8B5CF6.toInt()) else circle(0x33FFFFFF)
        lock.contentDescription = if (locked) "Avatar fixo. Toque para soltar" else "Avatar solto. Toque para fixar"
        lockLabel.text = if (locked) "Fixo" else "Solto"
    }

    private fun px(v: Int) = (v * dp).toInt()

    private fun circle(color: Int, stroke: Int = 0) = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(color)
        if (stroke != 0) setStroke(px(2), stroke)
    }

    /** Recria os botões (quando a lista de expressões muda). */
    fun rebuild() {
        column.removeAllViews()
        Engine.repo.expressions.forEachIndexed { i, e ->
            val item = LinearLayout(context).apply {
                orientation = VERTICAL
                gravity = Gravity.CENTER_HORIZONTAL
                setPadding(0, px(4), 0, px(4))
                setOnClickListener { Engine.setExpression(i) }
            }
            val bubble = TextView(context).apply {
                text = e.emoji.ifBlank { (i + 1).toString() }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
            }
            item.addView(bubble, LayoutParams(px(46), px(46)))
            val name = TextView(context).apply {
                text = e.name
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
                setTextColor(0xCCFFFFFF.toInt())
                gravity = Gravity.CENTER
                isSingleLine = true
                ellipsize = android.text.TextUtils.TruncateAt.END
            }
            item.addView(name, LayoutParams(px(WIDTH_DP - 4), LayoutParams.WRAP_CONTENT))
            column.addView(item)
        }
        refresh()
    }

    /** Marca a expressão atual. */
    fun refresh() {
        val cur = Engine.currentIndex()
        for (i in 0 until column.childCount) {
            val bubble = (column.getChildAt(i) as LinearLayout).getChildAt(0)
            bubble.background = if (i == cur) circle(0xFF8B5CF6.toInt(), Color.WHITE) else circle(0x33FFFFFF)
        }
    }

    fun setMode(m: Mode, recordingStartNs: Long = 0L) {
        mode = m
        ui.removeCallbacks(tick)
        when (m) {
            Mode.LIVE -> {
                timer.text = "AO VIVO"
                timer.setTextColor(0xFFA78BFA.toInt())
                action.setImageResource(R.drawable.ic_close)
                action.background = circle(0x33FFFFFF)
                actionLabel.text = "Fechar"
            }
            Mode.RECORDING -> {
                startNs = recordingStartNs
                timer.setTextColor(0xFFFF4D6D.toInt())
                action.setImageResource(R.drawable.ic_stop)
                action.background = circle(0xFFFF3B5C.toInt())
                actionLabel.text = "Parar"
                ui.post(tick)
            }
            Mode.SAVING -> {
                timer.text = "Salvando"
                timer.setTextColor(0xFFFBBF24.toInt())
                action.setImageResource(R.drawable.ic_stop)
                action.background = circle(0x33FFFFFF)
                actionLabel.text = "…"
            }
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        // A faixa sai e volta da tela quando é escondida: o cronômetro volta a contar.
        if (mode == Mode.RECORDING) {
            ui.removeCallbacks(tick)
            ui.post(tick)
        }
    }

    override fun onDetachedFromWindow() {
        ui.removeCallbacks(tick)
        super.onDetachedFromWindow()
    }
}
