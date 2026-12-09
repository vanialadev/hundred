package app.vaniala.hundred.android

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.Context
import app.vaniala.hundred.MySuggestion
import app.vaniala.hundred.Theme

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SuggestScreen(session: Session, onBack: () -> Unit) {
    var title by rememberSaveable { mutableStateOf("") }
    var theme by rememberSaveable { mutableStateOf<Theme?>(null) }
    var contexts by rememberSaveable { mutableStateOf(setOf<Context>()) }
    var minutes by rememberSaveable { mutableStateOf(30) }
    var sent by remember { mutableStateOf(false) }
    var mine by remember { mutableStateOf<List<MySuggestion>>(emptyList()) }
    var reload by remember { mutableStateOf(0) }
    val action = rememberAction()
    LaunchedEffect(reload) { session.social.mySuggestions().value?.let { mine = it } }
    Screen("Sugerir atividade", onBack) {
        Text("Tem uma ideia boa? Se for aprovada, entra no app e você ganha o selo de colaborador.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        Field("O que fazer (ex.: Aprenda a fazer pão em casa)", title, { title = it; sent = false })
        Text("Assunto", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(theme == null, { theme = null }, { Text("Geral") })
            Theme.entries.forEach { FilterChip(theme == it, { theme = it }, { Text(it.title) }) }
        }
        Text("Com quem dá para fazer", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Context.entries.forEach { item ->
                FilterChip(item in contexts, { contexts = if (item in contexts) contexts - item else contexts + item }, { Text(item.title) })
            }
        }
        Text("Quanto tempo leva", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(15, 30, 60, 90, 120).forEach { FilterChip(minutes == it, { minutes = it }, { Text("$it min") }) }
        }
        ErrorText(action.error)
        if (sent) Text("Enviada! Vamos analisar.", color = MaterialTheme.colorScheme.primary)
        MainButton("Enviar sugestão", enabled = !action.busy) {
            action.run(onSuccess = { sent = true; title = ""; reload++ }) { session.social.suggest(title, theme, contexts, minutes) }
        }
        if (mine.isNotEmpty()) {
            Text("Minhas sugestões", style = MaterialTheme.typography.titleMedium)
            mine.forEach { Text("${it.title} · ${it.statusLabel}") }
        }
    }
}
