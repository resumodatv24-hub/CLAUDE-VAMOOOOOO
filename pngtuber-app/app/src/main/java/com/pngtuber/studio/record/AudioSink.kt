package com.pngtuber.studio.record

/** Quem recebe o áudio do microfone durante uma gravação. */
interface AudioSink {
    /** Chamado pela thread do microfone a cada bloco (PCM 16 bits, mono, 44,1 kHz). */
    fun onAudio(buf: ShortArray, n: Int, muted: Boolean)
}
