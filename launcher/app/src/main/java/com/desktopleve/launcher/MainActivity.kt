package com.desktopleve.launcher

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.ContextThemeWrapper
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.GridView
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.PopupMenu
import android.widget.TextView
import android.widget.Toast
import java.text.DateFormat
import java.util.Date

class MainActivity : Activity() {

    private class Palette(
        val bar: Int, val menu: Int, val text: Int, val sub: Int, val field: Int, val sep: Int,
    )

    private val darkPalette = Palette(
        bar = 0xE61C1C1C.toInt(), menu = 0xF5262626.toInt(), text = 0xFFF2F2F2.toInt(),
        sub = 0xFFAAAAAA.toInt(), field = 0xFF3A3A3A.toInt(), sep = 0x33FFFFFF,
    )
    private val lightPalette = Palette(
        bar = 0xE6F0F0F0.toInt(), menu = 0xF7FAFAFA.toInt(), text = 0xFF1A1A1A.toInt(),
        sub = 0xFF666666.toInt(), field = 0xFFFFFFFF.toInt(), sep = 0x22000000,
    )

    private lateinit var prefs: SharedPreferences
    private lateinit var icons: IconLoader
    private lateinit var desktopAdapter: AppAdapter
    private lateinit var menuAdapter: AppAdapter

    private lateinit var desktop: GridView
    private lateinit var emptyHint: TextView
    private lateinit var scrim: View
    private lateinit var startMenu: LinearLayout
    private lateinit var search: EditText
    private lateinit var menuTitle: TextView
    private lateinit var appList: ListView
    private lateinit var taskbar: LinearLayout
    private lateinit var taskSearch: TextView
    private lateinit var battery: TextView
    private lateinit var clock: TextView
    private lateinit var btnTheme: TextView

    private var dark = true
    private var allApps: List<AppEntry> = emptyList()
    private var byKey: Map<String, AppEntry> = emptyMap()
    private val desktopKeys = ArrayList<String>()

    // ---------------------------------------------------------------- ciclo de vida

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        prefs = getSharedPreferences("desk", MODE_PRIVATE)
        dark = prefs.getBoolean("dark", true)
        prefs.getString("desktop", null)?.let { s ->
            desktopKeys.addAll(s.split('\n').filter { it.isNotEmpty() })
        }

        desktop = findViewById(R.id.desktop)
        emptyHint = findViewById(R.id.emptyHint)
        scrim = findViewById(R.id.scrim)
        startMenu = findViewById(R.id.startMenu)
        search = findViewById(R.id.search)
        menuTitle = findViewById(R.id.menuTitle)
        appList = findViewById(R.id.appList)
        taskbar = findViewById(R.id.taskbar)
        taskSearch = findViewById(R.id.taskSearch)
        battery = findViewById(R.id.battery)
        clock = findViewById(R.id.clock)
        btnTheme = findViewById(R.id.btnTheme)

        icons = IconLoader(packageManager, dp(48))
        desktopAdapter = AppAdapter(layoutInflater, R.layout.item_desktop, icons)
        menuAdapter = AppAdapter(layoutInflater, R.layout.item_app, icons)
        desktop.adapter = desktopAdapter
        appList.adapter = menuAdapter

        setupDesktop()
        setupStartMenu()
        sizeStartMenu()
        applyTheme()

        registerReceiver(packageReceiver, IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_CHANGED)
            addDataScheme("package")
        })
        reloadApps()
    }

    override fun onResume() {
        super.onResume()
        updateClock()
        registerReceiver(clockReceiver, IntentFilter().apply {
            addAction(Intent.ACTION_TIME_TICK)
            addAction(Intent.ACTION_TIME_CHANGED)
            addAction(Intent.ACTION_TIMEZONE_CHANGED)
        })
        registerReceiver(batteryReceiver, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    }

    override fun onPause() {
        super.onPause()
        unregisterReceiver(clockReceiver)
        unregisterReceiver(batteryReceiver)
    }

    override fun onDestroy() {
        unregisterReceiver(packageReceiver)
        super.onDestroy()
    }

    /** Botão Home com o launcher já aberto: volta para a área de trabalho limpa. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        closeMenu()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        closeMenu() // um launcher nunca fecha com o Voltar
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        sizeStartMenu()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_MODERATE ||
            level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW
        ) icons.clear()
    }

    // ---------------------------------------------------------------- apps

    private fun reloadApps() {
        Thread {
            val list = AppRepository.load(applicationContext)
            runOnUiThread { if (!isDestroyed) onAppsLoaded(list) }
        }.start()
    }

    private fun onAppsLoaded(list: List<AppEntry>) {
        allApps = list
        byKey = list.associateBy { it.key }
        if (!prefs.contains("desktop")) {
            desktopKeys.clear()
            desktopKeys.addAll(defaultPins())
            saveDesktop()
        }
        refreshDesktop()
        filterMenu(search.text.toString())
    }

    /** Primeira execução: telefone, mensagens, navegador, câmera, galeria e configurações. */
    private fun defaultPins(): List<String> {
        val intents = listOf(
            Intent(Intent.ACTION_DIAL),
            Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MESSAGING),
            Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")),
            Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA),
            Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_GALLERY),
            Intent(Settings.ACTION_SETTINGS),
        )
        val packages = intents.mapNotNull {
            packageManager.resolveActivity(it, PackageManager.MATCH_DEFAULT_ONLY)
                ?.activityInfo?.packageName
        }.filter { it != "android" }.distinct()
        return packages.mapNotNull { p -> allApps.firstOrNull { it.packageName == p }?.key }
    }

    private fun refreshDesktop() {
        val apps = desktopKeys.mapNotNull { byKey[it] }
        desktopAdapter.items = apps
        emptyHint.visibility = if (apps.isEmpty() && allApps.isNotEmpty()) View.VISIBLE else View.GONE
    }

    private fun saveDesktop() {
        prefs.edit().putString("desktop", desktopKeys.joinToString("\n")).apply()
    }

    private fun pin(app: AppEntry) {
        if (app.key !in desktopKeys) {
            desktopKeys.add(app.key)
            saveDesktop()
            refreshDesktop()
            toast("Fixado na área de trabalho")
        }
    }

    private fun unpin(app: AppEntry) {
        if (desktopKeys.remove(app.key)) {
            saveDesktop()
            refreshDesktop()
        }
    }

    private fun launch(app: AppEntry, from: View?) {
        val intent = Intent(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .setComponent(app.component)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        try {
            startActivity(intent)
            closeMenu()
        } catch (e: Exception) {
            toast("Não foi possível abrir ${app.label}")
        }
    }

    private fun openAppInfo(app: AppEntry) = safeStart(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${app.packageName}"))
    )

    private fun uninstall(app: AppEntry) = safeStart(
        Intent(Intent.ACTION_DELETE, Uri.parse("package:${app.packageName}"))
    )

    private fun safeStart(intent: Intent) {
        try {
            startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            toast("Ação não disponível neste aparelho")
        }
    }

    // ---------------------------------------------------------------- área de trabalho

    private fun setupDesktop() {
        desktop.setOnItemClickListener { _, view, pos, _ -> launch(desktopAdapter.getItem(pos), view) }
        desktop.setOnItemLongClickListener { _, view, pos, _ ->
            showDesktopIconMenu(view, desktopAdapter.getItem(pos)); true
        }
        // Segurar num espaço vazio da área de trabalho: papel de parede e tema.
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onLongPress(e: MotionEvent) {
                if (desktop.pointToPosition(e.x.toInt(), e.y.toInt()) == GridView.INVALID_POSITION) {
                    showDesktopMenu(e)
                }
            }
        })
        desktop.setOnTouchListener { _, ev -> detector.onTouchEvent(ev); false }
    }

    private fun popup(anchor: View): PopupMenu {
        val ctx = ContextThemeWrapper(
            this,
            if (dark) android.R.style.Theme_Material else android.R.style.Theme_Material_Light
        )
        return PopupMenu(ctx, anchor)
    }

    private fun showDesktopIconMenu(anchor: View, app: AppEntry) {
        popup(anchor).apply {
            menu.add("Abrir").setOnMenuItemClickListener { launch(app, anchor); true }
            menu.add("Remover da área de trabalho").setOnMenuItemClickListener { unpin(app); true }
            menu.add("Informações do app").setOnMenuItemClickListener { openAppInfo(app); true }
            menu.add("Desinstalar").setOnMenuItemClickListener { uninstall(app); true }
            show()
        }
    }

    private fun showDesktopMenu(e: MotionEvent) {
        // Âncora invisível no ponto tocado.
        val anchor = View(this)
        val root = findViewById<android.widget.FrameLayout>(R.id.root)
        root.addView(anchor, android.widget.FrameLayout.LayoutParams(1, 1).apply {
            leftMargin = e.x.toInt(); topMargin = e.y.toInt()
        })
        popup(anchor).apply {
            menu.add("Trocar papel de parede").setOnMenuItemClickListener { pickWallpaper(); true }
            menu.add(if (dark) "Usar tema claro" else "Usar tema escuro")
                .setOnMenuItemClickListener { toggleTheme(); true }
            menu.add("Configurações do Android").setOnMenuItemClickListener {
                safeStart(Intent(Settings.ACTION_SETTINGS)); true
            }
            setOnDismissListener { root.removeView(anchor) }
            show()
        }
    }

    // ---------------------------------------------------------------- menu Iniciar

    private fun setupStartMenu() {
        findViewById<ImageButton>(R.id.startBtn).setOnClickListener {
            if (startMenu.visibility == View.VISIBLE) closeMenu() else openMenu(false)
        }
        taskSearch.setOnClickListener { openMenu(true) }
        scrim.setOnClickListener { closeMenu() }

        appList.setOnItemClickListener { _, view, pos, _ -> launch(menuAdapter.getItem(pos), view) }
        appList.setOnItemLongClickListener { _, view, pos, _ ->
            val app = menuAdapter.getItem(pos)
            popup(view).apply {
                menu.add("Abrir").setOnMenuItemClickListener { launch(app, view); true }
                if (app.key in desktopKeys) {
                    menu.add("Remover da área de trabalho").setOnMenuItemClickListener { unpin(app); true }
                } else {
                    menu.add("Fixar na área de trabalho").setOnMenuItemClickListener { pin(app); true }
                }
                menu.add("Informações do app").setOnMenuItemClickListener { openAppInfo(app); true }
                menu.add("Desinstalar").setOnMenuItemClickListener { uninstall(app); true }
                show()
            }
            true
        }

        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
            override fun afterTextChanged(s: Editable?) = filterMenu(s?.toString().orEmpty())
        })
        search.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_GO && menuAdapter.count > 0) {
                launch(menuAdapter.getItem(0), null); true
            } else false
        }

        findViewById<View>(R.id.btnWallpaper).setOnClickListener { closeMenu(); pickWallpaper() }
        btnTheme.setOnClickListener { toggleTheme() }
        findViewById<View>(R.id.btnSettings).setOnClickListener {
            closeMenu(); safeStart(Intent(Settings.ACTION_SETTINGS))
        }
    }

    private fun filterMenu(query: String) {
        val q = normalize(query.trim())
        val list = if (q.isEmpty()) allApps else {
            // Começa com o termo primeiro, depois "contém".
            val starts = allApps.filter { it.searchKey.startsWith(q) }
            starts + allApps.filter { !it.searchKey.startsWith(q) && it.searchKey.contains(q) }
        }
        menuAdapter.items = list
        menuTitle.text = if (q.isEmpty()) "${getString(R.string.all_apps)} (${allApps.size})"
        else "Resultados (${list.size})"
    }

    private fun openMenu(focusSearch: Boolean) {
        search.setText("")
        appList.setSelection(0)
        startMenu.visibility = View.VISIBLE
        scrim.visibility = View.VISIBLE
        if (focusSearch) {
            search.requestFocus()
            getSystemService(InputMethodManager::class.java)
                .showSoftInput(search, InputMethodManager.SHOW_IMPLICIT)
        }
    }

    private fun closeMenu() {
        if (startMenu.visibility != View.VISIBLE) return
        getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(search.windowToken, 0)
        search.clearFocus()
        startMenu.visibility = View.GONE
        scrim.visibility = View.GONE
    }

    private fun sizeStartMenu() {
        val screenW = resources.displayMetrics.widthPixels
        startMenu.layoutParams = startMenu.layoutParams.apply {
            width = minOf(screenW - dp(16), dp(380))
        }
    }

    // ---------------------------------------------------------------- papel de parede e tema

    private fun pickWallpaper() {
        try {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SET_WALLPAPER), "Escolher papel de parede"))
        } catch (e: Exception) {
            toast("Nenhum seletor de papel de parede encontrado")
        }
    }

    private fun toggleTheme() {
        dark = !dark
        prefs.edit().putBoolean("dark", dark).apply()
        applyTheme()
    }

    private fun applyTheme() {
        val p = if (dark) darkPalette else lightPalette
        taskbar.setBackgroundColor(p.bar)
        startMenu.background = rounded(p.menu, 10f)
        search.background = rounded(p.field, 6f).apply {
            if (!dark) setStroke(dp(1), 0x33000000)
        }
        search.setTextColor(p.text)
        search.setHintTextColor(p.sub)
        menuTitle.setTextColor(p.sub)
        findViewById<View>(R.id.menuSep).setBackgroundColor(p.sep)
        for (id in intArrayOf(R.id.btnWallpaper, R.id.btnTheme, R.id.btnSettings)) {
            findViewById<TextView>(id).setTextColor(p.text)
        }
        btnTheme.text = if (dark) "Tema claro" else "Tema escuro"
        taskSearch.background = rounded(if (dark) 0x33FFFFFF else 0x14000000, 17f)
        taskSearch.setTextColor(p.sub)
        battery.setTextColor(p.text)
        clock.setTextColor(p.text)
        menuAdapter.textColor = p.text
        menuAdapter.notifyDataSetChanged()

        window.navigationBarColor = p.bar or 0xFF000000.toInt()
        if (Build.VERSION.SDK_INT >= 27) {
            val flag = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            val v = window.decorView
            @Suppress("DEPRECATION")
            v.systemUiVisibility = if (dark) v.systemUiVisibility and flag.inv() else v.systemUiVisibility or flag
        }
    }

    private fun rounded(color: Int, radiusDp: Float) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radiusDp * resources.displayMetrics.density
    }

    // ---------------------------------------------------------------- relógio, bateria, pacotes

    private fun updateClock() {
        val now = Date()
        val time = android.text.format.DateFormat.getTimeFormat(this).format(now)
        val date = DateFormat.getDateInstance(DateFormat.SHORT).format(now)
        clock.text = "$time\n$date"
    }

    private val clockReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) = updateClock()
    }

    private val batteryReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
            if (level < 0 || scale <= 0) return
            val pct = level * 100 / scale
            val status = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL
            battery.text = (if (charging) "⚡ " else "🔋 ") + "$pct%"
        }
    }

    private val packageReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            val replacing = i.getBooleanExtra(Intent.EXTRA_REPLACING, false)
            if (i.action == Intent.ACTION_PACKAGE_REMOVED) {
                if (replacing) return // atualização: o ADDED vem logo depois
                val pkg = i.data?.schemeSpecificPart
                if (pkg != null && desktopKeys.removeAll { it.startsWith("$pkg/") }) saveDesktop()
            }
            reloadApps()
        }
    }

    // ---------------------------------------------------------------- util

    private fun dp(v: Int) = (v * resources.displayMetrics.density + 0.5f).toInt()

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
}
