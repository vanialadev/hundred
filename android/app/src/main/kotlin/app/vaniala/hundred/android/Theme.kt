package app.vaniala.hundred.android

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

enum class Appearance(val title: String) { SYSTEM("Do aparelho"), LIGHT("Claro"), DARK("Escuro") }

private val light = lightColorScheme(
    primary = Color(0xFFC2410C), onPrimary = Color.White,
    primaryContainer = Color(0xFFFFE3D3), onPrimaryContainer = Color(0xFF3A1202),
    secondaryContainer = Color(0xFFFFE3D3), onSecondaryContainer = Color(0xFF3A1202),
    background = Color(0xFFFFFBF7), surface = Color(0xFFFFFBF7),
    surfaceContainer = Color(0xFFFAF0E8), surfaceContainerHighest = Color(0xFFF3E7DD),
)
private val dark = darkColorScheme(
    primary = Color(0xFFFF9A66), onPrimary = Color(0xFF451500),
    primaryContainer = Color(0xFF6E2705), onPrimaryContainer = Color(0xFFFFDBC9),
    secondaryContainer = Color(0xFF6E2705), onSecondaryContainer = Color(0xFFFFDBC9),
    background = Color(0xFF17120F), surface = Color(0xFF17120F),
    surfaceContainer = Color(0xFF241D19), surfaceContainerHighest = Color(0xFF342B25),
)

@Composable
fun HundredTheme(appearance: Appearance, content: @Composable () -> Unit) {
    val isDark = when (appearance) {
        Appearance.SYSTEM -> isSystemInDarkTheme()
        Appearance.LIGHT -> false
        Appearance.DARK -> true
    }
    // Ícones da barra de status e de navegação acompanham o tema escolhido no app.
    val view = LocalView.current
    SideEffect {
        val window = (view.context as Activity).window
        WindowCompat.getInsetsController(window, view).apply {
            isAppearanceLightStatusBars = !isDark
            isAppearanceLightNavigationBars = !isDark
        }
    }
    MaterialTheme(colorScheme = if (isDark) dark else light, content = content)
}
