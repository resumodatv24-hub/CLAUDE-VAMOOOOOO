package com.pngtuber.studio.data

import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList

/** Lista de expressões do avatar, salva em JSON. A lista é imutável e trocada a cada mudança. */
class AvatarRepository(private val file: File, private val images: ImageStore) {

    @Volatile
    var expressions: List<Expression> = emptyList()
        private set

    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    private val main = Handler(Looper.getMainLooper())

    fun addListener(l: () -> Unit) = listeners.add(l)
    fun removeListener(l: () -> Unit) = listeners.remove(l)

    fun load() {
        expressions = try {
            if (!file.exists()) emptyList() else {
                val arr = JSONObject(file.readText()).getJSONArray("expressions")
                (0 until arr.length()).map { Expression.fromJson(arr.getJSONObject(it)) }
            }
        } catch (e: Exception) {
            emptyList()
        }
    }

    @Synchronized
    private fun commit(list: List<Expression>) {
        expressions = list
        val arr = JSONArray()
        list.forEach { arr.put(it.toJson()) }
        val tmp = File(file.path + ".tmp")
        tmp.writeText(JSONObject().put("expressions", arr).toString())
        if (!tmp.renameTo(file)) {
            file.writeText(tmp.readText())
            tmp.delete()
        }
        main.post { listeners.forEach { it() } }
    }

    fun byId(id: String) = expressions.firstOrNull { it.id == id }
    fun indexOf(id: String) = expressions.indexOfFirst { it.id == id }

    fun add(e: Expression) = commit(expressions + e)

    fun update(e: Expression) = commit(expressions.map { if (it.id == e.id) e else it })

    fun remove(id: String) {
        val e = byId(id) ?: return
        commit(expressions.filter { it.id != id })
        e.images().forEach(images::delete)
    }

    fun move(from: Int, to: Int) {
        val l = expressions.toMutableList()
        if (from !in l.indices || to !in l.indices) return
        l.add(to, l.removeAt(from))
        commit(l)
    }

    fun replaceAll(list: List<Expression>) {
        val old = expressions
        commit(list)
        val keep = list.flatMap { it.images() }.toSet()
        old.flatMap { it.images() }.filter { it !in keep }.forEach(images::delete)
    }
}
