package com.pngtuber.studio.ui

import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.ViewGroup
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.pngtuber.studio.R
import com.pngtuber.studio.data.Expression
import com.pngtuber.studio.databinding.ActivityExpressionsBinding
import com.pngtuber.studio.databinding.ItemExpressionBinding
import com.pngtuber.studio.engine.Engine

class ExpressionsActivity : AppCompatActivity() {

    private lateinit var b: ActivityExpressionsBinding
    private val adapter = Adapter()
    private var dragging = false
    private val repoListener: () -> Unit = { if (!dragging) adapter.submit(Engine.repo.expressions) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityExpressionsBinding.inflate(layoutInflater)
        setContentView(b.root)

        b.toolbar.setNavigationOnClickListener { finish() }
        b.toolbar.inflateMenu(R.menu.menu_expressions)
        b.toolbar.setOnMenuItemClickListener {
            if (it.itemId == R.id.action_reset) {
                MaterialAlertDialogBuilder(this)
                    .setTitle("Restaurar avatar de exemplo?")
                    .setMessage("Todas as suas expressões e imagens serão apagadas e trocadas pelo bichinho de exemplo.")
                    .setPositiveButton("Restaurar") { _, _ -> Engine.resetToDefaultAvatar() }
                    .setNegativeButton("Cancelar", null)
                    .show()
            }
            true
        }

        b.list.layoutManager = LinearLayoutManager(this)
        b.list.adapter = adapter

        val touch = ItemTouchHelper(object : ItemTouchHelper.SimpleCallback(ItemTouchHelper.UP or ItemTouchHelper.DOWN, 0) {
            var from = -1
            var to = -1
            override fun onMove(rv: RecyclerView, vh: RecyclerView.ViewHolder, target: RecyclerView.ViewHolder): Boolean {
                val f = vh.bindingAdapterPosition
                val t = target.bindingAdapterPosition
                if (from < 0) from = f
                to = t
                adapter.moveLocal(f, t)
                return true
            }
            override fun onSwiped(vh: RecyclerView.ViewHolder, direction: Int) {}
            override fun onSelectedChanged(vh: RecyclerView.ViewHolder?, actionState: Int) {
                super.onSelectedChanged(vh, actionState)
                if (actionState == ItemTouchHelper.ACTION_STATE_DRAG) dragging = true
            }
            override fun clearView(rv: RecyclerView, vh: RecyclerView.ViewHolder) {
                super.clearView(rv, vh)
                dragging = false
                if (from >= 0 && to >= 0 && from != to) {
                    val currentId = Engine.repo.expressions.getOrNull(Engine.currentIndex())?.id
                    Engine.repo.move(from, to)
                    currentId?.let { Engine.state.exprIndex = Engine.repo.indexOf(it).coerceAtLeast(0) }
                }
                from = -1; to = -1
            }
        })
        touch.attachToRecyclerView(b.list)
        adapter.onStartDrag = { touch.startDrag(it) }

        b.fab.setOnClickListener {
            val e = Expression(name = "Expressão ${Engine.repo.expressions.size + 1}", emoji = "✨")
            Engine.repo.add(e)
            openEditor(e.id)
        }
    }

    override fun onStart() {
        super.onStart()
        Engine.repo.addListener(repoListener)
        adapter.submit(Engine.repo.expressions)
    }

    override fun onStop() {
        super.onStop()
        Engine.repo.removeListener(repoListener)
    }

    private fun openEditor(id: String) {
        startActivity(Intent(this, ExpressionEditActivity::class.java).putExtra(ExpressionEditActivity.EXTRA_ID, id))
    }

    private inner class VH(val b: ItemExpressionBinding) : RecyclerView.ViewHolder(b.root)

    private inner class Adapter : RecyclerView.Adapter<VH>() {
        private var items = mutableListOf<Expression>()
        var onStartDrag: (RecyclerView.ViewHolder) -> Unit = {}

        fun submit(list: List<Expression>) {
            items = list.toMutableList()
            notifyDataSetChanged()
        }

        fun moveLocal(from: Int, to: Int) {
            if (from !in items.indices || to !in items.indices) return
            items.add(to, items.removeAt(from))
            notifyItemMoved(from, to)
        }

        override fun getItemCount() = items.size

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val vb = ItemExpressionBinding.inflate(LayoutInflater.from(parent.context), parent, false)
            val cell = 8 * parent.resources.displayMetrics.density
            vb.thumb.background = CheckerDrawable(cell)
            vb.thumbTalk.background = CheckerDrawable(cell)
            return VH(vb)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val e = items[position]
            holder.b.name.text = e.label()
            val parts = mutableListOf<String>()
            parts += if (e.talk != null) "parado + falando" else if (e.idle != null) "só parado" else "sem imagens"
            if (e.blink != null || e.blinkTalk != null) parts += "pisca"
            if (Engine.repo.indexOf(e.id) == Engine.currentIndex()) parts += "em uso"
            holder.b.info.text = parts.joinToString(" · ")
            holder.b.thumb.setImageBitmap(e.idle?.let { Engine.images.get(it) })
            holder.b.thumbTalk.setImageBitmap(e.talk?.let { Engine.images.get(it) })
            holder.b.root.setOnClickListener { openEditor(e.id) }
            holder.b.handle.setOnTouchListener { _, ev ->
                if (ev.actionMasked == MotionEvent.ACTION_DOWN) onStartDrag(holder)
                false
            }
        }
    }
}
