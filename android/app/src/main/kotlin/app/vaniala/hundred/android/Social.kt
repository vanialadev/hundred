package app.vaniala.hundred.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.FeedItem
import app.vaniala.hundred.Person
import app.vaniala.hundred.Reaction

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MuralScreen(session: Session, onOpen: (String) -> Unit) {
    var everyone by rememberSaveable { mutableStateOf(false) }
    var items by remember { mutableStateOf<List<FeedItem>?>(null) }
    var search by rememberSaveable { mutableStateOf("") }
    var attempt by remember { mutableStateOf(0) }
    val action = rememberAction()
    LaunchedEffect(everyone, attempt) {
        items = null
        action.run { session.social.feed(everyone).also { items = it.value }.error }
    }
    Screen("Mural") {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(!everyone, { everyone = false }, { Text("Quem eu sigo") })
            FilterChip(everyone, { everyone = true }, { Text("Todos") })
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            Field("Buscar @usuário", search, { search = it })
        }
        MainButton("Ver perfil", enabled = search.isNotBlank()) { onOpen(search.trim().removePrefix("@")) }
        ErrorText(action.error)
        val list = items
        when {
            list == null -> if (action.error == null) CircularProgressIndicator() else MainButton("Tentar de novo") { attempt++ }
            list.isEmpty() -> Text(if (everyone) "Ainda ninguém publicou nada." else "Você ainda não segue ninguém, ou quem você segue ainda não fez nada. Busque um @usuário ou veja a aba Todos.")
            else -> list.forEach { item -> FeedCard(session, item, onOpen) }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FeedCard(session: Session, item: FeedItem, onOpen: (String) -> Unit) {
    var mine by remember(item) { mutableStateOf(item.mine) }
    var counts by remember(item) { mutableStateOf(item.reactions) }
    val action = rememberAction()
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("@${item.handle} · ${item.level}", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, modifier = Modifier.clickable { onOpen(item.handle) })
            Text(item.title, style = MaterialTheme.typography.titleMedium)
            Text(item.day, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Reaction.entries.forEach { reaction ->
                    val on = mine == reaction.id
                    FilterChip(on, {
                        val before = mine
                        val next = if (on) null else reaction
                        // Atualiza na hora e desfaz se o servidor recusar.
                        counts = counts.toMutableMap().also { map ->
                            if (before.isNotEmpty()) map[before] = ((map[before] ?: 1) - 1).coerceAtLeast(0)
                            if (next != null) map[next.id] = (map[next.id] ?: 0) + 1
                        }
                        mine = next?.id.orEmpty()
                        action.run { session.social.react(item.handle, item.day, next) }
                    }, { Text("${reaction.emoji} ${counts[reaction.id] ?: 0}") })
                }
            }
            ErrorText(action.error)
        }
    }
}

@Composable
fun PersonScreen(session: Session, handle: String, onBack: () -> Unit) {
    var person by remember { mutableStateOf<Person?>(null) }
    var following by remember { mutableStateOf(false) }
    var reporting by remember { mutableStateOf(false) }
    var reason by remember { mutableStateOf("") }
    var notice by remember { mutableStateOf<String?>(null) }
    var attempt by remember { mutableStateOf(0) }
    val load = rememberAction()
    val action = rememberAction()
    LaunchedEffect(handle, attempt) {
        load.run { session.social.person(handle).also { r -> person = r.value; following = r.value?.following ?: false }.error }
    }
    Screen(if (handle.isBlank()) "Perfil" else "@$handle", onBack) {
        val current = person
        if (current == null) {
            if (load.error == null) CircularProgressIndicator() else {
                ErrorText(load.error)
                MainButton("Tentar de novo") { attempt++ }
            }
            return@Screen
        }
        Text(current.name + if (current.collaborator) " 🤝" else "", style = MaterialTheme.typography.headlineSmall)
        if (current.medals.isNotEmpty()) Text(current.medals.joinToString(" ") { "${it.emoji}🏅" })
        if (current.collaborator) Text("Colaborador: sugeriu atividade aprovada", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelMedium)
        Text("🏅 ${current.level.name} · 🔥 ${current.streak} dias · ⭐ ${current.points} pontos · ${current.done} feitas · ${current.followers} seguidores")
        if (!current.mine) {
            if (following) OutlinedButton({
                action.run(onSuccess = { following = false }) { session.social.unfollow(current.handle) }
            }, enabled = !action.busy, modifier = Modifier.fillMaxWidth()) { Text("Deixar de seguir") }
            else MainButton("Seguir", enabled = !action.busy) {
                action.run(onSuccess = { following = true }) { session.social.follow(current.handle) }
            }
        }
        ErrorText(action.error)
        notice?.let { Text(it) }
        Text("Últimas atividades", style = MaterialTheme.typography.titleMedium)
        if (current.recent.isEmpty()) Text("Ainda não fez nenhuma.")
        current.recent.forEach { Text("${it.day} · ${it.title}") }
        if (!current.mine) {
            TextButton({ reporting = true }) { Text("Denunciar") }
            TextButton({
                action.run(onSuccess = { onBack() }) { session.social.block(current.handle) }
            }) { Text("Bloquear", color = MaterialTheme.colorScheme.error) }
        }
    }
    if (reporting) AlertDialog(
        onDismissRequest = { reporting = false },
        title = { Text("Denunciar @$handle") },
        text = { Field("Motivo", reason, { reason = it }) },
        confirmButton = {
            TextButton({
                reporting = false
                action.run(onSuccess = { notice = "Obrigado. Vamos analisar."; reason = "" }) { session.social.report(handle, reason) }
            }) { Text("Enviar") }
        },
        dismissButton = { TextButton({ reporting = false }) { Text("Cancelar") } },
    )
}

/** Escolher o nome de usuário e se o perfil é público. */
@Composable
fun PublicProfileSection(session: Session) {
    var handle by rememberSaveable { mutableStateOf("") }
    var public by rememberSaveable { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    val action = rememberAction()
    LaunchedEffect(Unit) {
        session.social.profile().value?.let { handle = it.handle; public = it.visible }
    }
    Text("Perfil público", style = MaterialTheme.typography.titleMedium)
    Text("Por padrão seu perfil é privado. Se ligar, outras pessoas veem seu nome de usuário, nome, sequência e o que você fez.", color = MaterialTheme.colorScheme.onSurfaceVariant)
    Field("Nome de usuário", handle, { handle = it; saved = false })
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text("Deixar público")
        Switch(public, { public = it; saved = false })
    }
    ErrorText(action.error)
    MainButton(if (saved) "Salvo ✓" else "Salvar perfil", enabled = !action.busy) {
        action.run(onSuccess = { saved = true }) { session.social.saveProfile(handle, public).error }
    }
}

/** Ligar o lembrete diário e escolher a hora. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReminderSection() {
    val context = androidx.compose.ui.platform.LocalContext.current
    var on by remember { mutableStateOf(Reminders.isOn(context)) }
    var hour by remember { mutableStateOf(Reminders.hour(context)) }
    val permission = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.RequestPermission(),
    ) { granted ->
        on = granted
        Reminders.choose(context, granted, hour)
    }
    Text("Lembrete diário", style = MaterialTheme.typography.titleMedium)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text("Avisar todo dia")
        Switch(on, { wanted ->
            if (wanted && !Reminders.canNotify(context)) permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
            else { on = wanted; Reminders.choose(context, wanted, hour) }
        })
    }
    if (on) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(8, 12, 18, 20).forEach { option ->
            FilterChip(hour == option, { hour = option; Reminders.choose(context, true, option) }, { Text("${option}h") })
        }
    }
}
