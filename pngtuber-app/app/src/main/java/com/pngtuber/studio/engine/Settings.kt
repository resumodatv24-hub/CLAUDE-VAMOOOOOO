package com.pngtuber.studio.engine

import android.content.SharedPreferences

/** Chaves das preferências (as mesmas usadas em res/xml/preferences.xml). */
object Keys {
    const val THRESHOLD = "threshold"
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
    const val SCALE = "avatar_scale"
    const val OFFSET_X = "avatar_offset_x"
    const val OFFSET_Y = "avatar_offset_y"
    const val MIRROR = "mirror"
    const val BG_TYPE = "bg_type"
    const val BG_COLOR = "bg_color"
    const val BG_IMAGE = "bg_image"
    const val VIDEO_ASPECT = "video_aspect"
    const val VIDEO_QUALITY = "video_quality"
    const val HIDE_CONTROLS = "hide_controls_in_video"
    const val VOLUME_KEYS = "volume_keys"
    const val OVERLAY_SIZE = "overlay_size"
}

/** Foto (imutável) das configurações. Recarregada sempre que algo muda. */
data class Settings(
    val threshold: Float,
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
    val scale: Float,
    val offsetX: Float,
    val offsetY: Float,
    val mirror: Boolean,
    val bgType: String,
    val bgColor: Int,
    val bgImage: String?,
    val videoAspect: String,
    val videoQuality: String,
    val hideControlsInVideo: Boolean,
    val volumeKeys: Boolean,
    val overlaySizeDp: Int,
) {
    companion object {
        fun load(p: SharedPreferences) = Settings(
            threshold = p.getInt(Keys.THRESHOLD, 30) / 100f,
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
            scale = p.getInt(Keys.SCALE, 80) / 100f,
            offsetX = p.getInt(Keys.OFFSET_X, 0) / 100f,
            offsetY = p.getInt(Keys.OFFSET_Y, 5) / 100f,
            mirror = p.getBoolean(Keys.MIRROR, false),
            bgType = p.getString(Keys.BG_TYPE, "green") ?: "green",
            bgColor = p.getInt(Keys.BG_COLOR, 0xFF2A1B4D.toInt()),
            bgImage = p.getString(Keys.BG_IMAGE, null),
            videoAspect = p.getString(Keys.VIDEO_ASPECT, "9:16") ?: "9:16",
            videoQuality = p.getString(Keys.VIDEO_QUALITY, "720") ?: "720",
            hideControlsInVideo = p.getBoolean(Keys.HIDE_CONTROLS, true),
            volumeKeys = p.getBoolean(Keys.VOLUME_KEYS, true),
            overlaySizeDp = p.getInt(Keys.OVERLAY_SIZE, 160),
        )
    }

    /** Proporção largura/altura do vídeo. */
    fun aspectRatio(): Float = when (videoAspect) {
        "16:9" -> 16f / 9f
        "1:1" -> 1f
        else -> 9f / 16f
    }
}
