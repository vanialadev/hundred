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
