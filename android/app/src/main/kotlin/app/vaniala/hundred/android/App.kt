package app.vaniala.hundred.android

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi

@Composable
fun App(session: Session) {
    HundredTheme(session.appearance) {
        Surface {
            if (session.user == null) AuthFlow(session) else Home(session)
        }
    }
}

@Composable
private fun Home(session: Session) {
    var tab by rememberSaveable { mutableStateOf(0) }
    var editing by rememberSaveable { mutableStateOf(false) }
    var suggesting by rememberSaveable { mutableStateOf(false) }
    var trails by rememberSaveable { mutableStateOf(false) }
    var premium by rememberSaveable { mutableStateOf(false) }
    var uid by rememberSaveable { mutableStateOf("") }
    var person by rememberSaveable { mutableStateOf<String?>(null) }
    // null = ainda carregando; false = primeira vez, precisa escolher.
    var chosen by rememberSaveable { mutableStateOf<Boolean?>(null) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var attempt by remember { mutableStateOf(0) }
    LaunchedEffect(attempt) {
        session.checkSession()
        val result = session.today.preferences()
        loadError = result.error
        result.preferences?.let { chosen = it.contexts.isNotEmpty() }
    }
    BackHandler(premium) { premium = false }
    BackHandler(trails) { trails = false }
    BackHandler(suggesting) { suggesting = false }
    BackHandler(person != null) { person = null }
    BackHandler(editing && chosen == true) { editing = false }
    BackHandler(!editing && tab != 0) { tab = 0 }
    when {
        chosen == null -> Screen("Hundred") {
            if (loadError == null) CircularProgressIndicator() else {
                ErrorText(loadError)
                MainButton("Tentar de novo") { loadError = null; attempt++ }
            }
        }
        premium -> PremiumScreen(session, uid, onBack = { premium = false }, onPurchased = { premium = false })
        trails -> TrailsScreen(session) { trails = false }
        suggesting -> SuggestScreen(session) { suggesting = false }
        person != null -> PersonScreen(session, person!!) { person = null }
        chosen == false || editing -> PreferencesScreen(session, first = chosen == false, onDone = { chosen = true; editing = false }, onBack = { editing = false })
        else -> Scaffold(
            contentWindowInsets = WindowInsets(0),
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(tab == 0, { tab = 0 }, { Icon(Icons.Default.CheckCircle, null) }, label = { Text("Hoje") })
                    NavigationBarItem(tab == 1, { tab = 1 }, { Icon(Icons.Default.Star, null) }, label = { Text("Mural") })
                    NavigationBarItem(tab == 2, { tab = 2 }, { Icon(Icons.Default.DateRange, null) }, label = { Text("Calendário") })
                    NavigationBarItem(tab == 3, { tab = 3 }, { Icon(Icons.Default.Person, null) }, label = { Text("Perfil") })
                }
            },
        ) { padding ->
            Box(Modifier.padding(padding).consumeWindowInsets(padding)) {
                when (tab) {
                    0 -> TodayScreen(session, onTrails = { trails = true }, onPremium = { id -> uid = id; premium = true })
                    1 -> MuralScreen(session) { person = it }
                    2 -> CalendarScreen(session)
                    else -> ProfileScreen(session, onPreferences = { editing = true }, onSuggest = { suggesting = true })
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ProfileScreen(session: Session, onPreferences: () -> Unit, onSuggest: () -> Unit) {
    var confirming by remember { mutableStateOf(false) }
    var password by remember { mutableStateOf("") }
    val action = rememberAction()
    Screen("Perfil") {
        Text(session.user?.name.orEmpty(), style = MaterialTheme.typography.headlineSmall)
        Text(session.user?.email.orEmpty(), color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text("Tema", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Appearance.entries.forEach {
                FilterChip(session.appearance == it, { session.chooseAppearance(it) }, { Text(it.title) })
            }
        }
        MainButton("Minhas preferências", onClick = onPreferences)
        MainButton("Sugerir atividade", onClick = onSuggest)
        ReminderSection()
        PushSection(session)
        PublicProfileSection(session)
        ErrorText(action.error)
        MainButton("Sair da conta", enabled = !action.busy) { session.logout() }
        TextButton({ confirming = true }) { Text("Excluir conta", color = MaterialTheme.colorScheme.error) }
    }
    if (confirming) AlertDialog(
        onDismissRequest = { confirming = false },
        title = { Text("Excluir conta?") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Apaga seus dados. Não dá para desfazer. Digite sua senha para confirmar.")
                Field("Senha", password, { password = it }, password = true)
            }
        },
        confirmButton = {
            TextButton({
                confirming = false
                val typed = password
                password = ""
                action.run(onSuccess = { session.user = null }) { session.auth.deleteAccount(typed) }
            }) { Text("Excluir", color = MaterialTheme.colorScheme.error) }
        },
        dismissButton = { TextButton({ confirming = false }) { Text("Cancelar") } },
    )
}
