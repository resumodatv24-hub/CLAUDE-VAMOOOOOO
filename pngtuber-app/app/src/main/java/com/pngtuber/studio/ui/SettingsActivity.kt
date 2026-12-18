package com.pngtuber.studio.ui

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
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
    }
}
