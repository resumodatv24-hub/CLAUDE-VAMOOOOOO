package com.pngtuber.studio.engine

import android.Manifest
import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.preference.PreferenceManager
import com.pngtuber.studio.R
import com.pngtuber.studio.data.AvatarRepository
import com.pngtuber.studio.data.Expression
import com.pngtuber.studio.data.ImageStore
import com.pngtuber.studio.record.AudioSink
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.sqrt

/** O coração do app: avatar, configurações, microfone e gravação. */
object Engine {

    lateinit var app: Context
        private set
    lateinit var images: ImageStore
        private set
    lateinit var repo: AvatarRepository
        private set
    lateinit var prefs: SharedPreferences
        private set

    @Volatile
    var settings: Settings = Settings.load(EmptyPrefs)
        private set

    val state = AvatarState()

    /** Microfone mudo: o avatar não fala e o vídeo grava silêncio. */
    @Volatile var muted = false

    /** Gravação em andamento (recebe o áudio do microfone). */
    @Volatile var recorder: AudioSink? = null

    private var monitor: AudioMonitor? = null
    private var micUsers = 0
    private var lastLoudAt = 0L
    private val main = Handler(Looper.getMainLooper())
    private val exprListeners = CopyOnWriteArrayList<() -> Unit>()

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { p, _ ->
        settings = Settings.load(p)
    }

    fun init(ctx: Context) {
        app = ctx.applicationContext
        PreferenceManager.setDefaultValues(app, R.xml.preferences, false)
        prefs = PreferenceManager.getDefaultSharedPreferences(app)
        settings = Settings.load(prefs)
        prefs.registerOnSharedPreferenceChangeListener(prefListener)

        images = ImageStore(File(app.filesDir, "images"))
        repo = AvatarRepository(File(app.filesDir, "avatar.json"), images)
        repo.load()

        // Versões antigas vinham com um bichinho de exemplo: remove se ele ainda estiver lá.
        if (!prefs.getBoolean("sample_removed", false)) {
            val sample = listOf("Normal", "Feliz", "Surpreso", "Bravo", "Triste")
            if (repo.expressions.map { it.name } == sample) repo.replaceAll(emptyList())
            prefs.edit().putBoolean("sample_removed", true).apply()
        }
        if (repo.expressions.isEmpty()) resetToEmpty()
    }

    /** Apaga tudo e deixa uma expressão vazia, pronta para receber as imagens. */
    fun resetToEmpty() {
        repo.replaceAll(listOf(Expression(name = "Normal", emoji = "🙂")))
        setExpression(0)
    }

    /** O avatar ainda não tem nenhuma imagem. */
    fun hasNoImages(): Boolean = repo.expressions.all { it.idle == null && it.talk == null }

    fun reloadSettings() {
        settings = Settings.load(prefs)
    }

    // ---------- Expressões ----------

    fun addExpressionListener(l: () -> Unit) = exprListeners.add(l)
    fun removeExpressionListener(l: () -> Unit) = exprListeners.remove(l)

    fun currentIndex(): Int {
        val n = repo.expressions.size
        return if (n == 0) 0 else state.exprIndex.coerceIn(0, n - 1)
    }

    fun setExpression(index: Int) {
        val n = repo.expressions.size
        if (n == 0) return
        val i = index.coerceIn(0, n - 1)
        if (i != state.exprIndex) {
            state.exprIndex = i
            state.exprChangedAt = SystemClock.uptimeMillis()
        }
        main.post { exprListeners.forEach { it() } }
    }

    fun nextExpression() {
        val n = repo.expressions.size
        if (n > 0) setExpression((currentIndex() + 1) % n)
    }

    fun prevExpression() {
        val n = repo.expressions.size
        if (n > 0) setExpression((currentIndex() - 1 + n) % n)
    }

    // ---------- Microfone ----------

    fun hasMicPermission() = ContextCompat.checkSelfPermission(
        app, Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED

    val micActive: Boolean get() = monitor != null

    /** Liga o microfone (com contagem de quem está usando). */
    @Synchronized
    fun acquireMic(): Boolean {
        if (!hasMicPermission()) return false
        if (monitor == null) {
            val m = AudioMonitor(::onPcm)
            if (!m.start()) return false
            monitor = m
        }
        micUsers++
        return true
    }

    @Synchronized
    fun releaseMic() {
        if (micUsers > 0) micUsers--
        if (micUsers == 0) {
            monitor?.stop()
            monitor = null
            state.talking = false
            state.shouting = false
            state.level = 0f
        }
    }

    private fun onPcm(buf: ShortArray, n: Int) {
        var sum = 0.0
        for (i in 0 until n) {
            val v = buf[i].toDouble()
            sum += v * v
        }
        val rms = sqrt(sum / n)
        val db = 20 * log10(rms / 32768.0 + 1e-9)
        val raw = ((db + 60) / 60).toFloat().coerceIn(0f, 1f)
        val lvl = if (muted) 0f else raw

        state.level = max(lvl, state.level * 0.82f)

        val s = settings
        val now = SystemClock.uptimeMillis()
        if (lvl >= s.threshold && lvl > 0f) {
            lastLoudAt = now
            if (!state.talking) {
                state.talking = true
                state.talkStartAt = now
            }
        } else if (state.talking && now - lastLoudAt > s.holdMs) {
            state.talking = false
        }
        state.shouting = state.talking && lvl >= s.shoutLevel

        recorder?.onAudio(buf, n, muted)
    }

    private object EmptyPrefs : SharedPreferences {
        override fun getAll(): MutableMap<String, *> = mutableMapOf<String, Any>()
        override fun getString(key: String?, defValue: String?) = defValue
        override fun getStringSet(key: String?, defValues: MutableSet<String>?) = defValues
        override fun getInt(key: String?, defValue: Int) = defValue
        override fun getLong(key: String?, defValue: Long) = defValue
        override fun getFloat(key: String?, defValue: Float) = defValue
        override fun getBoolean(key: String?, defValue: Boolean) = defValue
        override fun contains(key: String?) = false
        override fun edit(): SharedPreferences.Editor = throw UnsupportedOperationException()
        override fun registerOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}
        override fun unregisterOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}
    }
}
