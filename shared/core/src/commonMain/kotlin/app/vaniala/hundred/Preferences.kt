package app.vaniala.hundred

import kotlinx.serialization.Serializable

/** Com quem a pessoa faz as atividades. Os ids são os mesmos do backend. */
@Serializable
enum class Context(val id: String, val title: String) {
    @kotlinx.serialization.SerialName("alone") ALONE("alone", "Sozinho(a)"),
    @kotlinx.serialization.SerialName("partner") PARTNER("partner", "Com parceiro(a)"),
    @kotlinx.serialization.SerialName("mother") MOTHER("mother", "Com a mãe"),
    @kotlinx.serialization.SerialName("father") FATHER("father", "Com o pai"),
    @kotlinx.serialization.SerialName("sibling") SIBLING("sibling", "Com irmão ou irmã"),
    @kotlinx.serialization.SerialName("friends") FRIENDS("friends", "Com amigos"),
    @kotlinx.serialization.SerialName("kids") KIDS("kids", "Com crianças"),
    @kotlinx.serialization.SerialName("work") WORK("work", "No trabalho"),
    @kotlinx.serialization.SerialName("family") FAMILY("family", "Com a família"),
}

/** Assuntos de que a pessoa gosta. */
@Serializable
enum class Theme(val id: String, val title: String) {
    @kotlinx.serialization.SerialName("esporte") SPORT("esporte", "Esporte"),
    @kotlinx.serialization.SerialName("livros") BOOKS("livros", "Livros"),
    @kotlinx.serialization.SerialName("cinema") CINEMA("cinema", "Cinema"),
    @kotlinx.serialization.SerialName("musica") MUSIC("musica", "Música"),
    @kotlinx.serialization.SerialName("culinaria") FOOD("culinaria", "Culinária"),
    @kotlinx.serialization.SerialName("viagem") TRAVEL("viagem", "Viagem"),
    @kotlinx.serialization.SerialName("arte") ART("arte", "Arte"),
    @kotlinx.serialization.SerialName("natureza") NATURE("natureza", "Natureza"),
    @kotlinx.serialization.SerialName("jogos") GAMES("jogos", "Jogos"),
    @kotlinx.serialization.SerialName("bemestar") WELLBEING("bemestar", "Bem-estar"),
    @kotlinx.serialization.SerialName("aprender") LEARNING("aprender", "Aprender"),
    @kotlinx.serialization.SerialName("casa") HOME("casa", "Casa"),
    @kotlinx.serialization.SerialName("danca") DANCE("danca", "Dança"),
}

@Serializable
data class Preferences(val contexts: List<Context> = emptyList(), val themes: List<Theme> = emptyList())

@Serializable
data class Activity(val id: Int, val title: String, val minutes: Int, val points: Int, val theme: String)

/** "premium", "trial" (7 dias grátis) ou "free" (com anúncios). */
@Serializable
data class Plan(val type: String = "free", val daysLeft: Int = 0) {
    val showsAds: Boolean get() = type == "free"
    val label: String
        get() = when (type) {
            "premium" -> "Premium"
            "trial" -> "Teste grátis: ${if (daysLeft == 1) "falta 1 dia" else "faltam $daysLeft dias"}"
            else -> "Plano grátis"
        }
}

/** Nível por pontos (Novato, Constante, Imparável, Lenda). `nextAt` é nulo no último nível. */
@Serializable
data class Level(val name: String = "Novato", val index: Int = 0, val nextAt: Int? = 150, val nextName: String? = "Constante")

/** Trilha em andamento: `progress` de `total` dias. */
@Serializable
data class TrailStatus(val id: String, val name: String, val emoji: String, val progress: Int, val total: Int)

/** Medalha de quem terminou uma trilha. `bonus` só vem na hora em que ganha. */
@Serializable
data class Medal(val id: String, val name: String, val emoji: String, val bonus: Int = 0)

@Serializable
data class Today(
    val activity: Activity,
    val done: Boolean,
    val swapsLeft: Int,
    val points: Int,
    val streak: Int,
    val plan: Plan = Plan(),
    val level: Level = Level(),
    val trail: TrailStatus? = null,
    val medal: Medal? = null,
    val challengeBonus: Int = 0,
    val canWatchAd: Boolean = false,
    /** Id da pessoa (o mesmo do Firebase), usado para ligar a compra ao servidor. */
    val uid: String = "",
)
