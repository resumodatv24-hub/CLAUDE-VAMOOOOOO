package com.pngtuber.studio.ui

import android.Manifest
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.pngtuber.studio.R
import com.pngtuber.studio.databinding.ActivityStageBinding
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Keys

/** Tela de teste: veja o avatar reagindo à sua voz e ajuste a sensibilidade do microfone. */
class StageActivity : AppCompatActivity() {

    private lateinit var b: ActivityStageBinding
    private var holdingMic = false
    private var topPad = 0
    private var bottomPad = 0

    private val micPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) acquireMic()
        else Toast.makeText(this, "Sem o microfone o avatar não abre a boca.", Toast.LENGTH_LONG).show()
        updateMicButton()
    }

    private val exprListener: () -> Unit = { refreshChips() }
    private val repoListener: () -> Unit = { buildChips() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityStageBinding.inflate(layoutInflater)
        setContentView(b.root)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        topPad = b.topBar.paddingTop
        bottomPad = b.bottomBar.paddingBottom
        ViewCompat.setOnApplyWindowInsetsListener(b.root) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            b.topBar.updatePadding(top = topPad + bars.top, left = bars.left, right = bars.right)
            b.bottomBar.updatePadding(bottom = bottomPad + bars.bottom, left = bars.left, right = bars.right)
            insets
        }

        b.btnBack.setOnClickListener { finish() }
        b.btnMic.setOnClickListener { toggleMic() }
        b.avatar.setOnClickListener { Engine.nextExpression() }

        b.sliderSens.addOnChangeListener { _, v, fromUser ->
            b.sensLabel.text = "Sensibilidade do microfone: ${v.toInt()}"
            if (fromUser) Engine.prefs.edit().putInt(Keys.MIC_SENSITIVITY, v.toInt()).apply()
        }

        buildChips()
        if (Engine.hasMicPermission()) acquireMic() else micPermission.launch(Manifest.permission.RECORD_AUDIO)
    }

    override fun onStart() {
        super.onStart()
        Engine.addExpressionListener(exprListener)
        Engine.repo.addListener(repoListener)
        if (!holdingMic && Engine.hasMicPermission()) acquireMic()
    }

    override fun onResume() {
        super.onResume()
        b.sliderSens.value = Engine.settings.sensitivity.toFloat()
        b.sensLabel.text = "Sensibilidade do microfone: ${Engine.settings.sensitivity}"
        buildChips()
    }

    override fun onStop() {
        super.onStop()
        Engine.removeExpressionListener(exprListener)
        Engine.repo.removeListener(repoListener)
        if (holdingMic) {
            Engine.releaseMic()
            holdingMic = false
        }
    }

    private fun acquireMic() {
        if (holdingMic) return
        holdingMic = Engine.acquireMic()
        if (!holdingMic && Engine.hasMicPermission()) {
            Toast.makeText(this, "Não foi possível abrir o microfone (outro app pode estar usando).", Toast.LENGTH_LONG).show()
        }
        updateMicButton()
    }

    private fun toggleMic() {
        if (!Engine.hasMicPermission()) {
            micPermission.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (!holdingMic) acquireMic() else Engine.muted = !Engine.muted
        updateMicButton()
        Toast.makeText(this, if (Engine.muted) "Microfone mudo" else "Microfone ligado", Toast.LENGTH_SHORT).show()
    }

    private fun updateMicButton() {
        b.btnMic.setIconResource(if (holdingMic && !Engine.muted) R.drawable.ic_mic else R.drawable.ic_mic_off)
    }

    private fun buildChips() {
        b.chips.removeAllViews()
        val dp = resources.displayMetrics.density
        Engine.repo.expressions.forEachIndexed { i, e ->
            val tv = TextView(this).apply {
                text = e.label()
                setTextColor(0xFFFFFFFF.toInt())
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setBackgroundResource(R.drawable.chip_bg)
                gravity = Gravity.CENTER
                minHeight = (44 * dp).toInt()
                setPadding((16 * dp).toInt(), (8 * dp).toInt(), (16 * dp).toInt(), (8 * dp).toInt())
                setOnClickListener { Engine.setExpression(i) }
            }
            val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            lp.marginEnd = (8 * dp).toInt()
            b.chips.addView(tv, lp)
        }
        refreshChips()
    }

    private fun refreshChips() {
        val cur = Engine.currentIndex()
        for (i in 0 until b.chips.childCount) b.chips.getChildAt(i).isSelected = i == cur
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (Engine.settings.volumeKeys) {
            when (keyCode) {
                KeyEvent.KEYCODE_VOLUME_UP -> { Engine.nextExpression(); return true }
                KeyEvent.KEYCODE_VOLUME_DOWN -> { Engine.prevExpression(); return true }
            }
        }
        if (keyCode in KeyEvent.KEYCODE_1..KeyEvent.KEYCODE_9) {
            Engine.setExpression(keyCode - KeyEvent.KEYCODE_1)
            return true
        }
        return super.onKeyDown(keyCode, event)
    }
}
