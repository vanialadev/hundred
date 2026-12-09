package app.vaniala.hundred

data class Loaded<T>(val value: T? = null, val error: String? = null)

/** Perfil público, seguir, mural, bloquear e denunciar. Cada função devolve o resultado ou a mensagem de erro. */
class SocialRepository(private val api: Api) {
    suspend fun profile(): Loaded<PublicProfile> = load { api.publicProfile() }

    suspend fun saveProfile(handle: String, visible: Boolean): Loaded<PublicProfile> {
        val clean = handle.trim().lowercase().removePrefix("@")
        if (!Regex("^[a-z0-9_]{3,20}$").matches(clean)) return Loaded(error = "Use de 3 a 20 letras minúsculas, números ou _.")
        return load { api.savePublicProfile(PublicProfile(clean, visible)) }
    }

    suspend fun person(handle: String): Loaded<Person> =
        if (handle.isBlank()) Loaded(error = "Digite o nome de usuário.") else load { api.person(handle) }

    suspend fun feed(everyone: Boolean): Loaded<List<FeedItem>> = load { api.feed(everyone) }
    suspend fun follow(handle: String): String? = errorOf { api.follow(handle) }
    suspend fun unfollow(handle: String): String? = errorOf { api.unfollow(handle) }
    suspend fun react(handle: String, day: String, reaction: Reaction?): String? = errorOf { api.react(handle, day, reaction) }
    suspend fun block(handle: String): String? = errorOf { api.block(handle) }
    suspend fun report(handle: String, reason: String): String? =
        if (reason.isBlank()) "Conte o motivo." else errorOf { api.report(handle, reason.trim()) }

    suspend fun calendar(month: String): Loaded<List<CalendarDay>> = load { api.calendar(month) }
    suspend fun replay(day: String): Loaded<ReplayResult> = load { api.replay(day) }

    suspend fun suggest(title: String, theme: Theme?, contexts: Set<Context>, minutes: Int): String? = when {
        title.trim().length < 5 -> "Descreva a atividade em pelo menos 5 letras."
        contexts.isEmpty() -> "Escolha com quem dá para fazer."
        else -> errorOf { api.suggest(SuggestionBody(title.trim(), theme?.id ?: "geral", contexts.map { it.id }, minutes)) }
    }

    suspend fun mySuggestions(): Loaded<List<MySuggestion>> = load { api.mySuggestions() }

    suspend fun trails(): Loaded<List<TrailInfo>> = load { api.trails() }
    suspend fun startTrail(id: String): String? = errorOf { api.startTrail(id) }
    suspend fun leaveTrail(): String? = errorOf { api.leaveTrail() }

    suspend fun challenges(): Loaded<List<ChallengeItem>> = load { api.challenges() }
    suspend fun challenge(handle: String): String? = errorOf { api.challenge(handle) }
    suspend fun answerChallenge(id: Int, accept: Boolean): String? = errorOf { api.answerChallenge(id, accept) }
    suspend fun following(): Loaded<List<Followed>> = load { api.following() }

    suspend fun registerDevice(token: String, platform: String, sandbox: Boolean = false): String? = errorOf { api.registerDevice(token, platform, sandbox) }
    suspend fun unregisterDevice(token: String): String? = errorOf { api.unregisterDevice(token) }

    private suspend fun <T> load(block: suspend () -> T): Loaded<T> {
        var value: T? = null
        val error = errorOf { value = block() }
        return Loaded(value, error)
    }
}
