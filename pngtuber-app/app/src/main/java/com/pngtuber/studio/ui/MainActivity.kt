package com.pngtuber.studio.ui

import android.Manifest
import android.content.Intent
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

    private val micForOverlay = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) startOverlayFlow() else Toast.makeText(this, "Sem o microfone o avatar não consegue falar.", Toast.LENGTH_LONG).show()
    }

    private val notifPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        startOverlayFlow(askedNotification = true)
    }

    private val overlayPermission = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if (Settings.canDrawOverlays(this)) startOverlayFlow()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)

        b.preview.roundCorners(24f)
        b.preview.setOnClickListener {
            Engine.state.demoTalk = !Engine.state.demoTalk
            b.previewHint.text = if (Engine.state.demoTalk) "Toque para parar o teste" else "Toque para testar a fala"
        }
        b.preview.setOnLongClickListener {
            Engine.nextExpression(); true
        }

        b.btnStage.setOnClickListener { startActivity(Intent(this, StageActivity::class.java)) }
        b.btnExpressions.setOnClickListener { startActivity(Intent(this, ExpressionsActivity::class.java)) }
        b.btnSettings.setOnClickListener { startActivity(Intent(this, SettingsActivity::class.java)) }
        b.btnOverlay.setOnClickListener {
            if (OverlayService.running) {
                startService(Intent(this, OverlayService::class.java).setAction(OverlayService.ACTION_STOP))
                b.root.postDelayed({ updateOverlayButton() }, 300)
            } else {
                startOverlayFlow()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        updateOverlayButton()
    }

    override fun onPause() {
        super.onPause()
        Engine.state.demoTalk = false
        b.previewHint.text = "Toque para testar a fala"
    }

    private fun updateOverlayButton() {
        b.btnOverlay.text = if (OverlayService.running) "Fechar avatar flutuante" else "Avatar flutuante (sobre jogos e lives)"
    }

    private fun startOverlayFlow(askedNotification: Boolean = false) {
        if (!Engine.hasMicPermission()) {
            micForOverlay.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (!askedNotification && Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
            android.content.pm.PackageManager.PERMISSION_GRANTED
        ) {
            notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        if (!Settings.canDrawOverlays(this)) {
            MaterialAlertDialogBuilder(this)
                .setTitle("Permitir sobreposição")
                .setMessage("Para o avatar aparecer por cima de outros apps (jogos, lives), ative \"Sobrepor a outros apps\" para o PNG Tuber Studio na próxima tela.")
                .setPositiveButton("Abrir") { _, _ ->
                    overlayPermission.launch(
                        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
                    )
                }
                .setNegativeButton("Agora não", null)
                .show()
            return
        }
        ContextCompat.startForegroundService(this, Intent(this, OverlayService::class.java))
        Toast.makeText(this, "Arraste o avatar para mover. Toque nele para trocar a expressão.", Toast.LENGTH_LONG).show()
        b.root.postDelayed({ updateOverlayButton() }, 300)
        moveTaskToBack(true)
    }
}
