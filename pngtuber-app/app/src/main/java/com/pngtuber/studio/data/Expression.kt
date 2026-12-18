package com.pngtuber.studio.data

import org.json.JSONObject
import java.util.UUID

/** As quatro imagens possíveis de uma expressão. */
enum class Slot { IDLE, TALK, BLINK, BLINK_TALK }

/**
 * Uma expressão do avatar (ex.: Normal, Feliz, Bravo).
 * Cada imagem é o nome de um arquivo guardado pelo [ImageStore].
 */
data class Expression(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val emoji: String,
    val idle: String? = null,
    val talk: String? = null,
    val blink: String? = null,
    val blinkTalk: String? = null,
) {
    fun images(): List<String> = listOfNotNull(idle, talk, blink, blinkTalk)

    fun label(): String = if (emoji.isBlank()) name else "$emoji $name"

    operator fun get(slot: Slot): String? = when (slot) {
        Slot.IDLE -> idle
        Slot.TALK -> talk
        Slot.BLINK -> blink
        Slot.BLINK_TALK -> blinkTalk
    }

    fun with(slot: Slot, value: String?): Expression = when (slot) {
        Slot.IDLE -> copy(idle = value)
        Slot.TALK -> copy(talk = value)
        Slot.BLINK -> copy(blink = value)
        Slot.BLINK_TALK -> copy(blinkTalk = value)
    }

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("name", name)
        put("emoji", emoji)
        put("idle", idle ?: JSONObject.NULL)
        put("talk", talk ?: JSONObject.NULL)
        put("blink", blink ?: JSONObject.NULL)
        put("blinkTalk", blinkTalk ?: JSONObject.NULL)
    }

    companion object {
        fun fromJson(o: JSONObject) = Expression(
            id = o.getString("id"),
            name = o.optString("name"),
            emoji = o.optString("emoji"),
            idle = o.str("idle"),
            talk = o.str("talk"),
            blink = o.str("blink"),
            blinkTalk = o.str("blinkTalk"),
        )

        private fun JSONObject.str(key: String): String? =
            if (has(key) && !isNull(key)) getString(key) else null
    }
}
