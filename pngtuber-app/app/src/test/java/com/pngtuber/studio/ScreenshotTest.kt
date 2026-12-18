package com.pngtuber.studio

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import androidx.test.core.app.ApplicationProvider
import com.pngtuber.studio.engine.Engine
import com.pngtuber.studio.engine.Keys
import com.pngtuber.studio.render.AvatarRenderer
import com.pngtuber.studio.ui.ExpressionEditActivity
import com.pngtuber.studio.ui.ExpressionsActivity
import com.pngtuber.studio.ui.MainActivity
import com.pngtuber.studio.ui.SettingsActivity
import com.pngtuber.studio.ui.StageActivity
import org.junit.Assert.assertEquals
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

    private fun shot(a: Activity, name: String) {
        ShadowLooper.idleMainLooper()
        val v = a.window.decorView
        val bmp = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        bmp.eraseColor(Color.BLACK)
        v.draw(Canvas(bmp))
        save(bmp, name)
    }

    @Test
    fun defaultAvatarIsCreated() {
        val list = Engine.repo.expressions
        assertEquals(5, list.size)
        list.forEach { e -> e.images().forEach { assertTrue(Engine.images.file(it).exists()) } }
    }

    @Test
    fun renderFrames() {
        Engine.prefs.edit().putString(Keys.BG_TYPE, "purple").commit()
        val r = AvatarRenderer(false)
        val st = Engine.state
        val w = 360
        val h = 640
        // Tira com: parado | pulinho em 0%, 25%, 50%, 75%, 100% | cada expressão falando
        val frames = mutableListOf<Bitmap>()
        fun frame(now: Long, talking: Boolean, expr: Int = 0, bar: Boolean = false): Bitmap {
            st.exprIndex = expr
            st.talking = talking
            val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            r.draw(Canvas(b), w, h, now, bar)
            return b
        }
        st.talkStartAt = -100_000
        frames += frame(10_000, false)
        st.talkStartAt = 20_000
        for (t in listOf(0, 55, 110, 165, 220)) frames += frame(20_000L + t, true)
        for (i in 1 until Engine.repo.expressions.size) frames += frame(60_000L + i * 5000, true, i)
        frames += frame(90_000, true, 2, bar = true)

        val strip = Bitmap.createBitmap(w * frames.size, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(strip)
        frames.forEachIndexed { i, b -> c.drawBitmap(b, (i * w).toFloat(), 0f, null) }
        save(strip, "frames")
        save(frames.last(), "video_with_buttons")
        Engine.prefs.edit().putString(Keys.BG_TYPE, "green").commit()
    }

    @Test
    fun screens() {
        Engine.state.talking = false
        Engine.state.exprIndex = 0
        shot(Robolectric.buildActivity(MainActivity::class.java).setup().get(), "1_main")
        shot(Robolectric.buildActivity(StageActivity::class.java).setup().get(), "2_stage")
        shot(Robolectric.buildActivity(ExpressionsActivity::class.java).setup().get(), "3_expressions")
        val id = Engine.repo.expressions[1].id
        val intent = Intent(ApplicationProvider.getApplicationContext(), ExpressionEditActivity::class.java)
            .putExtra(ExpressionEditActivity.EXTRA_ID, id)
        shot(Robolectric.buildActivity(ExpressionEditActivity::class.java, intent).setup().get(), "4_edit")
        shot(Robolectric.buildActivity(SettingsActivity::class.java).setup().get(), "5_settings")
    }
}
