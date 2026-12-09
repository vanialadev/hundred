package app.vaniala.hundred.android

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.vaniala.hundred.CalendarDay
import java.time.LocalDate
import java.time.YearMonth

private val NAMES = listOf("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro")

@Composable
fun CalendarScreen(session: Session) {
    var month by rememberSaveable { mutableStateOf(YearMonth.now().toString()) }
    var days by remember { mutableStateOf<List<CalendarDay>>(emptyList()) }
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var reload by remember { mutableStateOf(0) }
    val action = rememberAction()
    LaunchedEffect(month, reload) { action.run { session.social.calendar(month).also { days = it.value ?: days }.error } }
    val ym = YearMonth.parse(month)
    val byDay = days.associateBy { it.day }
    Screen("Calendário") {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            TextButton({ month = ym.minusMonths(1).toString(); selected = null }) { Text("‹") }
            Text("${NAMES[ym.monthValue - 1]} de ${ym.year}", style = MaterialTheme.typography.titleMedium)
            TextButton({ month = ym.plusMonths(1).toString(); selected = null }, enabled = ym < YearMonth.now()) { Text("›") }
        }
        Row(Modifier.fillMaxWidth()) {
            listOf("D", "S", "T", "Q", "Q", "S", "S").forEach {
                Text(it, Modifier.weight(1f), textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        // Domingo é a primeira coluna.
        val offset = ym.atDay(1).dayOfWeek.value % 7
        val cells = List(offset) { null } + (1..ym.lengthOfMonth()).map { ym.atDay(it) }
        cells.chunked(7).forEach { week ->
            Row(Modifier.fillMaxWidth()) {
                (week + List(7 - week.size) { null }).forEach { date ->
                    Box(Modifier.weight(1f).aspectRatio(1f).padding(2.dp), contentAlignment = Alignment.Center) {
                        if (date != null) DayCell(date, byDay[date.toString()], date.toString() == selected) { selected = date.toString() }
                    }
                }
            }
        }
        ErrorText(action.error)
        notice?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
        val entry = selected?.let { byDay[it] }
        when {
            selected == null -> Text("Toque em um dia para ver a atividade dele.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            entry == null -> Text("Nesse dia não houve atividade.")
            else -> {
                Text(entry.title, style = MaterialTheme.typography.titleMedium)
                Text(if (entry.done) "Feita ✓" else "Não feita", color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (entry.replayed) Text("Já refeita")
                if (entry.canReplay) OutlinedButton({
                    action.run(onSuccess = { notice = "Refeita! Você ganhou ${entry.replayPoints} pontos."; reload++ }) {
                        session.social.replay(entry.day).error
                    }
                }, enabled = !action.busy, modifier = Modifier.fillMaxWidth()) { Text("Refazer por metade dos pontos (+${entry.replayPoints})") }
                if (entry.canReplay) Text("Refazer não conta na sequência.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun DayCell(date: LocalDate, entry: CalendarDay?, selected: Boolean, onClick: () -> Unit) {
    val color = when {
        entry?.done == true -> MaterialTheme.colorScheme.primary
        entry?.replayed == true -> MaterialTheme.colorScheme.primaryContainer
        entry != null -> MaterialTheme.colorScheme.surfaceContainerHighest
        else -> MaterialTheme.colorScheme.surfaceContainer
    }
    Box(
        Modifier.fillMaxWidth().aspectRatio(1f).clip(CircleShape).background(color).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            "${date.dayOfMonth}",
            color = if (entry?.done == true) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
            style = if (selected) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyMedium,
        )
    }
}
