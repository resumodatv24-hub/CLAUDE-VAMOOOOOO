package com.pngtuber.studio.record

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.SurfaceTexture
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.projection.MediaProjection
import android.net.Uri
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLExt
import android.opengl.EGLSurface
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.opengl.GLUtils
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.Surface
import com.pngtuber.studio.engine.AudioMonitor
import com.pngtuber.studio.render.AvatarRenderer
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Grava a tela do celular em MP4 (H.264 + AAC).
 *
 * A tela é capturada numa textura OpenGL e redesenhada no codificador. Isso permite
 * recortar o vídeo em 16:9 deixando de fora a faixa lateral onde ficam os botões de
 * expressão: você vê os botões, o vídeo não. O avatar flutuante entra no vídeo
 * porque está na tela.
 *
 * Modo "um app" ([composite] = true, Android 14+): o Android grava só o jogo, sem as janelas
 * flutuantes por cima. Aí o vídeo pega a tela inteira, os botões não aparecem, e o avatar é
 * desenhado aqui, no mesmo lugar e com a mesma animação da tela. No começo o gravador confere
 * se o usuário escolheu mesmo "Um app": um pontinho que pisca em vermelho/azul aparece na
 * captura? Então é a tela inteira, e o vídeo corta a borda dos botões em vez disso.
 *
 * Áudio: voz do microfone (entregue pelo Engine via [onAudio]) misturada com o som
 * interno do celular (jogos, vídeos), quando o Android permite.
 */
class ScreenRecorder(
    private val ctx: Context,
    private val projection: MediaProjection,
    private val plan: Plan,
    private val dpi: Int,
    fps: Int,
    private val withMic: Boolean,
    internalAudio: Boolean,
    /** Modo "um app": desenha o avatar no vídeo (veja acima). */
    private val composite: Boolean = false,
    /** Mostra (cor) ou tira (null) o pontinho de teste na tela. Chamado na thread principal. */
    private val onMarker: (Int?) -> Unit = {},
    private val onFinished: (uri: Uri?, error: String?) -> Unit,
) : AudioSink {

    /** Tamanhos: tela capturada (vw x vh, sempre deitada), largura do recorte e vídeo final. */
    data class Plan(val vw: Int, val vh: Int, val cropW: Int, val outW: Int, val outH: Int)

    companion object {
        private const val TAG = "ScreenRecorder"
        private const val AVC = MediaFormat.MIMETYPE_VIDEO_AVC
        private const val AAC = MediaFormat.MIMETYPE_AUDIO_AAC
        private const val SR = AudioMonitor.SAMPLE_RATE
        private const val EGL_RECORDABLE_ANDROID = 0x3142

        /**
         * @param dispW/dispH tamanho real da tela agora
         * @param stripPx largura da faixa de botões
         * @param hideStrip recortar o vídeo para deixar a faixa de fora
         */
        fun plan(dispW: Int, dispH: Int, stripPx: Int, hideStrip: Boolean, quality: String): Plan {
            val vw = max(dispW, dispH)
            val vh = min(dispW, dispH)
            val cropW = if (hideStrip) min(vw - stripPx, (vh * 16f / 9f).roundToInt()) else vw

            fun size(targetH: Int): Pair<Int, Int> {
                val h = min(targetH, vh) / 2 * 2
                val w = ((h.toFloat() * cropW / vh + 8) / 16).toInt() * 16
                return w to h
            }

            var s = size(if (quality == "1080") 1080 else 720)
            if (!isSupported(s.first, s.second)) s = size(720)
            if (!isSupported(s.first, s.second)) s = size(480)
            return Plan(vw, vh, cropW, s.first, s.second)
        }

        private fun isSupported(w: Int, h: Int): Boolean = try {
            MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.any { info ->
                info.isEncoder && info.supportedTypes.any { it.equals(AVC, true) } &&
                    info.getCapabilitiesForType(AVC).videoCapabilities.isSizeSupported(w, h)
            }
        } catch (e: Exception) {
            true
        }

        private const val VS = """
            uniform mat4 uTexM;
            attribute vec4 aPos;
            attribute vec4 aTex;
            varying vec2 vTex;
            void main() {
                gl_Position = aPos;
                vTex = (uTexM * aTex).xy;
            }
        """
        private const val VS2 = """
            attribute vec4 aPos;
            attribute vec2 aTex;
            varying vec2 vTex;
            void main() {
                gl_Position = aPos;
                vTex = aTex;
            }
        """
        private const val FS2 = """
            precision mediump float;
            varying vec2 vTex;
            uniform sampler2D sTex;
            void main() {
                gl_FragColor = texture2D(sTex, vTex);
            }
        """
        private val PROBE_COLORS = intArrayOf(0xFFFF0000.toInt(), 0xFF0000FF.toInt(), 0xFFFF0000.toInt())

        private const val FS = """
            #extension GL_OES_EGL_image_external : require
            precision mediump float;
            varying vec2 vTex;
            uniform samplerExternalOES sTex;
            void main() {
                gl_FragColor = texture2D(sTex, vTex);
            }
        """
    }

    private val outFile = File(
        ctx.cacheDir,
        "PNGTuber_" + SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date()) + ".mp4"
    )

    private val frameIntervalNs = 1_000_000_000L / fps.coerceIn(15, 60)
    private val fpsValue = fps.coerceIn(15, 60)

    // codificadores
    private var muxer: MediaMuxer? = null
    private var videoCodec: MediaCodec? = null
    private var inputSurface: Surface? = null
    private var audioCodec: MediaCodec? = null
    private var internalRecord: AudioRecord? = null
    private val wantInternal = internalAudio

    // muxer
    private val muxLock = Any()
    private var videoTrack = -1
    private var audioTrack = -1
    private var muxerStarted = false
    private var audioDisabled = false
    private var wroteVideo = false
    private var withAudio = false

    private class Pending(val video: Boolean, val data: ByteArray, val pts: Long, val flags: Int)
    private val pending = ArrayList<Pending>()

    // OpenGL
    private val glThread = HandlerThread("pngtuber-gl")
    private lateinit var gl: Handler
    private var eglDisplay: EGLDisplay = EGL14.EGL_NO_DISPLAY
    private var eglContext: EGLContext = EGL14.EGL_NO_CONTEXT
    private var eglSurface: EGLSurface = EGL14.EGL_NO_SURFACE
    private var program = 0
    private var aPos = 0
    private var aTex = 0
    private var uTexM = 0
    private var texId = 0
    private var surfaceTexture: SurfaceTexture? = null
    private var vdSurface: Surface? = null
    private var virtualDisplay: VirtualDisplay? = null
    private val texMatrix = FloatArray(16).also { android.opengl.Matrix.setIdentityM(it, 0) }
    private val posBuf = floatBuffer(floatArrayOf(-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f))
    private val texBuf = floatBuffer(FloatArray(8))
    private var lastDrawNs = 0L
    private var glReleased = false
    private val main = Handler(Looper.getMainLooper())

    // modo "um app": avatar desenhado no vídeo + teste do pontinho
    private var program2 = 0
    private var a2Pos = 0
    private var a2Tex = 0
    private var avatarTex = 0
    private var avatarTexSize = 0
    private var avatarBmp: Bitmap? = null
    private var avatarCanvas: Canvas? = null
    private val avatarRenderer by lazy { AvatarRenderer(true) }
    private val avPos = floatBuffer(FloatArray(8))
    private val avTex = floatBuffer(floatArrayOf(0f, 1f, 1f, 1f, 0f, 0f, 1f, 0f))
    @Volatile private var avatarRect: FloatArray? = null
    private var probeFbo = 0
    private var probeTex = 0
    private val probeTexBuf = floatBuffer(FloatArray(8))
    private val probePixel = ByteBuffer.allocateDirect(4).order(ByteOrder.nativeOrder())
    @Volatile private var markerU = -1f
    @Volatile private var markerV = -1f
    private var gotFrame = false
    private var probeStep = -1
    private var probeHits = 0
    private var probeDeadlineNs = 0L
    private var nextRenderNs = 0L

    /** No modo "um app": o usuário escolheu gravar a tela inteira, então o vídeo cortou a borda dos botões. */
    @Volatile var fullDisplayDetected = false
        private set

    // faixa de botões a evitar, em pixels da captura
    @Volatile private var hasAvoid = false
    @Volatile private var avoidA = 0f
    @Volatile private var avoidB = 0f

    // tempo / estado
    private var startNs = 0L
    /** Tempo zero do vídeo e do áudio. No modo "um app" começa depois do teste do pontinho. */
    @Volatile private var ptsBaseNs = 0L
    @Volatile private var mediaReady = true
    private var lastVideoPts = -1L
    private var lastAudioPts = -1L
    private val vInfo = MediaCodec.BufferInfo()
    private val aInfo = MediaCodec.BufferInfo()
    @Volatile private var stopRequested = false
    @Volatile var isRecording = false
        private set
    @Volatile private var errorMsg: String? = null

    private val videoDone = CountDownLatch(1)
    private lateinit var audioDone: CountDownLatch
    private val audioLock = Any()
    private var audioFinished = false
    private var audioSamples = 0L
    private var audioStartUs = -1L
    private var mixBuf = ShortArray(4096)
    private var intBuf = ShortArray(4096)
    private var pumpThread: Thread? = null

    val startedAtNs: Long get() = startNs

    // ================================================================== início

    fun start() {
        try {
            setupInternalAudio()
            withAudio = withMic || internalRecord != null
            audioFinished = !withAudio
            audioDone = CountDownLatch(if (withAudio) 1 else 0)

            muxer = MediaMuxer(outFile.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

            val bitrate = (plan.outW.toLong() * plan.outH * fpsValue * 0.12).toInt().coerceIn(2_000_000, 20_000_000)
            val vf = MediaFormat.createVideoFormat(AVC, plan.outW, plan.outH).apply {
                setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
                setInteger(MediaFormat.KEY_FRAME_RATE, fpsValue)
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

            startNs = System.nanoTime()
            ptsBaseNs = startNs
            mediaReady = !composite
            isRecording = true

            glThread.start()
            gl = Handler(glThread.looper)
            val ready = CountDownLatch(1)
            var glError: Throwable? = null
            gl.post {
                try {
                    setupGl()
                    virtualDisplay = projection.createVirtualDisplay(
                        "PNGTuber", plan.vw, plan.vh, dpi,
                        DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                        vdSurface, null, null
                    )
                    if (composite) gl.postDelayed(probeTick, 300)
                } catch (t: Throwable) {
                    glError = t
                }
                ready.countDown()
            }
            if (!ready.await(5, TimeUnit.SECONDS)) throw IllegalStateException("OpenGL não respondeu")
            glError?.let { throw it }

            internalRecord?.startRecording()
            if (internalRecord != null && !withMic) startPump()
        } catch (e: Throwable) {
            isRecording = false
            if (glThread.isAlive) {
                val released = CountDownLatch(1)
                gl.post { releaseGl(); released.countDown() }
                released.await(2, TimeUnit.SECONDS)
                glThread.quitSafely()
            }
            releaseCodecs()
            outFile.delete()
            throw e
        }
    }

    @SuppressLint("MissingPermission")
    private fun setupInternalAudio() {
        if (!wantInternal || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        internalRecord = try {
            val config = AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()
            AudioRecord.Builder()
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(SR)
                        .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
                        .build()
                )
                .setBufferSizeInBytes(SR * 2)
                .setAudioPlaybackCaptureConfig(config)
                .build()
                .takeIf { it.state == AudioRecord.STATE_INITIALIZED }
        } catch (e: Exception) {
            Log.w(TAG, "sem áudio interno", e)
            null
        }
    }

    // ================================================================== OpenGL

    private fun setupGl() {
        eglDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
        val ver = IntArray(2)
        check(EGL14.eglInitialize(eglDisplay, ver, 0, ver, 1)) { "eglInitialize" }
        val attribs = intArrayOf(
            EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
            EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
            EGL_RECORDABLE_ANDROID, 1,
            EGL14.EGL_NONE
        )
        val configs = arrayOfNulls<EGLConfig>(1)
        val num = IntArray(1)
        check(EGL14.eglChooseConfig(eglDisplay, attribs, 0, configs, 0, 1, num, 0) && num[0] > 0) { "eglChooseConfig" }
        eglContext = EGL14.eglCreateContext(
            eglDisplay, configs[0], EGL14.EGL_NO_CONTEXT,
            intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0
        )
        check(eglContext != EGL14.EGL_NO_CONTEXT) { "eglCreateContext" }
        eglSurface = EGL14.eglCreateWindowSurface(eglDisplay, configs[0], inputSurface, intArrayOf(EGL14.EGL_NONE), 0)
        check(eglSurface != EGL14.EGL_NO_SURFACE) { "eglCreateWindowSurface" }
        check(EGL14.eglMakeCurrent(eglDisplay, eglSurface, eglSurface, eglContext)) { "eglMakeCurrent" }

        program = buildProgram()
        aPos = GLES20.glGetAttribLocation(program, "aPos")
        aTex = GLES20.glGetAttribLocation(program, "aTex")
        uTexM = GLES20.glGetUniformLocation(program, "uTexM")

        val t = IntArray(1)
        GLES20.glGenTextures(1, t, 0)
        texId = t[0]
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texId)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)

        if (composite) setupComposite()

        val st = SurfaceTexture(texId)
        st.setDefaultBufferSize(plan.vw, plan.vh)
        st.setOnFrameAvailableListener({ onFrame() }, gl)
        surfaceTexture = st
        vdSurface = Surface(st)
    }

    private fun setupComposite() {
        program2 = buildProgram(VS2, FS2)
        a2Pos = GLES20.glGetAttribLocation(program2, "aPos")
        a2Tex = GLES20.glGetAttribLocation(program2, "aTex")

        val t = IntArray(2)
        GLES20.glGenTextures(2, t, 0)
        avatarTex = t[0]
        probeTex = t[1]
        for (id in t) {
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, id)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
        }
        // 1x1 pixel onde o teste lê a cor do pontinho na captura
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, probeTex)
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, 1, 1, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null)
        val f = IntArray(1)
        GLES20.glGenFramebuffers(1, f, 0)
        probeFbo = f[0]
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, probeFbo)
        GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, probeTex, 0)
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0)
    }

    private fun buildProgram(vs: String = VS, fs: String = FS): Int {
        fun shader(type: Int, src: String): Int {
            val s = GLES20.glCreateShader(type)
            GLES20.glShaderSource(s, src)
            GLES20.glCompileShader(s)
            val ok = IntArray(1)
            GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0)
            check(ok[0] != 0) { "shader: " + GLES20.glGetShaderInfoLog(s) }
            return s
        }
        val p = GLES20.glCreateProgram()
        GLES20.glAttachShader(p, shader(GLES20.GL_VERTEX_SHADER, vs))
        GLES20.glAttachShader(p, shader(GLES20.GL_FRAGMENT_SHADER, fs))
        GLES20.glLinkProgram(p)
        val ok = IntArray(1)
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0)
        check(ok[0] != 0) { "link: " + GLES20.glGetProgramInfoLog(p) }
        return p
    }

    /** Novo quadro da tela chegou (thread do OpenGL). */
    private fun onFrame() {
        if (glReleased || stopRequested) return
        try {
            val st = surfaceTexture ?: return
            st.updateTexImage()
            if (composite) {
                // Neste modo quem desenha é o relógio (renderTick), para o avatar animar mesmo com o jogo parado.
                st.getTransformMatrix(texMatrix)
                gotFrame = true
                return
            }
            val now = System.nanoTime()
            if (lastDrawNs != 0L && now - lastDrawNs < frameIntervalNs * 85 / 100) return
            lastDrawNs = now
            st.getTransformMatrix(texMatrix)
            drawFrame()
            EGLExt.eglPresentationTimeANDROID(eglDisplay, eglSurface, now - ptsBaseNs)
            EGL14.eglSwapBuffers(eglDisplay, eglSurface)
            drainVideo(false)
        } catch (e: Exception) {
            Log.e(TAG, "frame", e)
            errorMsg = "Erro ao gravar: ${e.message}"
            Handler(Looper.getMainLooper()).post { stop() }
        }
    }

    // ------------------------------------------------------------ modo "um app"

    private val probeTick = Runnable { probe() }
    private val renderTick = object : Runnable {
        override fun run() = renderLoop()
    }

    /** Teste do pontinho: ele aparece na captura? (Se aparece, a captura é da tela inteira.) */
    private fun probe() {
        if (glReleased || stopRequested) return
        val now = System.nanoTime()
        if (probeStep < 0) {
            probeStep = 0
            probeDeadlineNs = now + 3_000_000_000L
            val c = PROBE_COLORS[0]
            main.post { onMarker(c) }
            gl.postDelayed(probeTick, 350)
            return
        }
        val px = readProbe()
        if (px == null && now < probeDeadlineNs) {
            gl.postDelayed(probeTick, 100)
            return
        }
        if (px != null && sameColor(px, PROBE_COLORS[probeStep])) probeHits++
        probeStep++
        if (probeStep < PROBE_COLORS.size && now < probeDeadlineNs) {
            val c = PROBE_COLORS[probeStep]
            main.post { onMarker(c) }
            gl.postDelayed(probeTick, 350)
            return
        }
        fullDisplayDetected = probeHits >= 2
        Log.i(TAG, "teste do pontinho: $probeHits acertos, tela inteira = $fullDisplayDetected")
        main.post { onMarker(null) }
        // O vídeo e o áudio começam agora.
        ptsBaseNs = System.nanoTime()
        nextRenderNs = ptsBaseNs
        mediaReady = true
        gl.post(renderTick)
    }

    private fun sameColor(px: IntArray, c: Int): Boolean {
        val r = (c shr 16) and 0xFF
        val b = c and 0xFF
        fun near(v: Int, want: Int) = if (want > 128) v > 170 else v < 100
        return near(px[0], r) && near(px[1], 0) && near(px[2], b)
    }

    /** Cor (r, g, b) da captura no lugar do pontinho, ou null se ainda não dá para ler. */
    private fun readProbe(): IntArray? {
        if (!gotFrame || markerU < 0f) return null
        val u = markerU
        val v = markerV
        probeTexBuf.position(0)
        probeTexBuf.put(floatArrayOf(u, v, u, v, u, v, u, v)).position(0)
        posBuf.position(0)
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, probeFbo)
        GLES20.glViewport(0, 0, 1, 1)
        drawCapture(probeTexBuf)
        probePixel.clear()
        GLES20.glReadPixels(0, 0, 1, 1, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, probePixel)
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0)
        return intArrayOf(
            probePixel.get(0).toInt() and 0xFF,
            probePixel.get(1).toInt() and 0xFF,
            probePixel.get(2).toInt() and 0xFF,
        )
    }

    /** Desenha um quadro no ritmo do fps escolhido (modo "um app"). */
    private fun renderLoop() {
        if (glReleased || stopRequested) return
        try {
            val now = System.nanoTime()
            drawFrame()
            EGLExt.eglPresentationTimeANDROID(eglDisplay, eglSurface, now - ptsBaseNs)
            EGL14.eglSwapBuffers(eglDisplay, eglSurface)
            drainVideo(false)
        } catch (e: Exception) {
            Log.e(TAG, "frame", e)
            errorMsg = "Erro ao gravar: ${e.message}"
            main.post { stop() }
            return
        }
        nextRenderNs += frameIntervalNs
        val after = System.nanoTime()
        if (nextRenderNs < after) nextRenderNs = after
        gl.postDelayed(renderTick, (nextRenderNs - after) / 1_000_000L)
    }

    // ------------------------------------------------------------ posições vindas da tela

    /** Converte pixels da tela atual em pixels da captura (a tela é encaixada mantendo a proporção). */
    private fun toCapture(dispW: Int, dispH: Int): FloatArray {
        val s = min(plan.vw.toFloat() / dispW, plan.vh.toFloat() / dispH)
        return floatArrayOf(s, (plan.vw - dispW * s) / 2f, (plan.vh - dispH * s) / 2f)
    }

    /** Diz onde está a faixa de botões (em pixels da tela atual) para o recorte evitá-la. */
    fun setStrip(left: Int, right: Int, dispW: Int, dispH: Int) {
        if (right <= left || dispW <= 0 || dispH <= 0) {
            hasAvoid = false
            return
        }
        val (s, ox) = toCapture(dispW, dispH)
        avoidA = ox + left * s
        avoidB = ox + right * s
        hasAvoid = true
    }

    /** Onde está o avatar flutuante na tela (canto de cima à esquerda e tamanho), para desenhá-lo no vídeo. */
    fun setAvatar(x: Int, y: Int, size: Int, dispW: Int, dispH: Int) {
        if (size <= 0 || dispW <= 0 || dispH <= 0) return
        val (s, ox, oy) = toCapture(dispW, dispH)
        avatarRect = floatArrayOf(ox + x * s, oy + y * s, size * s)
    }

    /** Onde está o centro do pontinho de teste na tela. */
    fun setMarker(x: Float, y: Float, dispW: Int, dispH: Int) {
        if (dispW <= 0 || dispH <= 0) return
        val (s, ox, oy) = toCapture(dispW, dispH)
        markerV = 1f - (oy + y * s) / plan.vh
        markerU = (ox + x * s) / plan.vw
    }

    private fun cropLeft(): Float {
        val vw = plan.vw.toFloat()
        val cw = plan.cropW.toFloat()
        if (cw >= vw) return 0f
        val center = (vw - cw) / 2f
        if (!hasAvoid) return center
        val a = avoidA
        val b = avoidB
        return if ((a + b) / 2f > vw / 2f) {
            // faixa à direita: centraliza o recorte no espaço à esquerda dela
            if (a >= cw) ((a - cw) / 2f).coerceAtLeast(0f) else center
        } else {
            // faixa à esquerda
            val space = vw - b
            if (space >= cw) b + (space - cw) / 2f else center
        }
    }

    /**
     * Pedaço da captura que vai para o vídeo: (x, y, largura, altura) em pixels da captura.
     * - Recorte 16:9: ao lado da faixa de botões.
     * - Tela inteira (com botões, ou modo "um app"): tudo.
     * - Modo "um app", mas o usuário escolheu a tela inteira: tira a faixa e corta um pouco
     *   em cima e embaixo, para manter o formato do vídeo.
     */
    private fun sourceRect(): FloatArray {
        val vw = plan.vw.toFloat()
        val vh = plan.vh.toFloat()
        if (!composite) return floatArrayOf(cropLeft(), 0f, plan.cropW.toFloat(), vh)
        if (!fullDisplayDetected || !hasAvoid) return floatArrayOf(0f, 0f, vw, vh)
        val a = avoidA
        val b = avoidB
        val right = (a + b) / 2f > vw / 2f
        val x = if (right) 0f else b.coerceIn(0f, vw - 1f)
        val w = if (right) a.coerceIn(1f, vw) else vw - x
        val h = (w * plan.outH / plan.outW).coerceAtMost(vh)
        return floatArrayOf(x, (vh - h) / 2f, w, h)
    }

    private fun drawFrame() {
        val (sx, sy, sw, sh) = sourceRect()
        val l = sx / plan.vw
        val r = (sx + sw) / plan.vw
        val bottom = 1f - (sy + sh) / plan.vh
        val top = 1f - sy / plan.vh
        texBuf.position(0)
        texBuf.put(floatArrayOf(l, bottom, r, bottom, l, top, r, top)).position(0)

        GLES20.glViewport(0, 0, plan.outW, plan.outH)
        GLES20.glClearColor(0f, 0f, 0f, 1f)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
        drawCapture(texBuf)
        if (composite && !fullDisplayDetected) drawAvatar(sx, sy, sw, sh)
    }

    /** Desenha a textura da captura no destino atual, com as coordenadas de textura dadas. */
    private fun drawCapture(tex: FloatBuffer) {
        posBuf.position(0)
        tex.position(0)
        GLES20.glUseProgram(program)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texId)
        GLES20.glUniformMatrix4fv(uTexM, 1, false, texMatrix, 0)
        GLES20.glEnableVertexAttribArray(aPos)
        GLES20.glVertexAttribPointer(aPos, 2, GLES20.GL_FLOAT, false, 8, posBuf)
        GLES20.glEnableVertexAttribArray(aTex)
        GLES20.glVertexAttribPointer(aTex, 2, GLES20.GL_FLOAT, false, 8, tex)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        GLES20.glDisableVertexAttribArray(aPos)
        GLES20.glDisableVertexAttribArray(aTex)
    }

    /** Desenha o avatar animado por cima do jogo, no mesmo lugar onde ele está na tela. */
    private fun drawAvatar(sx: Float, sy: Float, sw: Float, sh: Float) {
        val rect = avatarRect ?: return
        val kx = plan.outW / sw
        val ky = plan.outH / sh
        val aw = rect[2] * kx
        val ah = rect[2] * ky
        val size = aw.roundToInt().coerceIn(16, 1024)
        val ox = (rect[0] - sx) * kx
        val oy = (rect[1] - sy) * ky

        var bmp = avatarBmp
        if (bmp == null || bmp.width != size) {
            bmp?.recycle()
            bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            avatarBmp = bmp
            avatarCanvas = Canvas(bmp)
        }
        bmp.eraseColor(0)
        avatarRenderer.draw(avatarCanvas!!, size, size, SystemClock.uptimeMillis())

        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, avatarTex)
        if (avatarTexSize != size) {
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bmp, 0)
            avatarTexSize = size
        } else {
            GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, bmp)
        }

        val x0 = ox / plan.outW * 2f - 1f
        val x1 = (ox + aw) / plan.outW * 2f - 1f
        val yTop = 1f - oy / plan.outH * 2f
        val yBot = 1f - (oy + ah) / plan.outH * 2f
        avPos.position(0)
        avPos.put(floatArrayOf(x0, yBot, x1, yBot, x0, yTop, x1, yTop)).position(0)
        avTex.position(0)

        GLES20.glEnable(GLES20.GL_BLEND)
        // O Bitmap do Android já vem com o alfa pré-multiplicado.
        GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA)
        GLES20.glUseProgram(program2)
        GLES20.glEnableVertexAttribArray(a2Pos)
        GLES20.glVertexAttribPointer(a2Pos, 2, GLES20.GL_FLOAT, false, 8, avPos)
        GLES20.glEnableVertexAttribArray(a2Tex)
        GLES20.glVertexAttribPointer(a2Tex, 2, GLES20.GL_FLOAT, false, 8, avTex)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        GLES20.glDisableVertexAttribArray(a2Pos)
        GLES20.glDisableVertexAttribArray(a2Tex)
        GLES20.glDisable(GLES20.GL_BLEND)
    }

    private fun finishVideoOnGl() {
        try {
            try { virtualDisplay?.release() } catch (_: Exception) {}
            virtualDisplay = null
            videoCodec?.signalEndOfInputStream()
            drainVideo(true)
        } catch (e: Exception) {
            Log.e(TAG, "finishVideo", e)
        } finally {
            releaseGl()
            videoDone.countDown()
        }
    }

    private fun releaseGl() {
        if (glReleased) return
        glReleased = true
        gl.removeCallbacks(probeTick)
        gl.removeCallbacks(renderTick)
        if (composite) main.post { onMarker(null) }
        avatarBmp?.recycle()
        avatarBmp = null
        try { surfaceTexture?.setOnFrameAvailableListener(null) } catch (_: Exception) {}
        try { virtualDisplay?.release() } catch (_: Exception) {}
        virtualDisplay = null
        try { vdSurface?.release() } catch (_: Exception) {}
        try { surfaceTexture?.release() } catch (_: Exception) {}
        if (eglDisplay != EGL14.EGL_NO_DISPLAY) {
            EGL14.eglMakeCurrent(eglDisplay, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
            if (eglSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(eglDisplay, eglSurface)
            if (eglContext != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(eglDisplay, eglContext)
            EGL14.eglReleaseThread()
            EGL14.eglTerminate(eglDisplay)
        }
        eglDisplay = EGL14.EGL_NO_DISPLAY
        eglSurface = EGL14.EGL_NO_SURFACE
        eglContext = EGL14.EGL_NO_CONTEXT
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
                        var pts = vInfo.presentationTimeUs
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

    // ================================================================== áudio

    /** Voz do microfone (thread do microfone). Mistura com o som interno, se houver. */
    override fun onAudio(buf: ShortArray, n: Int, muted: Boolean) {
        if (!withMic) return
        synchronized(audioLock) {
            if (audioFinished || !isRecording) return
            if (mixBuf.size < n) { mixBuf = ShortArray(n); intBuf = ShortArray(n) }
            if (!mediaReady) {
                // Ainda no teste do pontinho: descarta o som para não acumular atraso.
                internalRecord?.read(intBuf, 0, n, AudioRecord.READ_NON_BLOCKING)
                return
            }
            var got = 0
            internalRecord?.let {
                got = it.read(intBuf, 0, n, AudioRecord.READ_NON_BLOCKING).coerceAtLeast(0)
            }
            for (i in 0 until n) {
                var v = if (muted) 0 else buf[i].toInt()
                if (i < got) v += intBuf[i]
                mixBuf[i] = v.coerceIn(-32768, 32767).toShort()
            }
            encodePcmLocked(mixBuf, n)
        }
    }

    /** Sem microfone: lê só o som interno numa thread própria. */
    private fun startPump() {
        val rec = internalRecord ?: return
        pumpThread = Thread({
            val b = ShortArray(1024)
            while (isRecording && !audioFinished) {
                val n = rec.read(b, 0, b.size)
                if (n > 0) synchronized(audioLock) {
                    if (!audioFinished && mediaReady) encodePcmLocked(b, n)
                } else Thread.sleep(5)
            }
        }, "pngtuber-internal-audio").apply { start() }
    }

    private fun encodePcmLocked(pcm: ShortArray, n: Int) {
        val codec = audioCodec ?: return
        try {
            if (audioStartUs < 0) {
                val chunkUs = n * 1_000_000L / SR
                audioStartUs = ((System.nanoTime() - ptsBaseNs) / 1000 - chunkUs).coerceAtLeast(0)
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
                inBuf.asShortBuffer().put(pcm, off, count)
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

    // ================================================================== muxer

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
                // Se o áudio não chegar, grava só o vídeo para não acumular memória.
                if (withAudio && audioTrack < 0 && pending.count { it.video } > fpsValue * 3) {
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

    // ================================================================== fim

    fun stop() {
        if (!isRecording || stopRequested) return
        stopRequested = true
        gl.post { finishVideoOnGl() }
        Thread({ finish() }, "pngtuber-rec-finish").start()
    }

    private fun finish() {
        try { videoDone.await(5, TimeUnit.SECONDS) } catch (_: InterruptedException) {}
        try { audioDone.await(2, TimeUnit.SECONDS) } catch (_: InterruptedException) {}

        val ok: Boolean
        synchronized(muxLock) { ok = muxerStarted && wroteVideo }
        releaseCodecs()
        isRecording = false
        glThread.quitSafely()

        var uri: Uri? = null
        var err = errorMsg
        if (!ok && err == null) err = "A gravação ficou curta demais."
        if (ok) {
            try {
                uri = GallerySaver.save(ctx, outFile)
                err = null
            } catch (e: Exception) {
                Log.e(TAG, "save", e)
                err = "Não foi possível salvar o vídeo: ${e.message}"
            }
        }
        outFile.delete()
        Handler(Looper.getMainLooper()).post { onFinished(uri, err) }
    }

    private fun releaseCodecs() {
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
            try { internalRecord?.stop() } catch (_: Exception) {}
            try { internalRecord?.release() } catch (_: Exception) {}
            internalRecord = null
        }
        synchronized(muxLock) {
            try { if (muxerStarted) muxer?.stop() } catch (e: Exception) { Log.e(TAG, "muxer stop", e) }
            try { muxer?.release() } catch (_: Exception) {}
            muxer = null
        }
    }

    private fun floatBuffer(a: FloatArray): FloatBuffer =
        ByteBuffer.allocateDirect(a.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
            put(a); position(0)
        }
}
