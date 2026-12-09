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
fun TodayScreen(session: Session, onTrails: () -> Unit, onPremium: (String) -> Unit) {
    var today by remember { mutableStateOf<Today?>(null) }
    var attempt by remember { mutableStateOf(0) }
    var leveledUp by remember { mutableStateOf<Today?>(null) }
    var challengeBonus by remember { mutableStateOf(0) }
    var adError by remember { mutableStateOf<String?>(null) }
    var medal by remember { mutableStateOf<app.vaniala.hundred.Medal?>(null) }
    val action = rememberAction()
    val appContext = androidx.compose.ui.platform.LocalContext.current.applicationContext
    LaunchedEffect(attempt) { action.run { session.today.today().also { today = it.today; it.today?.let { t -> WidgetState.save(appContext, t) } }.error } }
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
        if (current.plan.type != "premium") OutlinedButton({ onPremium(current.uid) }, modifier = Modifier.fillMaxWidth()) { Text("⭐ Assinar o Premium") }
        Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
            Text("🔥 ${current.streak} ${if (current.streak == 1) "dia" else "dias"}")
            Text("⭐ ${current.points} pontos")
        }
        LevelBar(current.level, current.points)
        current.trail?.let { Text("${it.emoji} ${it.name} · ${it.progress} de ${it.total} dias", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge) }
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(if (current.done) "Feito hoje ✓" else "Sua atividade do dia", style = MaterialTheme.typography.labelLarge)
                Text(current.activity.title, style = MaterialTheme.typography.titleLarge)
                Text("Cerca de ${current.activity.minutes} min · +${current.activity.points} pontos", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        ChallengesSection(session, canInvite = !current.done, version = attempt) { attempt++ }
        ErrorText(action.error)
        if (current.done) {
            Text("Muito bem! Amanhã tem outra.")
            val context = androidx.compose.ui.platform.LocalContext.current
            val card = Card("Fiz hoje!", current.activity.title, current.points, current.streak, current.level.name)
            OutlinedButton({ ShareCard.share(context, card, story = false) }, modifier = Modifier.fillMaxWidth()) { Text("Compartilhar imagem") }
            OutlinedButton({ ShareCard.share(context, card, story = true) }, modifier = Modifier.fillMaxWidth()) { Text("Compartilhar para stories") }
        } else {
            MainButton("Fiz!", enabled = !action.busy) {
                action.run {
                    session.today.markDone().also { r ->
                        r.today?.let { new ->
                            if (new.level.index > current.level.index) leveledUp = new
                            if (new.medal != null) medal = new.medal
                            if (new.challengeBonus > 0) challengeBonus = new.challengeBonus
                            today = new
                            WidgetState.save(appContext, new)
                        }
                    }.error
                }
            }
            if (current.swapsLeft > 0) OutlinedButton(
                onClick = { action.run { session.today.swap().also { r -> r.today?.let { today = it } }.error } },
                enabled = !action.busy,
                modifier = Modifier.fillMaxWidth(),
            ) { Text(if (current.plan.showsAds) "Trocar atividade (${current.swapsLeft})" else "Trocar atividade") }
            if (current.swapsLeft == 0 && current.canWatchAd) {
                val activity = androidx.compose.ui.platform.LocalContext.current as? android.app.Activity
                OutlinedButton(
                    onClick = {
                        if (activity != null) showRewardedAd(
                            activity,
                            onReward = { action.run { session.today.swapBonus().also { r -> r.today?.let { today = it } }.error } },
                            onFail = { adError = it },
                        )
                    },
                    enabled = !action.busy,
                    modifier = Modifier.fillMaxWidth(),
                ) { Text("▶ Assistir a um anúncio para trocar de novo") }
                adError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        }
        OutlinedButton(onTrails, modifier = Modifier.fillMaxWidth()) { Text("Trilhas de 7 dias") }
        if (current.plan.showsAds) AdBanner()
    }
    if (challengeBonus > 0) androidx.compose.material3.AlertDialog(
        onDismissRequest = { challengeBonus = 0 },
        title = { Text("🤝 Desafio cumprido!") },
        text = { Text("Vocês dois fizeram. Você ganhou +$challengeBonus pontos.") },
        confirmButton = { androidx.compose.material3.TextButton({ challengeBonus = 0 }) { Text("Oba!") } },
    )
    medal?.let { earned ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { medal = null },
            title = { Text("${earned.emoji} Trilha concluída!") },
            text = { Text("Você terminou a ${earned.name} e ganhou uma medalha e +${earned.bonus} pontos.") },
            confirmButton = { androidx.compose.material3.TextButton({ medal = null }) { Text("Oba!") } },
        )
    }
    leveledUp?.let { new ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { leveledUp = null },
            title = { Text("🎉 Novo nível!") },
            text = { Text("Você agora é ${new.level.name}. Continue assim!") },
            confirmButton = { androidx.compose.material3.TextButton({ leveledUp = null }) { Text("Oba!") } },
            dismissButton = {
                val context = androidx.compose.ui.platform.LocalContext.current
                androidx.compose.material3.TextButton({
                    ShareCard.share(context, Card("Novo nível!", new.level.name, new.points, new.streak, new.level.name), story = false)
                }) { Text("Compartilhar") }
            },
        )
    }
}

/** Nível atual e quanto falta para o próximo. */
@Composable
fun LevelBar(level: app.vaniala.hundred.Level, points: Int) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text("🏅 ${level.name}", style = MaterialTheme.typography.titleMedium)
        val next = level.nextAt
        if (next != null) {
            androidx.compose.material3.LinearProgressIndicator(
                progress = { (points.toFloat() / next).coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth(),
            )
            Text("Faltam ${next - points} pontos para ${level.nextName}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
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
