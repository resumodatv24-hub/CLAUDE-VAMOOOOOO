package app.opencut.android

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// The neutral tokens of apps/web/src/styles.css and apps/desktop/src/theme.rs, converted from oklch.
private val Neutral50 = Color(0xFFFAFAFA)
private val Neutral100 = Color(0xFFF5F5F5)
private val Neutral200 = Color(0xFFE5E5E5)
private val Neutral400 = Color(0xFFA1A1A1)
private val Neutral500 = Color(0xFF737373)
private val Neutral800 = Color(0xFF262626)
private val Neutral900 = Color(0xFF171717)
private val Neutral950 = Color(0xFF0A0A0A)

private val Light = lightColorScheme(
    primary = Neutral900, onPrimary = Neutral50,
    primaryContainer = Neutral900, onPrimaryContainer = Neutral50,
    secondary = Neutral500, onSecondary = Neutral50,
    secondaryContainer = Neutral200, onSecondaryContainer = Neutral900,
    background = Color.White, onBackground = Neutral950,
    surface = Color.White, onSurface = Neutral950,
    surfaceVariant = Neutral100, onSurfaceVariant = Color(0xFF5C5C5C),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Neutral50, surfaceContainer = Neutral100,
    surfaceContainerHigh = Neutral100, surfaceContainerHighest = Neutral200,
    outline = Neutral500, outlineVariant = Neutral200,
    error = Color(0xFFE7000B), onError = Color.White,
)

private val Dark = darkColorScheme(
    primary = Neutral200, onPrimary = Neutral900,
    primaryContainer = Neutral200, onPrimaryContainer = Neutral900,
    secondary = Neutral400, onSecondary = Neutral900,
    secondaryContainer = Neutral800, onSecondaryContainer = Neutral50,
    background = Neutral950, onBackground = Neutral50,
    surface = Neutral950, onSurface = Neutral50,
    surfaceVariant = Neutral800, onSurfaceVariant = Neutral400,
    surfaceContainerLowest = Neutral950, surfaceContainerLow = Neutral900, surfaceContainer = Neutral900,
    surfaceContainerHigh = Neutral900, surfaceContainerHighest = Neutral800,
    outline = Neutral500, outlineVariant = Neutral800,
    error = Color(0xFFFF6467), onError = Neutral950,
)

// Classic's TIMELINE_TRACK_THEME, darkened so white labels stay readable on them.
val TextClipColor = Color(0xFF2F7A65)
val AudioClipColor = Color(0xFF75479E)
val VideoClipColor = Color(0xFF3F3F46)

@Composable
fun OpenCutTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
