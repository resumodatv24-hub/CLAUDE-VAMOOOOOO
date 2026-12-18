package com.pngtuber.studio.ui

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.ListPreference
import androidx.preference.Preference
import androidx.preference.PreferenceFragmentCompat
import androidx.preference.PreferenceManager
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.pngtuber.studio.R
import com.pngtuber.studio.databinding.ActivitySettingsBinding
import com.pngtuber.studio.engine.Engine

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
        override fun onCreatePreferences(savedInstanceState: Bundle?, rootKey: String?) {
            setPreferencesFromResource(R.xml.preferences, rootKey)
            setupVideoMode()
            findPreference<Preference>("reset_settings")?.setOnPreferenceClickListener {
                MaterialAlertDialogBuilder(requireContext())
                    .setTitle("Restaurar configurações?")
                    .setMessage("Suas expressões e imagens continuam salvas. Só as configurações voltam ao padrão.")
                    .setPositiveButton("Restaurar") { _, _ ->
                        Engine.prefs.edit().clear().putBoolean("sample_removed", true).apply()
                        PreferenceManager.setDefaultValues(requireContext(), R.xml.preferences, true)
                        Engine.reloadSettings()
                        onCreatePreferences(null, null)
                    }
                    .setNegativeButton("Cancelar", null)
                    .show()
                true
            }
        }

        /** Mostra o modo em uso e tira "tela inteira sem botões" em Android antigo, onde não existe. */
        private fun setupVideoMode() {
            val list = findPreference<ListPreference>("video_mode") ?: return
            if (!com.pngtuber.studio.engine.Settings.canRecordSingleApp) {
                val keep = list.entryValues.indices.filter { list.entryValues[it] != "app" }
                list.entries = keep.map { list.entries[it] }.toTypedArray()
                list.entryValues = keep.map { list.entryValues[it] }.toTypedArray()
                findPreference<Preference>("video_mode_help")?.summary =
                    "No seu Android, o jeito de deixar os botões fora do vídeo é cortar a borda deles. " +
                        "Tela inteira sem os botões precisa do Android 14 ou mais novo."
            }
            list.value = Engine.settings.videoMode
        }
    }
}
