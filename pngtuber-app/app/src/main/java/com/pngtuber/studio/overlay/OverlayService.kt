package com.pngtuber.studio.overlay

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import com.pngtuber.studio.R
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.render.AvatarView
import com.pngtuber.studio.ui.MainActivity
import kotlin.math.abs

/**
 * Avatar flutuante: fica por cima de qualquer app (jogo, app de live, gravador de tela),
 * com fundo transparente, reagindo ao microfone.
 */
class OverlayService : Service() {

    companion object {
        const val ACTION_STOP = "com.pngtuber.studio.STOP_OVERLAY"
        const val ACTION_NEXT = "com.pngtuber.studio.NEXT_EXPRESSION"
        private const val CHANNEL = "overlay"
        private const val NOTIF_ID = 42

        @Volatile
        var running = false
            private set
    }

    private lateinit var wm: WindowManager
    private var view: AvatarView? = null
    private var holdingMic = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        running = true
        createChannel()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, buildNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(NOTIF_ID, buildNotification())
            }
        } catch (e: Exception) {
            Toast.makeText(this, "Não foi possível iniciar o avatar flutuante.", Toast.LENGTH_LONG).show()
            stopSelf()
            return
        }
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return
        }
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        addOverlay()
        holdingMic = Engine.acquireMic()
        if (!holdingMic) Toast.makeText(this, "Microfone indisponível.", Toast.LENGTH_LONG).show()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> stopSelf()
            ACTION_NEXT -> Engine.nextExpression()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        view?.let { runCatching { wm.removeView(it) } }
        view = null
        if (holdingMic) Engine.releaseMic()
        holdingMic = false
        super.onDestroy()
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun addOverlay() {
        val size = (Engine.settings.overlaySizeDp * resources.displayMetrics.density).toInt()
        val params = WindowManager.LayoutParams(
            size, size,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 40
            y = resources.displayMetrics.heightPixels / 3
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
                    startX = params.x; startY = params.y
                    moved = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = ev.rawX - downX
                    val dy = ev.rawY - downY
                    if (abs(dx) > slop || abs(dy) > slop) moved = true
                    if (moved) {
                        params.x = startX + dx.toInt()
                        params.y = startY + dy.toInt()
                        runCatching { wm.updateViewLayout(v, params) }
                    }
                }
                MotionEvent.ACTION_UP -> if (!moved) Engine.nextExpression()
            }
            true
        }
        wm.addView(v, params)
        view = v
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(CHANNEL, "Avatar flutuante", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), flags)
        val next = PendingIntent.getService(this, 1, Intent(this, OverlayService::class.java).setAction(ACTION_NEXT), flags)
        val stop = PendingIntent.getService(this, 2, Intent(this, OverlayService::class.java).setAction(ACTION_STOP), flags)
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_mic)
            .setContentTitle("Avatar flutuante ligado")
            .setContentText("Ouvindo o microfone para animar o avatar")
            .setContentIntent(open)
            .setOngoing(true)
            .addAction(R.drawable.ic_next, "Próxima expressão", next)
            .addAction(R.drawable.ic_close, "Fechar", stop)
            .build()
    }
}
