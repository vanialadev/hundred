package app.vaniala.hundred

data class PreferencesResult(val preferences: Preferences? = null, val error: String? = null)
data class TodayResult(val today: Today? = null, val error: String? = null)

/** As funções devolvem o resultado ou a mensagem de erro pronta para a tela. */
class TodayRepository(private val api: Api) {
    /** Sem contexts escolhidos, a pessoa ainda não fez a escolha inicial. */
    suspend fun preferences(): PreferencesResult {
        var value: Preferences? = null
        val error = errorOf { value = api.preferences() }
        return PreferencesResult(value, error)
    }

    suspend fun savePreferences(contexts: Set<Context>, themes: Set<Theme>): PreferencesResult {
        if (contexts.isEmpty()) return PreferencesResult(error = "Escolha pelo menos uma opção de com quem você faz.")
        var value: Preferences? = null
        val error = errorOf {
            value = api.savePreferences(Preferences(Context.entries.filter { it in contexts }, Theme.entries.filter { it in themes }))
        }
        return PreferencesResult(value, error)
    }

    suspend fun today(): TodayResult = fetch { api.today() }
    suspend fun markDone(): TodayResult = fetch { api.markDone() }
    suspend fun swap(): TodayResult = fetch { api.swapToday() }

    /** Chamar depois de a pessoa assistir a um anúncio recompensado: dá +1 troca hoje. */
    suspend fun swapBonus(): TodayResult = fetch { api.swapBonus() }

    private suspend fun fetch(block: suspend () -> Today): TodayResult {
        var value: Today? = null
        val error = errorOf { value = block() }
        return TodayResult(value, error)
    }
}
