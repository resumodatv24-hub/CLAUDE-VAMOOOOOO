package com.pngtuber.studio.ui

import android.os.Bundle
import android.widget.Toast
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.ListPreference
import androidx.preference.Preference
import androidx.preference.PreferenceFragmentCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.pngtuber.studio.R
import com.pngtuber.studio.databinding.ActivitySettingsBinding
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Keys
import kotlin.concurrent.thread

class SettingsActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val b = ActivitySettingsBinding.inflate(layoutInflater)
        setContentView(b.root)
        b.toolbar.setNavigationOnClickListener { finish() }
        if (savedInstanceState == null) {
            supportFragmentManager.beginTransaction().replace(R.id.container, SettingsFragment()).commit()
        }
    }

    class SettingsFragment : PreferenceFragmentCompat() {

        private val bgPicker = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
            if (uri == null) return@registerForActivityResult
            val ctx = requireContext().applicationContext
            thread {
                val result = runCatching { Engine.images.import(ctx, uri, maxSide = 1920) }
                activity?.runOnUiThread {
                    result.onSuccess { name ->
                        val old = Engine.prefs.getString(Keys.BG_IMAGE, null)
                        Engine.prefs.edit().putString(Keys.BG_IMAGE, name).putString(Keys.BG_TYPE, "image").apply()
                        if (old != null && old != name) Engine.images.delete(old)
                        findPreference<ListPreference>(Keys.BG_TYPE)?.value = "image"
                        updateBgSummary()
                    }.onFailure {
                        Toast.makeText(ctx, "Não deu para abrir essa imagem.", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        override fun onCreatePreferences(savedInstanceState: Bundle?, rootKey: String?) {
            setPreferencesFromResource(R.xml.preferences, rootKey)

            findPreference<Preference>("bg_image_pick")?.setOnPreferenceClickListener {
                bgPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                true
            }
            findPreference<Preference>("reset_settings")?.setOnPreferenceClickListener {
                MaterialAlertDialogBuilder(requireContext())
                    .setTitle("Restaurar configurações?")
                    .setMessage("Suas expressões e imagens continuam salvas. Só as configurações voltam ao padrão.")
                    .setPositiveButton("Restaurar") { _, _ ->
                        val bg = Engine.prefs.getString(Keys.BG_IMAGE, null)
                        Engine.prefs.edit().clear().apply()
                        bg?.let { Engine.images.delete(it) }
                        androidx.preference.PreferenceManager.setDefaultValues(requireContext(), R.xml.preferences, true)
                        Engine.reloadSettings()
                        onCreatePreferences(null, null)
                    }
                    .setNegativeButton("Cancelar", null)
                    .show()
                true
            }
            updateBgSummary()
        }

        private fun updateBgSummary() {
            findPreference<Preference>("bg_image_pick")?.summary =
                if (Engine.prefs.getString(Keys.BG_IMAGE, null) != null) "Imagem escolhida. Toque para trocar."
                else "Toque para escolher na galeria"
        }
    }
}
