package com.pngtuber.studio.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.UUID
import kotlin.math.max
import kotlin.math.roundToInt

/** Guarda as imagens do avatar na memória interna do app, com cache em RAM. */
class ImageStore(private val dir: File) {

    init {
        dir.mkdirs()
    }

    private val cache = object : LruCache<String, Bitmap>(
        (Runtime.getRuntime().maxMemory() / 5).coerceAtMost(96L shl 20).toInt()
    ) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }

    fun file(name: String) = File(dir, name)

    fun get(name: String): Bitmap? {
        cache.get(name)?.let { return it }
        val f = file(name)
        if (!f.exists()) return null
        val bmp = BitmapFactory.decodeFile(f.path) ?: return null
        cache.put(name, bmp)
        return bmp
    }

    fun save(bmp: Bitmap): String {
        val name = "img_${UUID.randomUUID()}.png"
        FileOutputStream(file(name)).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        cache.put(name, bmp)
        return name
    }

    /** Copia uma imagem escolhida pelo usuário, reduzindo para no máximo [maxSide] px. */
    fun import(ctx: Context, uri: Uri, maxSide: Int = 1024): String {
        val resolver = ctx.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IOException("Imagem inválida")

        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        var bmp = resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, opts) }
            ?: throw IOException("Não foi possível abrir a imagem")

        val biggest = max(bmp.width, bmp.height)
        if (biggest > maxSide) {
            val k = maxSide.toFloat() / biggest
            bmp = Bitmap.createScaledBitmap(
                bmp,
                (bmp.width * k).roundToInt().coerceAtLeast(1),
                (bmp.height * k).roundToInt().coerceAtLeast(1),
                true
            )
        }
        return save(bmp)
    }

    fun delete(name: String) {
        cache.remove(name)
        file(name).delete()
    }
}
