package app.vaniala.hundred.android

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext

/** Avisos do servidor: desafios de amigos e sequência em risco. */
@Composable
fun PushSection(session: Session) {
    val context = LocalContext.current
    var on by remember { mutableStateOf(Push.isOn(context) && Reminders.canNotify(context)) }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        on = granted
        session.choosePush(granted)
    }
    Text("Avisos", style = MaterialTheme.typography.titleMedium)
    Text("Receba aviso quando um amigo te desafiar, aceitar ou fizer o desafio, e quando sua sequência estiver em risco.", color = MaterialTheme.colorScheme.onSurfaceVariant)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text("Receber avisos")
        Switch(on, { wanted ->
            if (wanted && !Reminders.canNotify(context)) permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
            else { on = wanted; session.choosePush(wanted) }
        })
    }
}
