package app.vaniala.hundred.android

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.TrailInfo

@Composable
fun TrailsScreen(session: Session, onBack: () -> Unit) {
    var trails by remember { mutableStateOf<List<TrailInfo>?>(null) }
    var reload by remember { mutableStateOf(0) }
    val action = rememberAction()
    LaunchedEffect(reload) { action.run { session.social.trails().also { trails = it.value ?: trails }.error } }
    Screen("Trilhas", onBack) {
        Text("Pacotes de 7 dias com um tema. Durante a trilha, as atividades do dia vêm dela. Ao terminar você ganha uma medalha e pontos extras.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        ErrorText(action.error)
        val list = trails
        if (list == null) { if (action.error == null) CircularProgressIndicator(); return@Screen }
        val busyTrail = list.any { it.active }
        list.forEach { trail ->
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${trail.emoji} ${trail.name}${if (trail.completed) " 🏅" else ""}", style = MaterialTheme.typography.titleMedium)
                    Text(trail.about, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (trail.active) {
                        LinearProgressIndicator(progress = { trail.progress / trail.days.toFloat() }, modifier = Modifier.fillMaxWidth())
                        Text("Dia ${trail.progress} de ${trail.days} feitos")
                        OutlinedButton({ action.run(onSuccess = { reload++ }) { session.social.leaveTrail() } }, enabled = !action.busy) { Text("Sair da trilha") }
                    } else MainButton(if (trail.completed) "Fazer de novo (+${trail.bonus} só na 1ª vez)" else "Começar (+${trail.bonus} pontos no fim)", enabled = !busyTrail && !action.busy) {
                        action.run(onSuccess = { reload++ }) { session.social.startTrail(trail.id) }
                    }
                }
            }
        }
        if (busyTrail) Text("Você só pode fazer uma trilha por vez.", style = MaterialTheme.typography.bodySmall)
    }
}
