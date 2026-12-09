package app.vaniala.hundred.android

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.Context
import app.vaniala.hundred.Theme
import app.vaniala.hundred.Today

@Composable
fun TodayScreen(session: Session) {
    var today by remember { mutableStateOf<Today?>(null) }
    var attempt by remember { mutableStateOf(0) }
    val action = rememberAction()
    LaunchedEffect(attempt) { action.run { session.today.today().also { today = it.today }.error } }
    Screen("Hoje") {
        Text("Olá, ${session.user?.name.orEmpty()}!", style = MaterialTheme.typography.headlineSmall)
        val current = today
        if (current == null) {
            if (action.error == null) CircularProgressIndicator() else {
                ErrorText(action.error)
                MainButton("Tentar de novo") { attempt++ }
            }
            return@Screen
        }
        Text(current.plan.label, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge)
        Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
            Text("🔥 ${current.streak} ${if (current.streak == 1) "dia" else "dias"}")
            Text("⭐ ${current.points} pontos")
        }
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(if (current.done) "Feito hoje ✓" else "Sua atividade do dia", style = MaterialTheme.typography.labelLarge)
                Text(current.activity.title, style = MaterialTheme.typography.titleLarge)
                Text("Cerca de ${current.activity.minutes} min · +${current.activity.points} pontos", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        ErrorText(action.error)
        if (current.done) {
            Text("Muito bem! Amanhã tem outra.")
            val context = androidx.compose.ui.platform.LocalContext.current
            OutlinedButton(onClick = {
                val send = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(android.content.Intent.EXTRA_TEXT, "Fiz hoje: ${current.activity.title} 🔥 ${current.streak} dias seguidos no Hundred! https://vanialadev.github.io/hundred/")
                }
                context.startActivity(android.content.Intent.createChooser(send, "Compartilhar"))
            }, modifier = Modifier.fillMaxWidth()) { Text("Compartilhar") }
        } else {
            MainButton("Fiz!", enabled = !action.busy) {
                action.run { session.today.markDone().also { r -> r.today?.let { today = it } }.error }
            }
            if (current.swapsLeft > 0) OutlinedButton(
                onClick = { action.run { session.today.swap().also { r -> r.today?.let { today = it } }.error } },
                enabled = !action.busy,
                modifier = Modifier.fillMaxWidth(),
            ) { Text(if (current.plan.showsAds) "Trocar atividade (${current.swapsLeft})" else "Trocar atividade") }
        }
        if (current.plan.showsAds) AdBanner()
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PreferencesScreen(session: Session, first: Boolean, onDone: () -> Unit, onBack: () -> Unit) {
    var contexts by rememberSaveable { mutableStateOf(setOf<Context>()) }
    var themes by rememberSaveable { mutableStateOf(setOf<Theme>()) }
    val action = rememberAction()
    LaunchedEffect(Unit) {
        // Quem já escolheu vê as próprias escolhas.
        session.today.preferences().preferences?.let {
            if (contexts.isEmpty()) { contexts = it.contexts.toSet(); themes = it.themes.toSet() }
        }
    }
    Screen(if (first) "Vamos começar" else "Preferências", if (first) null else onBack) {
        Text("Com quem você costuma fazer as atividades?", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Context.entries.forEach { item ->
                FilterChip(item in contexts, { contexts = if (item in contexts) contexts - item else contexts + item }, { Text(item.title) })
            }
        }
        Text("Do que você gosta? (opcional)", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Theme.entries.forEach { item ->
                FilterChip(item in themes, { themes = if (item in themes) themes - item else themes + item }, { Text(item.title) })
            }
        }
        ErrorText(action.error)
        MainButton("Salvar", enabled = !action.busy) {
            action.run(onSuccess = onDone) { session.today.savePreferences(contexts, themes).error }
        }
    }
}
