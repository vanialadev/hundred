package app.vaniala.hundred.android

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.ChallengeItem
import app.vaniala.hundred.Followed

/** Desafios de hoje com amigos e o botão de desafiar alguém que você segue. */
@Composable
fun ChallengesSection(session: Session, canInvite: Boolean, version: Int, onTodayChanged: () -> Unit) {
    var items by remember { mutableStateOf<List<ChallengeItem>>(emptyList()) }
    var friends by remember { mutableStateOf<List<Followed>?>(null) }
    var picking by remember { mutableStateOf(false) }
    var reload by remember { mutableStateOf(0) }
    var notice by remember { mutableStateOf<String?>(null) }
    val action = rememberAction()
    LaunchedEffect(reload, version) { session.social.challenges().value?.let { items = it } }

    items.forEach { c ->
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                when {
                    c.incoming && c.status == "pending" -> {
                        Text("🤝 @${c.handle} te desafiou", style = MaterialTheme.typography.titleSmall)
                        Text(c.title)
                        Text("Se os dois fizerem hoje, cada um ganha +${c.bonus} pontos.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        MainButton("Aceitar", enabled = !action.busy) {
                            action.run(onSuccess = { reload++; onTodayChanged() }) { session.social.answerChallenge(c.id, true) }
                        }
                        OutlinedButton({ action.run(onSuccess = { reload++ }) { session.social.answerChallenge(c.id, false) } }, enabled = !action.busy, modifier = Modifier.fillMaxWidth()) { Text("Recusar") }
                    }
                    c.status == "pending" -> Text("🤝 Esperando @${c.handle} aceitar o desafio")
                    else -> {
                        Text("🤝 Desafio com @${c.handle}", style = MaterialTheme.typography.titleSmall)
                        Text("Você: ${if (c.myDone) "fez ✓" else "falta fazer"} · @${c.handle}: ${if (c.theirDone) "fez ✓" else "ainda não fez"}")
                        Text(if (c.rewarded) "Bônus de +${c.bonus} pontos recebido! 🎉" else "Quando os dois fizerem: +${c.bonus} pontos para cada.", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
    ErrorText(action.error)
    notice?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
    if (canInvite) OutlinedButton({
        picking = true
        action.run { session.social.following().also { friends = it.value }.error }
    }, modifier = Modifier.fillMaxWidth()) { Text("Desafiar um amigo") }

    if (picking) AlertDialog(
        onDismissRequest = { picking = false },
        title = { Text("Quem você quer desafiar?") },
        text = {
            val list = friends
            Column {
                when {
                    list == null -> Text("Carregando…")
                    list.isEmpty() -> Text("Você ainda não segue ninguém com perfil público. Busque um @usuário no Mural e siga.")
                    else -> list.forEach { f ->
                        TextButton({
                            picking = false
                            action.run(onSuccess = { notice = "Desafio enviado para @${f.handle}!"; reload++ }) { session.social.challenge(f.handle) }
                        }) { Text("@${f.handle}") }
                    }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton({ picking = false }) { Text("Cancelar") } },
    )
}
