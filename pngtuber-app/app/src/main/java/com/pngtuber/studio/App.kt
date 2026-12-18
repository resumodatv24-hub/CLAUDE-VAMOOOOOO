package com.pngtuber.studio

import android.app.Application
import com.pngtuber.studio.engine.Engine

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Engine.init(this)
    }
}
