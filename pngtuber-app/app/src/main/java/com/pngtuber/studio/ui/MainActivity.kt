package com.pngtuber.studio.ui

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.pngtuber.studio.databinding.ActivityMainBinding
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.overlay.OverlayService

class MainActivity : AppCompatActivity() {

    private lateinit var b: ActivityMainBinding

    /** O que fazer depois que as permissões estiverem ok. */
    private enum class Goal { RECORD, OVERLAY }
    private var goal = Goal.OVERLAY
    private var askedNotification = false

    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok || askedNotification) continueFlow()
        else Toast.makeText(this, "Sem essa permissão não dá para continuar.", Toast.LENGTH_LONG).show()
    }

    private val overlayPermission = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if (Settings.canDrawOverlays(this)) continueFlow()
    }

    private val screenCapture = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val data = res.data
        if (res.resultCode != Activity.RESULT_OK || data == null) {
            Toast.makeText(this, "Gravação cancelada.", Toast.LENGTH_SHORT).show()
            return@registerForActivityResult
        }
        val i = Intent(this, OverlayService::class.java)
            .setAction(OverlayService.ACTION_START_RECORDING)
            .putExtra(OverlayService.EXTRA_CODE, res.resultCode)
            .putExtra(OverlayService.EXTRA_DATA, data)
        ContextCompat.startForegroundService(this, i)
        val msg = if (Engine.settings.videoMode == "app") "Gravando! Deixe o celular na horizontal."
        else "Gravando! Abra o jogo e deixe o celular na horizontal."
        Toast.makeText(this, msg, Toast.LENGTH_LONG).show()
        moveTaskToBack(true)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)

        b.preview.roundCorners(24f)
        b.preview.setOnClickListener {
            Engine.state.demoTalk = !Engine.state.demoTalk
            updateHint()
        }
        b.preview.setOnLongClickListener { Engine.nextExpression(); true }

        b.btnRecord.setOnClickListener {
            if (OverlayService.recording) {
                startService(Intent(this, OverlayService::class.java).setAction(OverlayService.ACTION_STOP_RECORDING))
                b.root.postDelayed({ updateButtons() }, 400)
            } else {
                begin(Goal.RECORD)
            }
        }
        b.btnOverlay.setOnClickListener {
            if (OverlayService.running) {
                startService(Intent(this, OverlayService::class.java).setAction(OverlayService.ACTION_CLOSE))
                b.root.postDelayed({ updateButtons() }, 400)
            } else {
                begin(Goal.OVERLAY)
            }
        }
        b.btnStage.setOnClickListener { startActivity(Intent(this, StageActivity::class.java)) }
        b.btnExpressions.setOnClickListener { startActivity(Intent(this, ExpressionsActivity::class.java)) }
        b.btnSettings.setOnClickListener { startActivity(Intent(this, SettingsActivity::class.java)) }
    }

    override fun onResume() {
        super.onResume()
        updateButtons()
        updateHint()
    }

    override fun onPause() {
        super.onPause()
        Engine.state.demoTalk = false
    }

    private fun updateHint() {
        b.previewHint.text = when {
            Engine.hasNoImages() -> "Comece adicionando suas imagens em Avatar e expressões"
            Engine.state.demoTalk -> "Toque para parar o teste"
            else -> "Toque para testar a fala"
        }
    }

    private fun updateButtons() {
        b.btnRecord.text = if (OverlayService.recording) "Parar gravação" else "Gravar a tela com o avatar"
        b.btnOverlay.text = if (OverlayService.running) "Fechar avatar flutuante" else "Só o avatar flutuante (para lives)"
    }

    private fun begin(g: Goal) {
        goal = g
        askedNotification = false
        if (Engine.hasNoImages()) {
            MaterialAlertDialogBuilder(this)
                .setTitle("Seu avatar ainda não tem imagens")
                .setMessage("Adicione pelo menos a imagem parada e a falando em Avatar e expressões.")
                .setPositiveButton("Adicionar agora") { _, _ -> startActivity(Intent(this, ExpressionsActivity::class.java)) }
                .setNegativeButton("Continuar assim") { _, _ -> continueFlow() }
                .show()
            return
        }
        continueFlow()
    }

    private fun granted(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    /** Pede uma permissão de cada vez e, no fim, faz o que foi pedido. */
    private fun continueFlow() {
        if (!granted(Manifest.permission.RECORD_AUDIO)) {
            permission.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (Build.VERSION.SDK_INT >= 33 && !askedNotification && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
            askedNotification = true
            permission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        if (goal == Goal.RECORD && Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        ) {
            permission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        if (!Settings.canDrawOverlays(this)) {
            MaterialAlertDialogBuilder(this)
                .setTitle("Permitir sobreposição")
                .setMessage("Para o avatar aparecer por cima do jogo, ative \"Sobrepor a outros apps\" para o PNG Tuber Studio na próxima tela e volte aqui.")
                .setPositiveButton("Abrir") { _, _ ->
                    overlayPermission.launch(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                }
                .setNegativeButton("Agora não", null)
                .show()
            return
        }
        when (goal) {
            Goal.OVERLAY -> {
                ContextCompat.startForegroundService(this, Intent(this, OverlayService::class.java))
                Toast.makeText(this, "Arraste o avatar para mover. Toque nele para trocar a expressão.", Toast.LENGTH_LONG).show()
                moveTaskToBack(true)
            }
            Goal.RECORD -> {
                val mpm = getSystemService(MediaProjectionManager::class.java)
                val oneApp = Engine.settings.videoMode == "app"
                val intent = when {
                    // Botões invisíveis: o Android deixa escolher "Um app" (o jogo); o avatar é desenhado no vídeo.
                    Build.VERSION.SDK_INT >= 34 && oneApp ->
                        mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForUserChoice())
                    // Tela inteira: o avatar flutuante aparece no vídeo porque está na tela.
                    Build.VERSION.SDK_INT >= 34 ->
                        mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
                    else -> mpm.createScreenCaptureIntent()
                }
                if (oneApp) {
                    Toast.makeText(this, "Escolha gravar \"Um app\" e toque no jogo: assim os botões ficam invisíveis no vídeo.", Toast.LENGTH_LONG).show()
                }
                screenCapture.launch(intent)
            }
        }
    }
}
