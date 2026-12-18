package com.pngtuber.studio.record

import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.Surface
import com.pngtuber.studio.engine.AudioMonitor
import com.pngtuber.studio.engine.Settings
import com.pngtuber.studio.render.AvatarRenderer
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.min

/**
 * Grava o avatar em MP4 (H.264 + AAC).
 *
 * O vídeo é desenhado direto no codificador pelo [AvatarRenderer], ou seja,
 * é uma "câmera" só do avatar: os botões da tela não aparecem no vídeo.
 * Se [drawBar] for true, os botões de expressão são desenhados no vídeo de propósito.
 */
class VideoRecorder(
    private val ctx: Context,
    val width: Int,
    val height: Int,
    private val withAudio: Boolean,
    private val drawBar: Boolean,
    private val onFinished: (uri: Uri?, error: String?) -> Unit,
) {
    companion object {
        private const val TAG = "VideoRecorder"
        const val FPS = 30
        private const val AVC = MediaFormat.MIMETYPE_VIDEO_AVC
        private const val AAC = MediaFormat.MIMETYPE_AUDIO_AAC
        private const val SR = AudioMonitor.SAMPLE_RATE

        fun chooseSize(s: Settings): Pair<Int, Int> {
            val big = s.videoQuality == "1080"
            val size = sizeFor(s.videoAspect, big)
            return if (big && !isSupported(size.first, size.second)) sizeFor(s.videoAspect, false) else size
        }

        private fun sizeFor(aspect: String, big: Boolean): Pair<Int, Int> = when (aspect) {
            "16:9" -> if (big) 1920 to 1080 else 1280 to 720
            "1:1" -> if (big) 1080 to 1080 else 720 to 720
            else -> if (big) 1080 to 1920 else 720 to 1280
        }

        private fun isSupported(w: Int, h: Int): Boolean = try {
            MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.any { info ->
                info.isEncoder && info.supportedTypes.any { it.equals(AVC, true) } &&
                    info.getCapabilitiesForType(AVC).videoCapabilities.isSizeSupported(w, h)
            }
        } catch (e: Exception) {
            true
        }
    }

    private val outFile = File(
        ctx.cacheDir,
        "PNGTuber_" + SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date()) + ".mp4"
    )

    private var muxer: MediaMuxer? = null
    private var videoCodec: MediaCodec? = null
    private var inputSurface: Surface? = null
    private var audioCodec: MediaCodec? = null

    private val muxLock = Any()
    private var videoTrack = -1
    private var audioTrack = -1
    private var muxerStarted = false
    private var audioDisabled = false
    private var wroteVideo = false

    private class Pending(val video: Boolean, val data: ByteArray, val pts: Long, val flags: Int)
    private val pending = ArrayList<Pending>()

    private val renderThread = HandlerThread("pngtuber-rec")
    private lateinit var handler: Handler
    private val renderer = AvatarRenderer(false)
    private var useSoftwareCanvas = false

    private var startNs = 0L
    private var frameIndex = 0L
    private var lastVideoPts = -1L
    private var lastAudioPts = -1L
    private val vInfo = MediaCodec.BufferInfo()
    private val aInfo = MediaCodec.BufferInfo()

    @Volatile private var stopRequested = false
    @Volatile var isRecording = false
        private set
    @Volatile private var errorMsg: String? = null

    private val videoDone = CountDownLatch(1)
    private val audioDone = CountDownLatch(if (withAudio) 1 else 0)
    private val audioLock = Any()
    private var audioFinished = !withAudio
    private var audioSamples = 0L
    private var audioStartUs = -1L

    /** Momento do início (System.nanoTime) para o cronômetro. */
    val startedAtNs: Long get() = startNs

    fun start() {
        try {
            muxer = MediaMuxer(outFile.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

            val vf = MediaFormat.createVideoFormat(AVC, width, height).apply {
                setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                setInteger(MediaFormat.KEY_BIT_RATE, (width.toLong() * height * FPS / 5).toInt())
                setInteger(MediaFormat.KEY_FRAME_RATE, FPS)
                setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
            }
            val vc = MediaCodec.createEncoderByType(AVC)
            vc.configure(vf, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            inputSurface = vc.createInputSurface()
            vc.start()
            videoCodec = vc

            if (withAudio) {
                val af = MediaFormat.createAudioFormat(AAC, SR, 1).apply {
                    setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                    setInteger(MediaFormat.KEY_BIT_RATE, 128_000)
                    setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
                }
                audioCodec = MediaCodec.createEncoderByType(AAC).apply {
                    configure(af, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
                    start()
                }
            }
        } catch (e: Exception) {
            releaseAll()
            outFile.delete()
            throw e
        }

        startNs = System.nanoTime()
        isRecording = true
        renderThread.start()
        handler = Handler(renderThread.looper)
        handler.post(frameTask)
    }

    fun stop() {
        if (!isRecording || stopRequested) return
        stopRequested = true
        Thread({ finish() }, "pngtuber-rec-finish").start()
    }

    // ------------------------------------------------------------------ vídeo

    private val frameTask = object : Runnable {
        override fun run() {
            if (stopRequested) {
                finishVideo()
                return
            }
            try {
                drawFrame()
                drainVideo(false)
            } catch (e: Exception) {
                Log.e(TAG, "frame", e)
                errorMsg = "Erro ao gravar o vídeo: ${e.message}"
                stopRequested = true
                finishVideo()
                Thread({ finish() }, "pngtuber-rec-finish").start()
                return
            }
            frameIndex++
            val now = System.nanoTime()
            val behind = (now - startNs) * FPS / 1_000_000_000L
            if (behind > frameIndex) frameIndex = behind + 1 // pula quadros atrasados
            val next = startNs + frameIndex * 1_000_000_000L / FPS
            handler.postDelayed(this, ((next - now) / 1_000_000L).coerceAtLeast(0))
        }
    }

    private fun drawFrame() {
        val surface = inputSurface ?: return
        val canvas = if (useSoftwareCanvas) surface.lockCanvas(null) else try {
            surface.lockHardwareCanvas()
        } catch (e: Exception) {
            useSoftwareCanvas = true
            surface.lockCanvas(null)
        }
        try {
            renderer.draw(canvas, width, height, SystemClock.uptimeMillis(), drawBar)
        } finally {
            surface.unlockCanvasAndPost(canvas)
        }
    }

    private fun finishVideo() {
        try {
            videoCodec?.signalEndOfInputStream()
            drainVideo(true)
        } catch (e: Exception) {
            Log.e(TAG, "finishVideo", e)
        } finally {
            videoDone.countDown()
        }
    }

    private fun drainVideo(endOfStream: Boolean) {
        val codec = videoCodec ?: return
        var idle = 0
        while (true) {
            val idx = codec.dequeueOutputBuffer(vInfo, if (endOfStream) 10_000L else 0L)
            when {
                idx == MediaCodec.INFO_TRY_AGAIN_LATER -> {
                    if (!endOfStream || ++idle > 100) return
                }
                idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> synchronized(muxLock) {
                    if (!muxerStarted) {
                        videoTrack = muxer!!.addTrack(codec.outputFormat)
                        maybeStartMuxer()
                    }
                }
                idx >= 0 -> {
                    val buf = codec.getOutputBuffer(idx)
                    val config = vInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                    if (buf != null && vInfo.size > 0 && !config) {
                        var pts = vInfo.presentationTimeUs - startNs / 1000
                        if (pts < 0) pts = 0
                        if (pts <= lastVideoPts) pts = lastVideoPts + 1
                        lastVideoPts = pts
                        writeSample(true, buf, vInfo, pts)
                    }
                    codec.releaseOutputBuffer(idx, false)
                    if (vInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                }
            }
        }
    }

    // ------------------------------------------------------------------ áudio

    /** Chamado pela thread do microfone a cada bloco de áudio. */
    fun onAudio(buf: ShortArray, n: Int, muted: Boolean) {
        val codec = audioCodec ?: return
        synchronized(audioLock) {
            if (audioFinished || !isRecording) return
            try {
                if (audioStartUs < 0) {
                    val chunkUs = n * 1_000_000L / SR
                    audioStartUs = ((System.nanoTime() - startNs) / 1000 - chunkUs).coerceAtLeast(0)
                }
                var off = 0
                var guard = 0
                while (off < n && guard++ < 50) {
                    val inIdx = codec.dequeueInputBuffer(5_000)
                    if (inIdx < 0) {
                        drainAudio(false)
                        continue
                    }
                    val inBuf = codec.getInputBuffer(inIdx) ?: continue
                    inBuf.clear()
                    inBuf.order(ByteOrder.nativeOrder())
                    val count = min(inBuf.remaining() / 2, n - off)
                    val sb = inBuf.asShortBuffer()
                    if (muted) repeat(count) { sb.put(0) } else sb.put(buf, off, count)
                    val pts = audioStartUs + audioSamples * 1_000_000L / SR
                    codec.queueInputBuffer(inIdx, 0, count * 2, pts, 0)
                    audioSamples += count
                    off += count
                }
                drainAudio(false)
                if (stopRequested) finishAudioLocked()
            } catch (e: Exception) {
                Log.e(TAG, "audio", e)
                audioFinished = true
                audioDone.countDown()
            }
        }
    }

    private fun finishAudioLocked() {
        val codec = audioCodec
        try {
            if (codec != null) {
                val inIdx = codec.dequeueInputBuffer(10_000)
                if (inIdx >= 0) {
                    val pts = audioStartUs.coerceAtLeast(0) + audioSamples * 1_000_000L / SR
                    codec.queueInputBuffer(inIdx, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                    drainAudio(true)
                }
            }
        } finally {
            audioFinished = true
            audioDone.countDown()
        }
    }

    private fun drainAudio(endOfStream: Boolean) {
        val codec = audioCodec ?: return
        var idle = 0
        while (true) {
            val idx = codec.dequeueOutputBuffer(aInfo, if (endOfStream) 10_000L else 0L)
            when {
                idx == MediaCodec.INFO_TRY_AGAIN_LATER -> {
                    if (!endOfStream || ++idle > 50) return
                }
                idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> synchronized(muxLock) {
                    if (!muxerStarted && !audioDisabled) {
                        audioTrack = muxer!!.addTrack(codec.outputFormat)
                        maybeStartMuxer()
                    }
                }
                idx >= 0 -> {
                    val buf = codec.getOutputBuffer(idx)
                    val config = aInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                    if (buf != null && aInfo.size > 0 && !config) {
                        var pts = aInfo.presentationTimeUs
                        if (pts <= lastAudioPts) pts = lastAudioPts + 1
                        lastAudioPts = pts
                        writeSample(false, buf, aInfo, pts)
                    }
                    codec.releaseOutputBuffer(idx, false)
                    if (aInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                }
            }
        }
    }

    // ------------------------------------------------------------------ muxer

    private fun writeSample(video: Boolean, buf: ByteBuffer, info: MediaCodec.BufferInfo, pts: Long) {
        val flags = info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME
        synchronized(muxLock) {
            val m = muxer ?: return
            if (!video && audioDisabled) return
            if (muxerStarted) {
                if (!video && audioTrack < 0) return
                val i = MediaCodec.BufferInfo().apply { set(info.offset, info.size, pts, flags) }
                m.writeSampleData(if (video) videoTrack else audioTrack, buf, i)
                if (video) wroteVideo = true
            } else {
                val arr = ByteArray(info.size)
                buf.position(info.offset)
                buf.limit(info.offset + info.size)
                buf.get(arr)
                pending.add(Pending(video, arr, pts, flags))
                // Se o áudio nunca chegar, grava só o vídeo para não acumular memória.
                if (withAudio && audioTrack < 0 && pending.count { it.video } > FPS * 3) {
                    audioDisabled = true
                    maybeStartMuxer()
                }
            }
        }
    }

    /** Precisa estar dentro de synchronized(muxLock). */
    private fun maybeStartMuxer() {
        if (muxerStarted) return
        if (videoTrack < 0) return
        if (withAudio && !audioDisabled && audioTrack < 0) return
        val m = muxer ?: return
        m.start()
        muxerStarted = true
        for (p in pending) {
            if (!p.video && (audioDisabled || audioTrack < 0)) continue
            val i = MediaCodec.BufferInfo().apply { set(0, p.data.size, p.pts, p.flags) }
            m.writeSampleData(if (p.video) videoTrack else audioTrack, ByteBuffer.wrap(p.data), i)
            if (p.video) wroteVideo = true
        }
        pending.clear()
    }

    // ------------------------------------------------------------------ final

    private fun finish() {
        try { videoDone.await(5, TimeUnit.SECONDS) } catch (_: InterruptedException) {}
        try { audioDone.await(2, TimeUnit.SECONDS) } catch (_: InterruptedException) {}

        val ok: Boolean
        synchronized(muxLock) { ok = muxerStarted && wroteVideo }
        releaseAll()
        isRecording = false

        var uri: Uri? = null
        var err = errorMsg
        if (err == null) {
            if (!ok) {
                err = "A gravação ficou curta demais."
            } else {
                try {
                    uri = GallerySaver.save(ctx, outFile)
                } catch (e: Exception) {
                    Log.e(TAG, "save", e)
                    err = "Não foi possível salvar o vídeo: ${e.message}"
                }
            }
        }
        outFile.delete()
        Handler(Looper.getMainLooper()).post { onFinished(uri, err) }
    }

    private fun releaseAll() {
        try { videoCodec?.stop() } catch (_: Exception) {}
        try { videoCodec?.release() } catch (_: Exception) {}
        videoCodec = null
        try { inputSurface?.release() } catch (_: Exception) {}
        inputSurface = null
        synchronized(audioLock) {
            audioFinished = true
            try { audioCodec?.stop() } catch (_: Exception) {}
            try { audioCodec?.release() } catch (_: Exception) {}
            audioCodec = null
        }
        synchronized(muxLock) {
            try { if (muxerStarted) muxer?.stop() } catch (e: Exception) { Log.e(TAG, "muxer stop", e) }
            try { muxer?.release() } catch (_: Exception) {}
            muxer = null
        }
        if (renderThread.isAlive) renderThread.quitSafely()
    }
}
