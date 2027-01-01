package app.opencut.android

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.Size
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.File

sealed interface ExportState {
    data object Idle : ExportState
    data class Running(val percent: Int) : ExportState
    data class Done(val file: File, val name: String) : ExportState
    data class Failed(val code: String) : ExportState
}

class ExportRequest(val composition: Composition, val name: String, val bitrate: Int, val file: File)

/** H.264 bits per pixel for classic's low / medium / high qualities. */
enum class Quality(private val bitsPerPixel: Double) {
    Low(0.05), Medium(0.1), High(0.17);

    fun bitrate(size: Size, fps: FrameRate) =
        (size.width.toLong() * size.height * fps.numerator / fps.denominator * bitsPerPixel).toInt()
}

fun buildTransformer(context: Context, bitrate: Int, listener: Transformer.Listener): Transformer = Transformer.Builder(context)
    .setVideoMimeType(MimeTypes.VIDEO_H264)
    .setAudioMimeType(MimeTypes.AUDIO_AAC)
    .setPortraitEncodingEnabled(true)
    .setEncoderFactory(
        DefaultEncoderFactory.Builder(context)
            .setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(bitrate).build())
            .build(),
    )
    .addListener(listener)
    .build()

/** Renders in the foreground so the export survives the user leaving the app. */
class ExportService : Service() {
    private val scope = CoroutineScope(Dispatchers.Main.immediate)
    private var transformer: Transformer? = null
    private var progress: Job? = null
    private var request: ExportRequest? = null
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_CANCEL) {
            finish(ExportState.Idle)
            return START_NOT_STICKY
        }
        startInForeground()
        val next = pending
        pending = null
        when {
            transformer != null -> Unit
            next == null -> finish(ExportState.Idle)
            else -> export(next)
        }
        return START_NOT_STICKY
    }

    private fun export(next: ExportRequest) {
        request = next
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "opencut:export")
            .apply { acquire(MAX_EXPORT_MS) }
        val running = buildTransformer(this, next.bitrate, object : Transformer.Listener {
            override fun onCompleted(composition: Composition, result: ExportResult) =
                finish(ExportState.Done(next.file, next.name))

            override fun onError(composition: Composition, result: ExportResult, exception: ExportException) {
                android.util.Log.e("ExportService", "Export failed", exception)
                finish(ExportState.Failed(exception.errorCodeName))
            }
        })
        transformer = running
        running.start(next.composition, next.file.path)
        progress = scope.launch {
            val holder = ProgressHolder()
            while (isActive) {
                delay(300)
                if (running.getProgress(holder) != Transformer.PROGRESS_STATE_AVAILABLE) continue
                if (state.value == ExportState.Running(holder.progress)) continue
                mutableState.value = ExportState.Running(holder.progress)
                notifyProgress(holder.progress)
            }
        }
    }

    private fun finish(result: ExportState) {
        progress?.cancel()
        if (result !is ExportState.Done) {
            transformer?.cancel()
            request?.file?.delete()
        }
        transformer = null
        wakeLock?.takeIf { it.isHeld }?.release()
        mutableState.value = result
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onTimeout(startId: Int, fgsType: Int) = finish(ExportState.Failed("TIMEOUT"))

    override fun onDestroy() {
        if (transformer != null) finish(ExportState.Failed("STOPPED"))
        scope.cancel()
        super.onDestroy()
    }

    private fun startInForeground() {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.export), NotificationManager.IMPORTANCE_LOW),
        )
        val type = when {
            Build.VERSION.SDK_INT >= 35 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING
            Build.VERSION.SDK_INT >= 29 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            else -> 0
        }
        ServiceCompat.startForeground(this, NOTIFICATION, notification(0), type)
    }

    private fun notifyProgress(percent: Int) {
        val manager = NotificationManagerCompat.from(this)
        try {
            if (manager.areNotificationsEnabled()) manager.notify(NOTIFICATION, notification(percent))
        } catch (e: SecurityException) {
            // The permission can be revoked between the check and the call; the export doesn't depend on it.
        }
    }

    private fun notification(percent: Int) = NotificationCompat.Builder(this, CHANNEL)
        .setSmallIcon(R.drawable.ic_symbol)
        .setContentTitle(getString(R.string.exporting))
        .setProgress(100, percent, percent == 0)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(
            PendingIntent.getActivity(
                this, 0,
                packageManager.getLaunchIntentForPackage(packageName),
                PendingIntent.FLAG_IMMUTABLE,
            ),
        )
        .addAction(
            0, getString(R.string.cancel),
            PendingIntent.getService(this, 0, cancelIntent(this), PendingIntent.FLAG_IMMUTABLE),
        )
        .build()

    companion object {
        private const val ACTION_CANCEL = "cancel"
        private const val CHANNEL = "export"
        private const val NOTIFICATION = 1
        // Android stops this kind of service after six hours anyway.
        private const val MAX_EXPORT_MS = 6L * 60 * 60 * 1000

        private val mutableState = MutableStateFlow<ExportState>(ExportState.Idle)
        val state: StateFlow<ExportState> = mutableState
        // A Composition can't be put in an Intent; the service always runs in this process.
        private var pending: ExportRequest? = null

        fun start(context: Context, request: ExportRequest) {
            pending = request
            mutableState.value = ExportState.Running(0)
            ContextCompat.startForegroundService(context, Intent(context, ExportService::class.java))
        }

        fun cancel(context: Context) {
            context.startService(cancelIntent(context))
        }

        fun dismiss() {
            if (state.value !is ExportState.Running) mutableState.value = ExportState.Idle
        }

        private fun cancelIntent(context: Context) = Intent(context, ExportService::class.java).setAction(ACTION_CANCEL)
    }
}
