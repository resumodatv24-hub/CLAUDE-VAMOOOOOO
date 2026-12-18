package com.pngtuber.studio.ui

import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.Toast
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.pngtuber.studio.R
import com.pngtuber.studio.data.Expression
import com.pngtuber.studio.data.Slot
import com.pngtuber.studio.databinding.ActivityExpressionEditBinding
import com.pngtuber.studio.databinding.ItemSlotBinding
import com.pngtuber.studio.engine.Engine
import kotlin.concurrent.thread

class ExpressionEditActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_ID = "id"
    }

    private lateinit var b: ActivityExpressionEditBinding
    private lateinit var id: String
    private var pendingSlot: Slot? = null
    private lateinit var slots: Map<Slot, ItemSlotBinding>

    private val picker = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        val slot = pendingSlot
        pendingSlot = null
        if (uri != null && slot != null) importImage(slot, uri)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityExpressionEditBinding.inflate(layoutInflater)
        setContentView(b.root)

        id = intent.getStringExtra(EXTRA_ID) ?: run { finish(); return }
        val e = current() ?: run { finish(); return }

        b.toolbar.setNavigationOnClickListener { finish() }
        b.toolbar.inflateMenu(R.menu.menu_expression_edit)
        b.toolbar.setOnMenuItemClickListener {
            if (it.itemId == R.id.action_delete) confirmDelete()
            true
        }

        b.preview.roundCorners(24f)
        b.name.setText(e.name)
        b.emoji.setText(e.emoji)

        b.switchDemo.setOnCheckedChangeListener { _, on -> Engine.state.demoTalk = on }

        slots = mapOf(
            Slot.IDLE to b.slotIdle,
            Slot.TALK to b.slotTalk,
            Slot.BLINK to b.slotBlink,
            Slot.BLINK_TALK to b.slotBlinkTalk,
        )
        val titles = mapOf(
            Slot.IDLE to ("Parado" to "Boca fechada (obrigatória)"),
            Slot.TALK to ("Falando" to "Boca aberta"),
            Slot.BLINK to ("Piscando" to "Olhos fechados (opcional)"),
            Slot.BLINK_TALK to ("Piscando e falando" to "Opcional"),
        )
        val cell = 10 * resources.displayMetrics.density
        for ((slot, sb) in slots) {
            sb.title.text = titles[slot]!!.first
            sb.subtitle.text = titles[slot]!!.second
            sb.image.background = CheckerDrawable(cell)
            sb.card.setOnClickListener {
                pendingSlot = slot
                picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }
            sb.remove.setOnClickListener { setSlot(slot, null) }
        }
        bindSlots()
    }

    override fun onResume() {
        super.onResume()
        Engine.setExpression(Engine.repo.indexOf(id))
        Engine.state.demoTalk = b.switchDemo.isChecked
    }

    override fun onPause() {
        super.onPause()
        Engine.state.demoTalk = false
        saveTexts()
    }

    private fun current(): Expression? = Engine.repo.byId(id)

    private fun saveTexts() {
        val e = current() ?: return
        val name = b.name.text?.toString()?.trim().orEmpty().ifEmpty { e.name }
        val emoji = b.emoji.text?.toString()?.trim().orEmpty()
        if (name != e.name || emoji != e.emoji) Engine.repo.update(e.copy(name = name, emoji = emoji))
    }

    private fun bindSlots() {
        val e = current() ?: return
        for ((slot, sb) in slots) {
            val name = e[slot]
            val bmp = name?.let { Engine.images.get(it) }
            sb.image.setImageBitmap(bmp)
            sb.empty.visibility = if (bmp == null) View.VISIBLE else View.GONE
            sb.remove.visibility = if (bmp == null) View.GONE else View.VISIBLE
        }
    }

    private fun setSlot(slot: Slot, newName: String?) {
        val e = current() ?: return
        val old = e[slot]
        Engine.repo.update(e.with(slot, newName))
        // apaga o arquivo antigo se nenhuma outra expressão usa
        if (old != null && old != newName && Engine.repo.expressions.none { old in it.images() }) {
            Engine.images.delete(old)
        }
        bindSlots()
    }

    private fun importImage(slot: Slot, uri: Uri) {
        Toast.makeText(this, "Carregando imagem…", Toast.LENGTH_SHORT).show()
        thread {
            val result = runCatching { Engine.images.import(this, uri) }
            runOnUiThread {
                result.onSuccess { setSlot(slot, it) }
                    .onFailure { Toast.makeText(this, "Não deu para abrir essa imagem: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun confirmDelete() {
        if (Engine.repo.expressions.size <= 1) {
            Toast.makeText(this, "O avatar precisa de pelo menos uma expressão.", Toast.LENGTH_SHORT).show()
            return
        }
        MaterialAlertDialogBuilder(this)
            .setTitle("Apagar expressão?")
            .setMessage("As imagens dela também serão apagadas.")
            .setPositiveButton("Apagar") { _, _ ->
                Engine.repo.remove(id)
                Engine.setExpression(0)
                finish()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }
}
