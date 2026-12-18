package com.pngtuber.studio.engine

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlin.math.max

/** Lê o microfone continuamente e entrega os blocos de áudio (PCM 16 bits, mono). */
class AudioMonitor(private val sink: (ShortArray, Int) -> Unit) {

    companion object {
        const val SAMPLE_RATE = 44100
    }

    @Volatile private var running = false
    private var thread: Thread? = null
    private var record: AudioRecord? = null

    @SuppressLint("MissingPermission")
    fun start(): Boolean {
        val min = AudioRecord.getMinBufferSize(
            SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT
        )
        if (min <= 0) return false
        val r = try {
            AudioRecord(
                MediaRecorder.AudioSource.MIC, SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, max(min, 8192)
            )
        } catch (e: Exception) {
            return false
        }
        if (r.state != AudioRecord.STATE_INITIALIZED) {
            r.release(); return false
        }
        try {
            r.startRecording()
        } catch (e: Exception) {
            r.release(); return false
        }
        record = r
        running = true
        thread = Thread({
            val buf = ShortArray(1024)
            while (running) {
                val n = r.read(buf, 0, buf.size)
                if (n > 0) sink(buf, n) else if (n < 0) Thread.sleep(10)
            }
        }, "pngtuber-mic").apply {
            priority = Thread.MAX_PRIORITY
            start()
        }
        return true
    }

    fun stop() {
        running = false
        try { record?.stop() } catch (_: Exception) {}
        try { thread?.join(600) } catch (_: InterruptedException) {}
        record?.release()
        record = null
        thread = null
    }
}
