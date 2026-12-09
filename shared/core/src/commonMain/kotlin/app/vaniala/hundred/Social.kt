package app.vaniala.hundred

import kotlinx.serialization.Serializable

@Serializable
data class PublicProfile(val handle: String = "", @kotlinx.serialization.SerialName("public") val visible: Boolean = false)

@Serializable
data class Recent(val day: String, val title: String)

@Serializable
data class Person(
    val handle: String,
    val name: String,
    val points: Int,
    val streak: Int,
    val level: Level = Level(),
    val done: Int,
    val followers: Int,
    val following: Boolean,
    val mine: Boolean,
    val collaborator: Boolean = false,
    val medals: List<Medal> = emptyList(),
    val recent: List<Recent> = emptyList(),
)

@Serializable
data class FeedItem(
    val handle: String,
    val name: String,
    val level: String = "",
    val day: String,
    val title: String,
    val theme: String = "",
    val reactions: Map<String, Int> = emptyMap(),
    val mine: String = "",
)

@Serializable
data class Followed(val handle: String, val name: String)

/** Reações do mural. O id é o que o servidor guarda. */
enum class Reaction(val id: String, val emoji: String) {
    CLAP("clap", "👏"),
    FIRE("fire", "🔥"),
    HEART("heart", "❤️"),
}

@Serializable
data class CalendarDay(
    val day: String,
    val title: String,
    val done: Boolean,
    val replayed: Boolean,
    val canReplay: Boolean,
    val replayPoints: Int,
)

@Serializable
data class ReplayResult(val gained: Int, val points: Int, val level: Level)

@Serializable
data class SuggestionBody(val title: String, val theme: String, val contexts: List<String>, val minutes: Int)

@Serializable
data class MySuggestion(val title: String, val status: String) {
    val statusLabel: String
        get() = when (status) {
            "approved" -> "Aprovada ✓"
            "rejected" -> "Não aprovada"
            else -> "Em análise"
        }
}

@Serializable
data class TrailInfo(
    val id: String,
    val emoji: String,
    val name: String,
    val about: String,
    val days: Int,
    val bonus: Int,
    val active: Boolean,
    val progress: Int,
    val completed: Boolean,
)

/** Desafio de hoje com um amigo. `status`: pending ou accepted. */
@Serializable
data class ChallengeItem(
    val id: Int,
    val incoming: Boolean,
    val handle: String,
    val name: String,
    val title: String,
    val status: String,
    val myDone: Boolean,
    val theirDone: Boolean,
    val bonus: Int,
    val rewarded: Boolean,
)
