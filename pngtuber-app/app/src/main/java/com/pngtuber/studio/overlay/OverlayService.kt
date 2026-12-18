package com.pngtuber.studio.overlay

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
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
import android.widget.ImageView
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.IntentCompat
import com.pngtuber.studio.R
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Keys
import com.pngtuber.studio.record.GallerySaver
import com.pngtuber.studio.record.ScreenRecorder
import com.pngtuber.studio.render.AvatarView
import com.pngtuber.studio.ui.MainActivity
import kotlin.math.abs

/**
 * Avatar flutuante por cima de qualquer app + faixa de botões de expressão
 * (que pode ser escondida numa lingueta) + gravação da tela (quando pedida).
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
        private val CORNERS = setOf("bl", "br", "tl", "tr")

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
    private var stripOnRight = true
    private var stripHidden = false
    private var handle: ImageView? = null
    private var marker: View? = null
    private var lastAvatarReport = IntArray(5)
    private var holdingMic = false
    private var projection: MediaProjection? = null
    private var recorder: ScreenRecorder? = null
    private var closeAfterSave = false

    private val exprListener: () -> Unit = { strip?.refresh() }
    private val repoListener: () -> Unit = { strip?.rebuild() }

    /** Posição/tamanho do avatar mudou nas configurações (ou pelo cadeado): aplica na hora. */
    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == null || key == Keys.AVATAR_POSITION || key == Keys.OVERLAY_SIZE) {
            // Depois do Engine recarregar as configurações.
            ui.post { onAvatarPrefsChanged(key) }
        }
    }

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
        Engine.prefs.registerOnSharedPreferenceChangeListener(prefListener)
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
        Engine.prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
        recorder?.stop()
        if (Engine.recorder === recorder) Engine.recorder = null
        try { projection?.stop() } catch (_: Exception) {}
        avatar?.let { runCatching { wm.removeView(it) } }
        strip?.let { runCatching { wm.removeView(it) } }
        handle?.let { runCatching { wm.removeView(it) } }
        marker?.let { runCatching { wm.removeView(it) } }
        marker = null
        avatar = null
        strip = null
        handle = null
        if (holdingMic) Engine.releaseMic()
        holdingMic = false
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // Girou a tela: recoloca o avatar (canto fixo ou o lugar salvo) e atualiza o recorte.
        ui.postDelayed({ placeAvatar(); updateStripBounds() }, 300)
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

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun stripPx() = dp(ControlStrip.WIDTH_DP)

    private fun addStrip() {
        val right = Engine.settings.stripOnRight
        stripOnRight = right
        val s = ControlStrip(
            this, right,
            onStopOrClose = { if (recorder != null) stopRecording() else close() },
            onHide = { hideStrip() },
            onToggleLock = { toggleLock() },
        )
        stripParams = WindowManager.LayoutParams(
            stripPx(),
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

    /** Recolhe a faixa numa lingueta pequena na borda. Tocar na lingueta traz a faixa de volta. */
    private fun hideStrip() {
        val s = strip ?: return
        if (stripHidden) return
        stripHidden = true
        runCatching { wm.removeView(s) }
        val right = stripOnRight
        val r = dp(14).toFloat()
        val h = ImageView(this).apply {
            setImageResource(if (right) R.drawable.ic_chevron_left else R.drawable.ic_chevron_right)
            setPadding(dp(2), 0, dp(2), 0)
            background = GradientDrawable().apply {
                setColor(0xCC120D1F.toInt())
                // Arredonda só o lado de dentro da tela.
                cornerRadii = if (right) floatArrayOf(r, r, 0f, 0f, 0f, 0f, r, r)
                else floatArrayOf(0f, 0f, r, r, r, r, 0f, 0f)
            }
            contentDescription = "Mostrar os botões"
            setOnClickListener { showStrip() }
        }
        val hp = WindowManager.LayoutParams(
            dp(26), dp(76),
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = (if (right) Gravity.RIGHT else Gravity.LEFT) or Gravity.CENTER_VERTICAL
        }
        h.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> updateStripBounds() }
        try {
            wm.addView(h, hp)
            handle = h
        } catch (e: Exception) {
            // Sem lingueta não teria como voltar: mantém a faixa.
            stripHidden = false
            runCatching { wm.addView(s, stripParams) }
        }
    }

    private fun showStrip() {
        if (!stripHidden) return
        stripHidden = false
        handle?.let { runCatching { wm.removeView(it) } }
        handle = null
        strip?.let { runCatching { wm.addView(it, stripParams) } }
    }

    /**
     * Onde a faixa está (ou estaria, se está escondida), da esquerda à direita, em pixels da tela.
     * Com a faixa escondida, usa a lingueta, que fica colada na mesma borda.
     */
    private fun stripRange(): Pair<Int, Int> {
        val w = stripPx()
        val loc = IntArray(2)
        val s = strip
        val h = handle
        if (!stripHidden && s != null && s.isAttachedToWindow && s.width > 0) {
            s.getLocationOnScreen(loc)
            return loc[0] to loc[0] + s.width
        }
        if (stripHidden && h != null && h.isAttachedToWindow && h.width > 0) {
            h.getLocationOnScreen(loc)
            return if (stripOnRight) (loc[0] + h.width - w) to (loc[0] + h.width) else loc[0] to (loc[0] + w)
        }
        val dw = displaySize().widthPixels
        return if (stripOnRight) (dw - w) to dw else 0 to w
    }

    /** Informa ao gravador onde está a faixa, para o recorte do vídeo evitá-la (o recorte não muda ao esconder a faixa). */
    private fun updateStripBounds() {
        val rec = recorder ?: return
        if (!Engine.settings.controlsHiddenInVideo) return
        val (l, r) = stripRange()
        val m = displaySize()
        rec.setStrip(l, r, m.widthPixels, m.heightPixels)
    }

    /**
     * Área onde o avatar deve ficar: ao lado da faixa e, com o celular deitado e os botões
     * escondidos do vídeo, dentro do recorte 16:9 que vai para o vídeo.
     */
    private fun avatarArea(): Rect {
        val m = displaySize()
        val (sl, sr) = stripRange()
        var l = if (stripOnRight) 0 else sr
        var r = if (stripOnRight) sl else m.widthPixels
        if (m.widthPixels > m.heightPixels && Engine.settings.cropVideo) {
            val cropW = minOf(r - l, m.heightPixels * 16 / 9)
            l += ((r - l) - cropW) / 2
            r = l + cropW
        }
        return Rect(l, 0, r, m.heightPixels)
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun addAvatar() {
        val size = dp(Engine.settings.overlaySizeDp)
        avatarParams = WindowManager.LayoutParams(
            size, size,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.LEFT
        }
        val v = AvatarView(this).apply { transparentBg = true }
        // A cada quadro: conta ao gravador onde o avatar está (no modo "um app" ele é desenhado no vídeo).
        v.viewTreeObserver.addOnDrawListener { reportAvatar() }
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
                    // Avatar fixo: não sai do lugar (mas o toque ainda troca a expressão).
                    if (moved && !Engine.settings.avatarLocked) {
                        avatarParams.x = startX + dx.toInt()
                        avatarParams.y = startY + dy.toInt()
                        clampAvatar()
                    }
                }
                MotionEvent.ACTION_UP -> when {
                    !moved -> Engine.nextExpression()
                    !Engine.settings.avatarLocked -> saveAvatarPos()
                }
            }
            true
        }
        wm.addView(v, avatarParams)
        avatar = v
        placeAvatar()
    }

    private fun reportAvatar() {
        val rec = recorder ?: return
        val v = avatar ?: return
        if (!v.isAttachedToWindow) return
        val loc = IntArray(2)
        v.getLocationOnScreen(loc)
        // Tamanho da tela pela orientação atual (evita consultar o DisplayManager a cada quadro).
        val m = displaySizeCached()
        val now = intArrayOf(loc[0], loc[1], v.width, m.first, m.second)
        if (now.contentEquals(lastAvatarReport)) return
        lastAvatarReport = now
        rec.setAvatar(loc[0], loc[1], v.width, m.first, m.second)
    }

    private var cachedDisp: Pair<Int, Int>? = null
    private var cachedOrientation = -1

    private fun displaySizeCached(): Pair<Int, Int> {
        val o = resources.configuration.orientation
        val c = cachedDisp
        if (c != null && o == cachedOrientation) return c
        val m = displaySize()
        val n = m.widthPixels to m.heightPixels
        cachedDisp = n
        cachedOrientation = o
        return n
    }

    /**
     * Pontinho de teste (alguns pixels, por menos de 2 segundos, no começo da gravação no modo
     * "um app"): o gravador confere se ele aparece na captura para saber se o Android está
     * gravando só o jogo ou a tela inteira.
     */
    private fun setMarker(color: Int?) {
        if (color == null || !running) {
            marker?.let { runCatching { wm.removeView(it) } }
            marker = null
            return
        }
        marker?.let {
            it.setBackgroundColor(color)
            return
        }
        val size = dp(4).coerceAtLeast(6)
        val m = displaySize()
        val (sl, sr) = stripRange()
        val v = View(this).apply { setBackgroundColor(color) }
        val lp = WindowManager.LayoutParams(
            size, size,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.LEFT
            // No meio da coluna da faixa, a 1/4 da altura (longe dos cantos arredondados e da câmera).
            x = ((sl + sr) / 2 - size / 2).coerceIn(0, (m.widthPixels - size).coerceAtLeast(0))
            y = m.heightPixels / 4
        }
        val report = {
            if (v.isAttachedToWindow) {
                val loc = IntArray(2)
                v.getLocationOnScreen(loc)
                val d = displaySize()
                recorder?.setMarker(loc[0] + v.width / 2f, loc[1] + v.height / 2f, d.widthPixels, d.heightPixels)
            }
        }
        v.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> report() }
        try {
            wm.addView(v, lp)
            marker = v
            v.post { report() }
        } catch (_: Exception) {
        }
    }

    /** Coloca o avatar no canto escolhido ou no último lugar onde ele foi deixado. */
    private fun placeAvatar() {
        if (avatar == null) return
        val a = avatarArea()
        val size = avatarParams.width
        val margin = dp(16)
        val left = a.left + margin
        val right = a.right - size - margin
        val top = a.top + margin
        val bottom = a.bottom - size - margin
        when (Engine.settings.avatarPosition) {
            "bl" -> { avatarParams.x = left; avatarParams.y = bottom }
            "br" -> { avatarParams.x = right; avatarParams.y = bottom }
            "tl" -> { avatarParams.x = left; avatarParams.y = top }
            "tr" -> { avatarParams.x = right; avatarParams.y = top }
            else -> {
                val fx = Engine.prefs.getFloat(Keys.AVATAR_FX, -1f)
                val fy = Engine.prefs.getFloat(Keys.AVATAR_FY, -1f)
                if (fx < 0f || fy < 0f) {
                    // Primeira vez: canto de baixo, à esquerda, dentro da área do vídeo.
                    avatarParams.x = left
                    avatarParams.y = bottom
                } else {
                    avatarParams.x = a.left + (fx * (a.width() - size)).toInt()
                    avatarParams.y = a.top + (fy * (a.height() - size)).toInt()
                }
            }
        }
        clampAvatar()
    }

    /** Guarda onde o avatar está (em fração da área), para voltar ao mesmo lugar depois. */
    private fun saveAvatarPos() {
        if (avatar == null) return
        val a = avatarArea()
        val size = avatarParams.width
        val fx = ((avatarParams.x - a.left).toFloat() / (a.width() - size).coerceAtLeast(1)).coerceIn(0f, 1f)
        val fy = ((avatarParams.y - a.top).toFloat() / (a.height() - size).coerceAtLeast(1)).coerceIn(0f, 1f)
        Engine.prefs.edit().putFloat(Keys.AVATAR_FX, fx).putFloat(Keys.AVATAR_FY, fy).apply()
    }

    /** Cadeado da faixa: solto → fixo onde está; fixo (em qualquer lugar) → solto, sem sair do lugar. */
    private fun toggleLock() {
        saveAvatarPos()
        val next = if (Engine.settings.avatarLocked) "free" else "here"
        Engine.prefs.edit().putString(Keys.AVATAR_POSITION, next).apply()
    }

    private fun onAvatarPrefsChanged(key: String?) {
        val v = avatar ?: return
        val s = Engine.settings
        strip?.setLocked(s.avatarLocked)
        val size = dp(s.overlaySizeDp)
        val resized = size != avatarParams.width
        if (resized) {
            // Cresce/encolhe mantendo o centro no mesmo lugar.
            avatarParams.x -= (size - avatarParams.width) / 2
            avatarParams.y -= (size - avatarParams.height) / 2
            avatarParams.width = size
            avatarParams.height = size
            runCatching { wm.updateViewLayout(v, avatarParams) }
        }
        when {
            // Configurações restauradas: volta ao lugar padrão.
            key == null -> placeAvatar()
            // Canto: vai para lá.
            s.avatarPosition in CORNERS -> placeAvatar()
            // Livre ou "fixo onde eu deixei": fica onde está.
            else -> { clampAvatar(); saveAvatarPos() }
        }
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
        val stripPx = stripPx()
        val plan = ScreenRecorder.plan(m.widthPixels, m.heightPixels, stripPx, s.cropVideo, s.videoQuality)
        val rec = ScreenRecorder(
            applicationContext, mp, plan, m.densityDpi, s.videoFps,
            withMic = holdingMic, internalAudio = s.internalAudio,
            composite = s.videoMode == "app",
            onMarker = { setMarker(it) },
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
        lastAvatarReport = IntArray(5)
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
        val cut = recorder?.fullDisplayDetected == true
        setMarker(null)
        if (Engine.recorder === recorder) Engine.recorder = null
        recorder = null
        recording = false
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        strip?.setMode(ControlStrip.Mode.LIVE)
        if (running) startFg(false)

        if (uri != null) {
            val msg = if (cut) {
                "Vídeo salvo em Filmes/${GallerySaver.FOLDER}. Você escolheu gravar a tela inteira, então a borda dos " +
                    "botões foi cortada. Para a tela toda sem botões, escolha \"Um app\" e o jogo."
            } else {
                "Vídeo salvo em Filmes/${GallerySaver.FOLDER}"
            }
            Toast.makeText(this, msg, Toast.LENGTH_LONG).show()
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
