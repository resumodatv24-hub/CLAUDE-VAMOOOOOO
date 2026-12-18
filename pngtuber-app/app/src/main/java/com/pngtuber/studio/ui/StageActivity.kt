package com.pngtuber.studio.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.updatePadding
import com.google.android.material.snackbar.Snackbar
import com.pngtuber.studio.R
import com.pngtuber.studio.databinding.ActivityStageBinding
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Keys
import com.pngtuber.studio.record.GallerySaver
import com.pngtuber.studio.record.VideoRecorder

/** O palco: avatar ao vivo, botões de expressão e gravação. */
class StageActivity : AppCompatActivity() {

    private lateinit var b: ActivityStageBinding
    private var holdingMic = false
    private var cleanMode = false
    private var saving = false
    private val ui = Handler(Looper.getMainLooper())
    private var topPad = 0
    private var bottomPad = 0

    private val micPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) acquireMic()
        else Toast.makeText(this, "Sem o microfone o avatar não abre a boca. Você ainda pode gravar e trocar expressões.", Toast.LENGTH_LONG).show()
        updateMicButton()
    }

    private val storagePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) startRecording() else Toast.makeText(this, "Precisa da permissão para salvar o vídeo.", Toast.LENGTH_LONG).show()
    }

    private val exprListener: () -> Unit = { refreshChips() }
    private val repoListener: () -> Unit = { buildChips() }

    private val timerTask = object : Runnable {
        override fun run() {
            val rec = Engine.recorder ?: return
            if (!rec.isRecording) return
            val secs = (System.nanoTime() - rec.startedAtNs) / 1_000_000_000L
            b.recTime.text = String.format("%02d:%02d", secs / 60, secs % 60)
            b.recDotSmall.alpha = if (secs % 2 == 0L) 1f else 0.3f
            ui.postDelayed(this, 250)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityStageBinding.inflate(layoutInflater)
        setContentView(b.root)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
        topPad = b.topBar.paddingTop
        bottomPad = b.bottomBar.paddingBottom
        ViewCompat.setOnApplyWindowInsetsListener(b.root) { _, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.systemGestures())
            val cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            b.topBar.updatePadding(top = topPad + cut.top, left = cut.left + 8, right = cut.right + 8)
            b.bottomBar.updatePadding(bottom = bottomPad + i.bottom / 2)
            insets
        }

        b.avatar.frameAspect = Engine.settings.aspectRatio()

        b.btnBack.setOnClickListener { finish() }
        b.btnMic.setOnClickListener { toggleMic() }
        b.btnRecord.setOnClickListener { onRecordClick() }
        b.btnClean.setOnClickListener { setCleanMode(true) }
        b.avatar.setOnClickListener { if (cleanMode) setCleanMode(false) else togglePanel(false) }
        b.btnTune.setOnClickListener { togglePanel(b.panel.visibility != View.VISIBLE) }
        b.btnClosePanel.setOnClickListener { togglePanel(false) }
        b.btnMoreSettings.setOnClickListener { startActivity(Intent(this, SettingsActivity::class.java)) }

        setupPanel()
        buildChips()

        if (Engine.hasMicPermission()) acquireMic()
        else micPermission.launch(Manifest.permission.RECORD_AUDIO)
    }

    override fun onStart() {
        super.onStart()
        Engine.addExpressionListener(exprListener)
        Engine.repo.addListener(repoListener)
        if (!holdingMic && Engine.hasMicPermission()) acquireMic()
    }

    override fun onResume() {
        super.onResume()
        // As configurações podem ter mudado na outra tela
        b.avatar.frameAspect = Engine.settings.aspectRatio()
        syncPanel()
        updateHiddenHint()
        buildChips()
    }

    override fun onStop() {
        super.onStop()
        Engine.removeExpressionListener(exprListener)
        Engine.repo.removeListener(repoListener)
        if (Engine.recorder?.isRecording == true && !isChangingConfigurations) {
            stopRecording()
            Toast.makeText(this, "Gravação finalizada porque o app saiu da tela.", Toast.LENGTH_LONG).show()
        }
        releaseMic()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        b.avatar.requestLayout()
    }

    // ------------------------------------------------------------ microfone

    private fun acquireMic() {
        if (holdingMic) return
        holdingMic = Engine.acquireMic()
        if (!holdingMic && Engine.hasMicPermission()) {
            Toast.makeText(this, "Não foi possível abrir o microfone (outro app pode estar usando).", Toast.LENGTH_LONG).show()
        }
        updateMicButton()
    }

    private fun releaseMic() {
        if (holdingMic) {
            Engine.releaseMic()
            holdingMic = false
        }
    }

    private fun toggleMic() {
        if (!Engine.hasMicPermission()) {
            micPermission.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (!holdingMic) acquireMic()
        else Engine.muted = !Engine.muted
        updateMicButton()
        Toast.makeText(this, if (Engine.muted) "Microfone mudo" else "Microfone ligado", Toast.LENGTH_SHORT).show()
    }

    private fun updateMicButton() {
        val on = holdingMic && !Engine.muted
        b.btnMic.setIconResource(if (on) R.drawable.ic_mic else R.drawable.ic_mic_off)
    }

    // ------------------------------------------------------------ expressões

    private fun buildChips() {
        val list = Engine.repo.expressions
        b.chips.removeAllViews()
        val dp = resources.displayMetrics.density
        list.forEachIndexed { i, e ->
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
        // Teclado (Bluetooth/USB): teclas 1..9 escolhem a expressão
        if (keyCode in KeyEvent.KEYCODE_1..KeyEvent.KEYCODE_9) {
            Engine.setExpression(keyCode - KeyEvent.KEYCODE_1)
            return true
        }
        if (keyCode == KeyEvent.KEYCODE_SPACE) {
            onRecordClick(); return true
        }
        return super.onKeyDown(keyCode, event)
    }

    // ------------------------------------------------------------ painel

    private fun setupPanel() {
        val p = Engine.prefs
        b.sliderThreshold.addOnChangeListener { _, v, fromUser ->
            b.thresholdLabel.text = "Volume mínimo para falar: ${v.toInt()}"
            if (fromUser) p.edit().putInt(Keys.THRESHOLD, v.toInt()).apply()
        }
        b.sliderBounce.addOnChangeListener { _, v, fromUser ->
            b.bounceLabel.text = "Altura do pulinho: ${v.toInt()}%"
            if (fromUser) p.edit().putInt(Keys.BOUNCE_HEIGHT, v.toInt()).apply()
        }
        b.sliderScale.addOnChangeListener { _, v, fromUser ->
            b.scaleLabel.text = "Tamanho do avatar: ${v.toInt()}%"
            if (fromUser) p.edit().putInt(Keys.SCALE, v.toInt()).apply()
        }
        b.switchHide.setOnCheckedChangeListener { _, checked ->
            p.edit().putBoolean(Keys.HIDE_CONTROLS, checked).apply()
            b.root.post { updateHiddenHint() }
        }
        syncPanel()
    }

    private fun syncPanel() {
        val s = Engine.settings
        b.sliderThreshold.value = (s.threshold * 100).toInt().coerceIn(0, 100).toFloat()
        b.sliderBounce.value = (s.bounceHeight * 100).toInt().coerceIn(0, 30).toFloat()
        b.sliderScale.value = (s.scale * 100).toInt().coerceIn(30, 150).toFloat()
        b.switchHide.isChecked = s.hideControlsInVideo
        b.thresholdLabel.text = "Volume mínimo para falar: ${b.sliderThreshold.value.toInt()}"
        b.bounceLabel.text = "Altura do pulinho: ${b.sliderBounce.value.toInt()}%"
        b.scaleLabel.text = "Tamanho do avatar: ${b.sliderScale.value.toInt()}%"
    }

    private fun togglePanel(show: Boolean) {
        if (show) syncPanel()
        b.panel.visibility = if (show) View.VISIBLE else View.GONE
    }

    private fun updateHiddenHint() {
        b.hiddenHint.text = if (Engine.settings.hideControlsInVideo)
            "Botões ocultos no vídeo final" else "Botões de expressão aparecem no vídeo"
    }

    private fun setCleanMode(on: Boolean) {
        cleanMode = on
        val views = listOf(b.topBar, b.bottomBar)
        if (on) {
            togglePanel(false)
            views.forEach { v -> v.animate().alpha(0f).setDuration(200).withEndAction { v.visibility = View.INVISIBLE }.start() }
            Toast.makeText(this, "Tela limpa. Toque na tela para mostrar os controles.", Toast.LENGTH_SHORT).show()
        } else {
            views.forEach { v -> v.visibility = View.VISIBLE; v.animate().alpha(1f).setDuration(200).start() }
        }
    }

    // ------------------------------------------------------------ gravação

    private fun onRecordClick() {
        if (saving) return
        if (Engine.recorder?.isRecording == true) stopRecording() else startRecording()
    }

    private fun startRecording() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        val s = Engine.settings
        val (w, h) = VideoRecorder.chooseSize(s)
        val withAudio = holdingMic && Engine.micActive
        val rec = VideoRecorder(
            this.applicationContext, w, h, withAudio, drawBar = !s.hideControlsInVideo
        ) { uri, err -> onRecordingFinished(uri, err) }
        try {
            rec.start()
        } catch (e: Exception) {
            Toast.makeText(this, "Não foi possível começar a gravar: ${e.message}", Toast.LENGTH_LONG).show()
            return
        }
        Engine.recorder = rec
        b.avatar.frameAspect = s.aspectRatio()
        b.recInner.setBackgroundResource(R.drawable.rec_square)
        b.recInner.layoutParams = b.recInner.layoutParams.apply {
            width = (30 * resources.displayMetrics.density).toInt(); height = width
        }
        b.recBadge.visibility = View.VISIBLE
        b.recTime.text = "00:00"
        ui.post(timerTask)
        if (!withAudio) Toast.makeText(this, "Gravando sem áudio (microfone desligado).", Toast.LENGTH_SHORT).show()
    }

    private fun stopRecording() {
        val rec = Engine.recorder ?: return
        saving = true
        rec.stop()
        ui.removeCallbacks(timerTask)
        b.recInner.setBackgroundResource(R.drawable.rec_dot)
        b.recInner.layoutParams = b.recInner.layoutParams.apply {
            width = (58 * resources.displayMetrics.density).toInt(); height = width
        }
        b.recBadge.visibility = View.GONE
        b.savingText.visibility = View.VISIBLE
    }

    private fun onRecordingFinished(uri: Uri?, err: String?) {
        Engine.recorder = null
        saving = false
        b.savingText.visibility = View.GONE
        if (isFinishing || isDestroyed) {
            Toast.makeText(applicationContext, err ?: "Vídeo salvo em Filmes/${GallerySaver.FOLDER}", Toast.LENGTH_LONG).show()
            return
        }
        if (err != null || uri == null) {
            Snackbar.make(b.root, err ?: "Erro ao salvar", Snackbar.LENGTH_LONG).show()
            return
        }
        Snackbar.make(b.root, "Vídeo salvo em Filmes/${GallerySaver.FOLDER}", Snackbar.LENGTH_LONG)
            .setAction("Abrir") {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "video/mp4")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                } catch (e: Exception) {
                    Toast.makeText(this, "Nenhum app para abrir vídeos.", Toast.LENGTH_SHORT).show()
                }
            }
            .show()
    }

    override fun onDestroy() {
        ui.removeCallbacksAndMessages(null)
        super.onDestroy()
    }
}
