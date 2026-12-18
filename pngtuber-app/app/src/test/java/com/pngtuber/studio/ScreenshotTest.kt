package com.pngtuber.studio

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.View
import androidx.test.core.app.ApplicationProvider
import com.pngtuber.studio.data.Expression
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.overlay.ControlStrip
import com.pngtuber.studio.record.ScreenRecorder
import com.pngtuber.studio.render.AvatarRenderer
import com.pngtuber.studio.ui.ExpressionEditActivity
import com.pngtuber.studio.ui.ExpressionsActivity
import com.pngtuber.studio.ui.MainActivity
import com.pngtuber.studio.ui.SettingsActivity
import com.pngtuber.studio.ui.StageActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowLooper
import java.io.File
import java.io.FileOutputStream

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w400dp-h860dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ScreenshotTest {

    private val out = File("build/shots").apply { mkdirs() }

    private fun save(bmp: Bitmap, name: String) {
        FileOutputStream(File(out, "$name.png")).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun capture(v: View): Bitmap {
        val bmp = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        bmp.eraseColor(Color.BLACK)
        v.draw(Canvas(bmp))
        return bmp
    }

    private fun shot(a: Activity, name: String) {
        ShadowLooper.idleMainLooper()
        save(capture(a.window.decorView), name)
    }

    /** Uma "imagem de usuário" simples: círculo com boca aberta ou fechada. */
    private fun fakeImage(color: Int, open: Boolean): String {
        val b = Bitmap.createBitmap(400, 400, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = color
        c.drawCircle(200f, 210f, 180f, p)
        p.color = Color.BLACK
        c.drawCircle(140f, 180f, 18f, p)
        c.drawCircle(260f, 180f, 18f, p)
        if (open) c.drawOval(160f, 250f, 240f, 330f, p) else c.drawRect(160f, 280f, 240f, 292f, p)
        return Engine.images.save(b)
    }

    private fun withFakeAvatar() {
        val colors = listOf(0xFFFFC857.toInt(), 0xFF7BDFF2.toInt(), 0xFFF79AD3.toInt())
        val names = listOf("Normal" to "🙂", "Feliz" to "😄", "Bravo" to "😠")
        Engine.repo.replaceAll(names.mapIndexed { i, (n, e) ->
            Expression(name = n, emoji = e, idle = fakeImage(colors[i], false), talk = fakeImage(colors[i], true))
        })
        Engine.state.exprIndex = 0
        Engine.state.talking = false
    }

    @Test
    fun startsEmptyWithoutSample() {
        val list = Engine.repo.expressions
        assertEquals(1, list.size)
        assertNull(list[0].idle)
        assertTrue(Engine.hasNoImages())
    }

    @Test
    fun sensitivityMapsToThreshold() {
        Engine.prefs.edit().putInt("mic_sensitivity", 80).commit()
        assertEquals(0.2f, Engine.settings.threshold, 0.001f)
        Engine.prefs.edit().putInt("mic_sensitivity", 70).commit()
    }

    @Test
    fun videoModeDefaultsAndMigration() {
        val p = Engine.prefs
        val S = com.pngtuber.studio.engine.Settings
        // Android 14 (sdk 34 no teste): padrão = tela inteira com botões invisíveis.
        p.edit().remove("video_mode").remove("hide_controls_in_video").commit()
        assertEquals("app", S.load(p).videoMode)
        assertTrue(S.load(p).controlsHiddenInVideo)
        // Quem tinha desligado "esconder botões" continua com a tela inteira com botões.
        p.edit().putBoolean("hide_controls_in_video", false).commit()
        assertEquals("full", S.load(p).videoMode)
        p.edit().putString("video_mode", "crop").commit()
        assertTrue(S.load(p).cropVideo)
        p.edit().remove("video_mode").remove("hide_controls_in_video").commit()
    }

    @Test
    @Config(sdk = [33])
    fun oldAndroidFallsBackToCrop() {
        val p = Engine.prefs
        p.edit().putString("video_mode", "app").commit()
        assertEquals("crop", com.pngtuber.studio.engine.Settings.load(p).videoMode)
        p.edit().remove("video_mode").commit()
        assertEquals("crop", com.pngtuber.studio.engine.Settings.load(p).videoMode)
    }

    @Test
    fun cropExcludesStrip() {
        // Celular 20:9 deitado (2400x1080), faixa de 176 px: o recorte é 16:9 (1920) e cabe ao lado da faixa.
        val p = ScreenRecorder.plan(1080, 2400, 176, hideStrip = true, quality = "720")
        assertEquals(2400, p.vw)
        assertEquals(1080, p.vh)
        assertEquals(1920, p.cropW)
        assertEquals(16f / 9f, p.outW.toFloat() / p.outH, 0.02f)
        // Sem esconder: pega a tela toda.
        assertEquals(2400, ScreenRecorder.plan(2400, 1080, 176, hideStrip = false, quality = "720").cropW)
        // Celular 16:9: o recorte encolhe só o necessário para tirar a faixa.
        assertEquals(1920 - 176, ScreenRecorder.plan(1920, 1080, 176, hideStrip = true, quality = "720").cropW)
    }

    @Test
    fun emptyScreens() {
        shot(Robolectric.buildActivity(MainActivity::class.java).setup().get(), "0_main_empty")
    }

    @Test
    fun screens() {
        withFakeAvatar()
        shot(Robolectric.buildActivity(MainActivity::class.java).setup().get(), "1_main")
        shot(Robolectric.buildActivity(StageActivity::class.java).setup().get(), "2_test")
        shot(Robolectric.buildActivity(ExpressionsActivity::class.java).setup().get(), "3_expressions")
        val intent = Intent(ApplicationProvider.getApplicationContext(), ExpressionEditActivity::class.java)
            .putExtra(ExpressionEditActivity.EXTRA_ID, Engine.repo.expressions[1].id)
        shot(Robolectric.buildActivity(ExpressionEditActivity::class.java, intent).setup().get(), "4_edit")
        shot(Robolectric.buildActivity(SettingsActivity::class.java).setup().get(), "5_settings")
    }

    /** Simula a tela do jogo deitada com o avatar flutuante e a faixa de botões (aberta ou escondida). */
    @Test
    fun overlayMockup() {
        mockup(hidden = false, locked = true, name = "6_overlay_mockup")
        mockup(hidden = true, locked = false, name = "7_overlay_menu_escondido")
    }

    @Test
    fun avatarPositionSetting() {
        val p = Engine.prefs
        p.edit().putString(com.pngtuber.studio.engine.Keys.AVATAR_POSITION, "free").commit()
        assertEquals(false, com.pngtuber.studio.engine.Settings.load(p).avatarLocked)
        for (v in listOf("here", "bl", "br", "tl", "tr")) {
            p.edit().putString(com.pngtuber.studio.engine.Keys.AVATAR_POSITION, v).commit()
            assertEquals(true, com.pngtuber.studio.engine.Settings.load(p).avatarLocked)
        }
        p.edit().remove(com.pngtuber.studio.engine.Keys.AVATAR_POSITION).commit()
        assertEquals(false, com.pngtuber.studio.engine.Settings.load(p).avatarLocked)
    }

    private fun mockup(hidden: Boolean, locked: Boolean, name: String) {
        withFakeAvatar()
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        val density = ctx.resources.displayMetrics.density
        val w = 1600
        val h = 720
        val screen = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(screen)
        c.drawColor(0xFF3A7D44.toInt()) // "jogo"
        val p = Paint().apply { color = 0xFF2E5E8C.toInt() }
        c.drawRect(0f, h * 0.6f, w.toFloat(), h.toFloat(), p)

        val sw = (ControlStrip.WIDTH_DP * density).toInt()
        val cropW = minOf(w - sw, h * 16 / 9)
        val left = ((w - sw) - cropW) / 2f

        // avatar flutuante (fundo transparente), no canto de baixo dentro do recorte
        val size = (160 * density).toInt()
        val av = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        Engine.state.talking = true
        AvatarRenderer(true).draw(Canvas(av), size, size, 5000)
        c.drawBitmap(av, left + 16 * density, (h - size - 16 * density), null)

        if (!hidden) {
            val strip = ControlStrip(ctx, true, {}, {}, {})
            strip.setMode(ControlStrip.Mode.RECORDING, System.nanoTime())
            strip.setLocked(locked)
            strip.measure(View.MeasureSpec.makeMeasureSpec(sw, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY))
            strip.layout(0, 0, sw, h)
            c.save()
            c.translate((w - sw).toFloat(), 0f)
            strip.draw(c)
            c.restore()
        } else {
            // lingueta igual à do OverlayService
            val hw = (26 * density).toInt()
            val hh = (76 * density).toInt()
            val r = 14 * density
            val handle = android.widget.ImageView(ctx).apply {
                setImageResource(R.drawable.ic_chevron_left)
                setPadding((2 * density).toInt(), 0, (2 * density).toInt(), 0)
                background = android.graphics.drawable.GradientDrawable().apply {
                    setColor(0xCC120D1F.toInt())
                    cornerRadii = floatArrayOf(r, r, 0f, 0f, 0f, 0f, r, r)
                }
            }
            handle.measure(View.MeasureSpec.makeMeasureSpec(hw, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(hh, View.MeasureSpec.EXACTLY))
            handle.layout(0, 0, hw, hh)
            c.save()
            c.translate((w - hw).toFloat(), ((h - hh) / 2).toFloat())
            handle.draw(c)
            c.restore()
        }

        // contorno do que entra no vídeo (16:9 sem a faixa)
        val line = Paint().apply { style = Paint.Style.STROKE; strokeWidth = 4f; color = Color.YELLOW }
        c.drawRect(left, 2f, left + cropW, h - 2f, line)
        save(screen, name)
    }
}
