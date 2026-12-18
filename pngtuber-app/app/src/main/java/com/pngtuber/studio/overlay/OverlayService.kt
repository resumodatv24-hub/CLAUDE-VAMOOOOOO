package com.pngtuber.studio.overlay

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.DisplayMetrics
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.IntentCompat
import com.pngtuber.studio.R
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.record.GallerySaver
import com.pngtuber.studio.record.ScreenRecorder
import com.pngtuber.studio.render.AvatarView
import com.pngtuber.studio.ui.MainActivity
import kotlin.math.abs

/**
 * Avatar flutuante por cima de qualquer app + faixa de botões de expressão
 * + gravação da tela (quando pedida).
 */
class OverlayService : Service() {

    companion object {
        const val ACTION_CLOSE = "com.pngtuber.studio.CLOSE"
        const val ACTION_NEXT = "com.pngtuber.studio.NEXT_EXPRESSION"
        const val ACTION_START_RECORDING = "com.pngtuber.studio.START_RECORDING"
        const val ACTION_STOP_RECORDING = "com.pngtuber.studio.STOP_RECORDING"
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        private const val CHANNEL = "overlay"
        private const val CHANNEL_DONE = "saved"
        private const val NOTIF_ID = 42
        private const val NOTIF_SAVED_ID = 43

        @Volatile
        var running = false
            private set

        @Volatile
        var recording = false
            private set
    }

    private lateinit var wm: WindowManager
    private val ui = Handler(Looper.getMainLooper())
    private var avatar: AvatarView? = null
    private lateinit var avatarParams: WindowManager.LayoutParams
    private var strip: ControlStrip? = null
    private lateinit var stripParams: WindowManager.LayoutParams
    private var holdingMic = false
    private var projection: MediaProjection? = null
    private var recorder: ScreenRecorder? = null
    private var closeAfterSave = false

    private val exprListener: () -> Unit = { strip?.refresh() }
    private val repoListener: () -> Unit = { strip?.rebuild() }

    override fun onBind(intent: Intent?): IBinder? = null

    // ================================================================ ciclo de vida

    override fun onCreate() {
        super.onCreate()
        running = true
        createChannels()
        if (!startFg(false) || !Settings.canDrawOverlays(this)) {
            stopSelf()
            return
        }
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        addStrip()
        addAvatar()
        holdingMic = Engine.acquireMic()
        if (!holdingMic) Toast.makeText(this, "Microfone indisponível: o avatar não vai abrir a boca.", Toast.LENGTH_LONG).show()
        Engine.addExpressionListener(exprListener)
        Engine.repo.addListener(repoListener)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_CLOSE -> close()
            ACTION_NEXT -> Engine.nextExpression()
            ACTION_STOP_RECORDING -> stopRecording()
            ACTION_START_RECORDING -> {
                val code = intent.getIntExtra(EXTRA_CODE, 0)
                val data = IntentCompat.getParcelableExtra(intent, EXTRA_DATA, Intent::class.java)
                if (data != null) startRecording(code, data)
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        recording = false
        Engine.removeExpressionListener(exprListener)
        Engine.repo.removeListener(repoListener)
        recorder?.stop()
        if (Engine.recorder === recorder) Engine.recorder = null
        try { projection?.stop() } catch (_: Exception) {}
        avatar?.let { runCatching { wm.removeView(it) } }
        strip?.let { runCatching { wm.removeView(it) } }
        avatar = null
        strip = null
        if (holdingMic) Engine.releaseMic()
        holdingMic = false
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // Girou a tela: mantém o avatar dentro da tela.
        ui.postDelayed({ clampAvatar(); updateStripBounds() }, 300)
    }

    private fun close() {
        if (recorder != null) {
            closeAfterSave = true
            stopRecording()
        } else {
            stopSelf()
        }
    }

    private fun startFg(withProjection: Boolean): Boolean = try {
        val n = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (withProjection) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            startForeground(NOTIF_ID, n, type)
        } else {
            startForeground(NOTIF_ID, n)
        }
        true
    } catch (e: Exception) {
        Toast.makeText(this, "O Android não deixou iniciar: ${e.message}", Toast.LENGTH_LONG).show()
        false
    }

    // ================================================================ janelas

    private fun displaySize(): DisplayMetrics {
        val m = DisplayMetrics()
        @Suppress("DEPRECATION")
        (getSystemService(DISPLAY_SERVICE) as DisplayManager).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m)
        return m
    }

    private fun overlayType() = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY

    private fun addStrip() {
        val right = Engine.settings.stripOnRight
        val s = ControlStrip(this) {
            if (recorder != null) stopRecording() else close()
        }
        stripParams = WindowManager.LayoutParams(
            (ControlStrip.WIDTH_DP * resources.displayMetrics.density).toInt(),
            WindowManager.LayoutParams.MATCH_PARENT,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = (if (right) Gravity.RIGHT else Gravity.LEFT) or Gravity.TOP
        }
        s.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> updateStripBounds() }
        wm.addView(s, stripParams)
        strip = s
    }

    /** Informa ao gravador onde está a faixa, para o recorte do vídeo evitá-la. */
    private fun updateStripBounds() {
        val s = strip ?: return
        val rec = recorder ?: return
        if (!Engine.settings.hideControlsInVideo || !s.isAttachedToWindow) return
        val loc = IntArray(2)
        s.getLocationOnScreen(loc)
        val m = displaySize()
        rec.setStrip(loc[0], loc[0] + s.width, m.widthPixels, m.heightPixels)
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun addAvatar() {
        val size = (Engine.settings.overlaySizeDp * resources.displayMetrics.density).toInt()
        val m = displaySize()
        val margin = (24 * resources.displayMetrics.density).toInt()
        val stripW = (ControlStrip.WIDTH_DP * resources.displayMetrics.density).toInt()
        avatarParams = WindowManager.LayoutParams(
            size, size,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.LEFT
            // Posição inicial pensada para o celular deitado: canto de baixo, dentro da área que vai para o vídeo.
            val lw = maxOf(m.widthPixels, m.heightPixels)
            val lh = minOf(m.widthPixels, m.heightPixels)
            val cropW = minOf(lw - stripW, lh * 16 / 9)
            val cropLeft = if (Engine.settings.hideControlsInVideo) ((lw - stripW) - cropW) / 2 else 0
            x = (if (Engine.settings.stripOnRight) 0 else stripW) + cropLeft + margin
            y = lh - size - margin
        }
        val v = AvatarView(this).apply { transparentBg = true }
        val slop = ViewConfiguration.get(this).scaledTouchSlop
        var downX = 0f
        var downY = 0f
        var startX = 0
        var startY = 0
        var moved = false
        v.setOnTouchListener { _, ev ->
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = ev.rawX; downY = ev.rawY
                    startX = avatarParams.x; startY = avatarParams.y
                    moved = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = ev.rawX - downX
                    val dy = ev.rawY - downY
                    if (abs(dx) > slop || abs(dy) > slop) moved = true
                    if (moved) {
                        avatarParams.x = startX + dx.toInt()
                        avatarParams.y = startY + dy.toInt()
                        clampAvatar()
                    }
                }
                MotionEvent.ACTION_UP -> if (!moved) Engine.nextExpression()
            }
            true
        }
        wm.addView(v, avatarParams)
        avatar = v
    }

    private fun clampAvatar() {
        val v = avatar ?: return
        val m = displaySize()
        avatarParams.x = avatarParams.x.coerceIn(0, (m.widthPixels - avatarParams.width).coerceAtLeast(0))
        avatarParams.y = avatarParams.y.coerceIn(0, (m.heightPixels - avatarParams.height).coerceAtLeast(0))
        runCatching { wm.updateViewLayout(v, avatarParams) }
    }

    // ================================================================ gravação

    private fun startRecording(code: Int, data: Intent) {
        if (recorder != null) return
        if (!startFg(true)) return
        val mp = try {
            (getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager).getMediaProjection(code, data)
        } catch (e: Exception) {
            null
        }
        if (mp == null) {
            Toast.makeText(this, "Não foi possível capturar a tela.", Toast.LENGTH_LONG).show()
            startFg(false)
            return
        }
        mp.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                ui.post { stopRecording() }
            }
        }, ui)
        projection = mp

        val s = Engine.settings
        val m = displaySize()
        val stripPx = (ControlStrip.WIDTH_DP * resources.displayMetrics.density).toInt()
        val plan = ScreenRecorder.plan(m.widthPixels, m.heightPixels, stripPx, s.hideControlsInVideo, s.videoQuality)
        val rec = ScreenRecorder(
            applicationContext, mp, plan, m.densityDpi, s.videoFps,
            withMic = holdingMic, internalAudio = s.internalAudio,
        ) { uri, err -> onRecordingDone(uri, err) }
        try {
            rec.start()
        } catch (e: Throwable) {
            Toast.makeText(this, "Não foi possível começar a gravar: ${e.message}", Toast.LENGTH_LONG).show()
            try { mp.stop() } catch (_: Exception) {}
            projection = null
            startFg(false)
            return
        }
        recorder = rec
        Engine.recorder = rec
        recording = true
        updateStripBounds()
        strip?.setMode(ControlStrip.Mode.RECORDING, rec.startedAtNs)
        startFg(true) // atualiza a notificação
    }

    private fun stopRecording() {
        val rec = recorder ?: return
        if (!recording) return
        recording = false
        rec.stop()
        strip?.setMode(ControlStrip.Mode.SAVING)
    }

    private fun onRecordingDone(uri: Uri?, err: String?) {
        if (Engine.recorder === recorder) Engine.recorder = null
        recorder = null
        recording = false
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        strip?.setMode(ControlStrip.Mode.LIVE)
        if (running) startFg(false)

        if (uri != null) {
            Toast.makeText(this, "Vídeo salvo em Filmes/${GallerySaver.FOLDER}", Toast.LENGTH_LONG).show()
            notifySaved(uri)
        } else {
            Toast.makeText(this, err ?: "Erro ao salvar o vídeo", Toast.LENGTH_LONG).show()
        }
        if (closeAfterSave) stopSelf()
    }

    // ================================================================ notificações

    private fun createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Avatar flutuante e gravação", NotificationManager.IMPORTANCE_LOW))
            nm.createNotificationChannel(NotificationChannel(CHANNEL_DONE, "Vídeos salvos", NotificationManager.IMPORTANCE_DEFAULT))
        }
    }

    private fun pending(action: String, req: Int): PendingIntent = PendingIntent.getService(
        this, req, Intent(this, OverlayService::class.java).setAction(action),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    private fun buildNotification(): Notification {
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val b = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_mic)
            .setContentIntent(open)
            .setOngoing(true)
            .addAction(R.drawable.ic_next, "Próxima expressão", pending(ACTION_NEXT, 1))
        if (recorder != null) {
            b.setContentTitle("Gravando a tela")
                .setContentText("Toque em Parar na faixa de botões ou aqui")
                .addAction(R.drawable.ic_stop, "Parar gravação", pending(ACTION_STOP_RECORDING, 2))
        } else {
            b.setContentTitle("Avatar flutuante ligado")
                .setContentText("Ouvindo o microfone para animar o avatar")
                .addAction(R.drawable.ic_close, "Fechar", pending(ACTION_CLOSE, 3))
        }
        return b.build()
    }

    private fun notifySaved(uri: Uri) {
        val view = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "video/mp4")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        val pi = PendingIntent.getActivity(this, 10, view, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(this, CHANNEL_DONE)
            .setSmallIcon(R.drawable.ic_play)
            .setContentTitle("Vídeo salvo")
            .setContentText("Filmes/${GallerySaver.FOLDER} · toque para assistir")
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()
        try {
            getSystemService(NotificationManager::class.java).notify(NOTIF_SAVED_ID, n)
        } catch (_: SecurityException) {
        }
    }
}
