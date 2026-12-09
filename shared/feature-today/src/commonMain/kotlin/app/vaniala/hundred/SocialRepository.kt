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

    private suspend fun <T> load(block: suspend () -> T): Loaded<T> {
        var value: T? = null
        val error = errorOf { value = block() }
        return Loaded(value, error)
    }
}
