package com.pngtuber.studio.engine

import android.content.SharedPreferences
import android.os.Build

/** Chaves das preferências (as mesmas usadas em res/xml/preferences.xml). */
object Keys {
    const val MIC_SENSITIVITY = "mic_sensitivity"
    const val HOLD_MS = "hold_ms"
    const val SHOUT_LEVEL = "shout_level"
    const val BOUNCE_MODE = "bounce_mode"
    const val BOUNCE_HEIGHT = "bounce_height"
    const val BOUNCE_DURATION = "bounce_duration"
    const val BREATHING = "breathing"
    const val BLINK = "blink"
    const val EXPR_POP = "expr_pop"
    const val SHAKE = "shake"
    const val DIM_IDLE = "dim_idle"
    const val MIRROR = "mirror"
    const val VIDEO_QUALITY = "video_quality"
    const val VIDEO_FPS = "video_fps"
    const val INTERNAL_AUDIO = "internal_audio"
    /** Antiga chave (liga/desliga): só lida para migrar para [VIDEO_MODE]. */
    const val HIDE_CONTROLS = "hide_controls_in_video"
    /** Como os botões saem do vídeo: "app", "crop" ou "full" (veja [Settings.videoMode]). */
    const val VIDEO_MODE = "video_mode"
    const val STRIP_SIDE = "strip_side"
    const val VOLUME_KEYS = "volume_keys"
    const val OVERLAY_SIZE = "overlay_size"
    /** "free" (arrasta com o dedo), "here" (fixo onde foi deixado) ou um canto: "bl", "br", "tl", "tr". */
    const val AVATAR_POSITION = "avatar_position"
    /** Último lugar do avatar, em fração (0..1) da área livre, para lembrar entre uma gravação e outra. */
    const val AVATAR_FX = "avatar_fx"
    const val AVATAR_FY = "avatar_fy"
}

/** Foto (imutável) das configurações. Recarregada sempre que algo muda. */
data class Settings(
    /** Sensibilidade do microfone, 0..100 (maior = abre a boca com voz mais baixa). */
    val sensitivity: Int,
    val holdMs: Int,
    val shoutLevel: Float,
    val bounceMode: String,
    val bounceHeight: Float,
    val bounceDuration: Int,
    val breathing: Boolean,
    val blink: Boolean,
    val exprPop: Boolean,
    val shake: Boolean,
    val dimIdle: Boolean,
    val mirror: Boolean,
    val videoQuality: String,
    val videoFps: Int,
    val internalAudio: Boolean,
    /**
     * "app": tela inteira sem os botões (Android 14+: grava só o jogo e o app desenha o avatar no vídeo);
     * "crop": corta a borda dos botões (vídeo 16:9);
     * "full": tela inteira, com os botões.
     */
    val videoMode: String,
    val stripOnRight: Boolean,
    val volumeKeys: Boolean,
    val overlaySizeDp: Int,
    val avatarPosition: String,
) {
    /** O avatar está preso no lugar (não dá para arrastar). */
    val avatarLocked: Boolean get() = avatarPosition != "free"

    /** Volume (0..1) a partir do qual o avatar abre a boca. */
    val threshold: Float get() = (100 - sensitivity) / 100f

    /** O vídeo é cortado para deixar a faixa de botões de fora. */
    val cropVideo: Boolean get() = videoMode == "crop"

    /** Os botões não aparecem no vídeo (qualquer modo menos "full"). */
    val controlsHiddenInVideo: Boolean get() = videoMode != "full"

    companion object {
        const val DEFAULT_SENSITIVITY = 70

        /** Gravar só um app (e assim deixar os botões de fora da tela inteira) existe a partir do Android 14. */
        val canRecordSingleApp: Boolean get() = Build.VERSION.SDK_INT >= 34

        fun defaultVideoMode() = if (canRecordSingleApp) "app" else "crop"

        private fun videoMode(p: SharedPreferences): String {
            val saved = p.getString(Keys.VIDEO_MODE, null)
                ?: if (!p.getBoolean(Keys.HIDE_CONTROLS, true)) "full" else defaultVideoMode()
            return when {
                saved == "app" && !canRecordSingleApp -> "crop"
                saved in setOf("app", "crop", "full") -> saved
                else -> defaultVideoMode()
            }
        }

        fun load(p: SharedPreferences) = Settings(
            sensitivity = p.getInt(Keys.MIC_SENSITIVITY, DEFAULT_SENSITIVITY).coerceIn(0, 100),
            holdMs = p.getInt(Keys.HOLD_MS, 250),
            shoutLevel = p.getInt(Keys.SHOUT_LEVEL, 85) / 100f,
            bounceMode = p.getString(Keys.BOUNCE_MODE, "start") ?: "start",
            bounceHeight = p.getInt(Keys.BOUNCE_HEIGHT, 8) / 100f,
            bounceDuration = p.getInt(Keys.BOUNCE_DURATION, 220).coerceAtLeast(60),
            breathing = p.getBoolean(Keys.BREATHING, true),
            blink = p.getBoolean(Keys.BLINK, true),
            exprPop = p.getBoolean(Keys.EXPR_POP, true),
            shake = p.getBoolean(Keys.SHAKE, true),
            dimIdle = p.getBoolean(Keys.DIM_IDLE, false),
            mirror = p.getBoolean(Keys.MIRROR, false),
            videoQuality = p.getString(Keys.VIDEO_QUALITY, "720") ?: "720",
            videoFps = (p.getString(Keys.VIDEO_FPS, "30") ?: "30").toIntOrNull() ?: 30,
            internalAudio = p.getBoolean(Keys.INTERNAL_AUDIO, true),
            videoMode = videoMode(p),
            stripOnRight = (p.getString(Keys.STRIP_SIDE, "right") ?: "right") == "right",
            volumeKeys = p.getBoolean(Keys.VOLUME_KEYS, true),
            overlaySizeDp = p.getInt(Keys.OVERLAY_SIZE, 160),
            avatarPosition = p.getString(Keys.AVATAR_POSITION, "free") ?: "free",
        )
    }
}
