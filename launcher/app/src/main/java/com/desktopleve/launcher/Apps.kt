package com.desktopleve.launcher

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.TextView
import java.text.Collator
import java.text.Normalizer
import java.util.concurrent.Executors

/** Um app que aparece na gaveta. Só texto: o ícone é carregado depois, sob demanda. */
class AppEntry(val component: ComponentName, val label: String) {
    val key: String = component.flattenToString()
    val searchKey: String = normalize(label)
    val packageName: String get() = component.packageName
}

private val MARKS = Regex("\\p{Mn}+")
fun normalize(s: String): String =
    MARKS.replace(Normalizer.normalize(s, Normalizer.Form.NFD), "").lowercase()

object AppRepository {
    /** Lista os apps com ícone na gaveta. Chamar fora da thread principal. */
    fun load(context: Context): List<AppEntry> {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val collator = Collator.getInstance().apply { strength = Collator.PRIMARY }
        return pm.queryIntentActivities(intent, 0)
            .asSequence()
            .filter { it.activityInfo.packageName != context.packageName }
            .map {
                val ai = it.activityInfo
                AppEntry(ComponentName(ai.packageName, ai.name), it.loadLabel(pm).toString().trim())
            }
            .distinctBy { it.key }
            .sortedWith { a, b -> collator.compare(a.label, b.label) }
            .toList()
    }
}

/**
 * Carrega ícones numa única thread e guarda em cache LRU limitado por bytes.
 * Só é carregado o ícone de quem está visível na tela.
 */
class IconLoader(private val pm: PackageManager, private val sizePx: Int) {
    private val cache = object : LruCache<String, Bitmap>(
        (Runtime.getRuntime().maxMemory() / 16).toInt().coerceAtMost(8 * 1024 * 1024)
    ) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    fun load(app: AppEntry, view: ImageView) {
        view.tag = app.key
        val hit = cache.get(app.key)
        if (hit != null) {
            view.setImageBitmap(hit)
            return
        }
        view.setImageDrawable(null)
        worker.execute {
            if (view.tag != app.key) return@execute // a linha já foi reciclada
            val bmp = cache.get(app.key) ?: render(app)?.also { cache.put(app.key, it) }
            main.post { if (view.tag == app.key) view.setImageBitmap(bmp) }
        }
    }

    private fun render(app: AppEntry): Bitmap? = try {
        val d = try {
            pm.getActivityIcon(app.component)
        } catch (e: PackageManager.NameNotFoundException) {
            pm.defaultActivityIcon
        }
        val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        d.setBounds(0, 0, sizePx, sizePx)
        d.draw(Canvas(bmp))
        bmp
    } catch (e: Exception) {
        null
    }

    fun clear() = cache.evictAll()
}

/** Adapter único para a área de trabalho (grade) e para o menu Iniciar (lista). */
class AppAdapter(
    private val inflater: LayoutInflater,
    private val layout: Int,
    private val icons: IconLoader,
) : BaseAdapter() {
    var items: List<AppEntry> = emptyList()
        set(value) { field = value; notifyDataSetChanged() }
    var textColor: Int? = null

    private class Holder(val icon: ImageView, val label: TextView)

    override fun getCount() = items.size
    override fun getItem(position: Int) = items[position]
    override fun getItemId(position: Int) = position.toLong()

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
        val v = convertView ?: inflater.inflate(layout, parent, false).also {
            it.tag = Holder(it.findViewById(R.id.icon), it.findViewById(R.id.label))
        }
        val h = v.tag as Holder
        val app = items[position]
        h.label.text = app.label
        textColor?.let { h.label.setTextColor(it) }
        icons.load(app, h.icon)
        return v
    }
}
