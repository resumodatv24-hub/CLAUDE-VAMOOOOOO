package com.pngtuber.studio.engine

import kotlin.random.Random

/**
 * Estado ao vivo do avatar: se está falando, gritando, qual expressão,
 * e o controle do pulinho e da piscada. Compartilhado entre a tela e o gravador,
 * então os dois sempre mostram exatamente a mesma coisa.
 */
class AvatarState {
    @Volatile var talking = false
    @Volatile var shouting = false
    /** Nível do microfone para o medidor (0..1), com queda suave. */
    @Volatile var level = 0f
    @Volatile var exprIndex = 0
    @Volatile var talkStartAt = -100_000L
    @Volatile var exprChangedAt = -100_000L
    /** Modo de teste: finge que está falando em ciclos, sem microfone. */
    @Volatile var demoTalk = false

    private var hopStart = -100_000L
    private var nextBlinkAt = 0L
    private var blinkEndAt = 0L

    fun isTalking(now: Long): Boolean = if (demoTalk) (now % 900) < 500 else talking

    private fun lastTalkStart(now: Long): Long = if (demoTalk) now - now % 900 else talkStartAt

    @Synchronized
    fun isBlinking(now: Long): Boolean {
        if (nextBlinkAt == 0L) nextBlinkAt = now + 1500
        if (now >= nextBlinkAt) {
            blinkEndAt = now + 130
            // de vez em quando uma piscada dupla
            nextBlinkAt = if (Random.nextInt(6) == 0) now + 260 else now + Random.nextLong(2200, 5500)
        }
        return now < blinkEndAt
    }

    /** Progresso do pulinho (0..1) ou -1 quando não está pulando. */
    @Synchronized
    fun hopProgress(now: Long, s: Settings, talking: Boolean): Float {
        if (s.bounceMode == "off") return -1f
        val dur = s.bounceDuration
        val ts = lastTalkStart(now)
        if (ts > hopStart) hopStart = ts
        if (s.bounceMode == "continuous" && talking && now - hopStart > dur + 90) hopStart = now
        val p = (now - hopStart).toFloat() / dur
        return if (p in 0f..1f) p else -1f
    }
}
