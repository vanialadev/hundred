package app.vaniala.hundred

import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.call.body
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.HttpRequestBuilder
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Cada plataforma guarda este texto num lugar protegido (Keystore no Android, Keychain no iOS). */
interface SessionStore {
    fun read(): String?
    fun write(value: String?)
}

@Serializable
internal data class Session(val name: String, val email: String, val idToken: String, val refreshToken: String)

@Serializable
private data class ErrorBody(val error: String)

@Serializable
private data class DeviceBody(val token: String, val platform: String = "", val sandbox: Boolean = false)

@Serializable
private data class HandleBody(val handle: String)

@Serializable
private data class DayBody(val day: String)

@Serializable
private data class ReactionBody(val handle: String, val day: String, val kind: String)

@Serializable
private data class ReportBody(val handle: String, val reason: String)

/** Login no Firebase; dados do app no nosso servidor, que recebe o token do Firebase. */
class Api(
    private val baseUrl: String,
    firebase: FirebaseConfig,
    private val store: SessionStore,
    engine: HttpClientEngine?,
) {
    constructor(baseUrl: String, firebase: FirebaseConfig, store: SessionStore) : this(baseUrl, firebase, store, null)

    private val json = Json { ignoreUnknownKeys = true }
    private val configure: HttpClientConfig<*>.() -> Unit = {
        install(ContentNegotiation) { json(this@Api.json) }
        // O servidor grátis dorme e pode levar cerca de um minuto para acordar.
        install(HttpTimeout) { requestTimeoutMillis = 90_000; socketTimeoutMillis = 90_000 }
    }
    private val client = if (engine == null) HttpClient(configure) else HttpClient(engine, configure)
    private val auth = FirebaseAuth(client, firebase)

    private var session: Session? =
        store.read()?.let { runCatching { json.decodeFromString<Session>(it) }.getOrNull() }

    val user: User? get() = session?.let { User(it.name, it.email) }

    /** Chamado quando o login salvo não vale mais. */
    var onSessionExpired: (() -> Unit)? = null

    fun logout() {
        session = null
        store.write(null)
    }

    suspend fun register(name: String, email: String, password: String): User = firebase {
        val created = auth.signUp(email, password)
        // A conta já existe aqui. Se só o nome falhar, não prende a pessoa na tela de cadastro.
        val named = runCatching { auth.setName(created.idToken, name) }.getOrNull()
        save(Session(name, email, named?.idToken ?: created.idToken, named?.refreshToken ?: created.refreshToken))
    }

    suspend fun login(email: String, password: String): User = firebase {
        val account = auth.signIn(email, password)
        save(Session(account.displayName.ifBlank { email.substringBefore('@') }, email, account.idToken, account.refreshToken))
    }

    suspend fun forgotPassword(email: String) {
        try {
            auth.sendPasswordReset(email)
        } catch (e: FirebaseFailure) {
            // Responde igual exista ou não a conta, para não revelar quem está cadastrado.
            if (e.code != "EMAIL_NOT_FOUND") throw ApiException(firebaseMessage(e.code))
        }
    }

    /** Pede a senha: o Firebase só apaga a conta de quem acabou de entrar. */
    suspend fun deleteAccount(password: String) {
        val email = session?.email ?: return
        login(email, password)
        send(HttpMethod.Delete, "/me")
        firebase { auth.delete(session!!.idToken) }
        logout()
    }

    /** Cria o perfil no servidor no primeiro acesso e confere se o login salvo ainda vale. */
    suspend fun me(): User = send(HttpMethod.Get, "/me").body()

    suspend fun preferences(): Preferences = send(HttpMethod.Get, "/prefs").body()
    suspend fun savePreferences(value: Preferences): Preferences = send(HttpMethod.Put, "/prefs", value).body()
    suspend fun today(): Today = send(HttpMethod.Get, "/today").body()
    suspend fun markDone(): Today = send(HttpMethod.Post, "/today/done").body()
    suspend fun swapToday(): Today = send(HttpMethod.Post, "/today/swap").body()
    suspend fun swapBonus(): Today = send(HttpMethod.Post, "/today/swap-bonus").body()

    suspend fun publicProfile(): PublicProfile = send(HttpMethod.Get, "/profile").body()
    suspend fun savePublicProfile(value: PublicProfile): PublicProfile = send(HttpMethod.Put, "/profile", value).body()
    suspend fun person(handle: String): Person = send(HttpMethod.Get, "/people/${handle.lowercase().removePrefix("@")}").body()
    suspend fun follow(handle: String) { send(HttpMethod.Post, "/follow/$handle") }
    suspend fun unfollow(handle: String) { send(HttpMethod.Delete, "/follow/$handle") }
    suspend fun following(): List<Followed> = send(HttpMethod.Get, "/following").body()
    suspend fun feed(everyone: Boolean): List<FeedItem> = send(HttpMethod.Get, "/feed?scope=${if (everyone) "everyone" else "following"}").body()
    suspend fun react(handle: String, day: String, reaction: Reaction?) { send(HttpMethod.Put, "/reactions", ReactionBody(handle, day, reaction?.id.orEmpty())) }
    suspend fun block(handle: String) { send(HttpMethod.Post, "/block/$handle") }
    suspend fun unblock(handle: String) { send(HttpMethod.Delete, "/block/$handle") }
    suspend fun report(handle: String, reason: String) { send(HttpMethod.Post, "/report", ReportBody(handle, reason)) }

    suspend fun calendar(month: String): List<CalendarDay> = send(HttpMethod.Get, "/calendar?month=$month").body()
    suspend fun replay(day: String): ReplayResult = send(HttpMethod.Post, "/replay", DayBody(day)).body()

    suspend fun suggest(body: SuggestionBody) { send(HttpMethod.Post, "/suggestions", body) }
    suspend fun mySuggestions(): List<MySuggestion> = send(HttpMethod.Get, "/suggestions").body()

    suspend fun trails(): List<TrailInfo> = send(HttpMethod.Get, "/trails").body()
    suspend fun startTrail(id: String) { send(HttpMethod.Post, "/trails/$id/start") }
    suspend fun leaveTrail() { send(HttpMethod.Delete, "/trails/active") }

    suspend fun challenges(): List<ChallengeItem> = send(HttpMethod.Get, "/challenges").body()
    suspend fun challenge(handle: String) { send(HttpMethod.Post, "/challenges", HandleBody(handle)) }
    suspend fun answerChallenge(id: Int, accept: Boolean) { send(HttpMethod.Post, "/challenges/$id/${if (accept) "accept" else "decline"}") }

    suspend fun registerDevice(token: String, platform: String, sandbox: Boolean = false) { send(HttpMethod.Put, "/devices", DeviceBody(token, platform, sandbox)) }
    suspend fun unregisterDevice(token: String) { send(HttpMethod.Delete, "/devices", DeviceBody(token, "")) }

    private suspend fun <T> firebase(block: suspend () -> T): T = try {
        block()
    } catch (e: FirebaseFailure) {
        throw ApiException(firebaseMessage(e.code))
    }

    private fun save(new: Session): User {
        session = new
        store.write(json.encodeToString(new))
        return User(new.name, new.email)
    }

    private fun expire() {
        logout()
        onSessionExpired?.invoke()
    }

    /** O token do Firebase dura 1 hora. Troca por um novo, ou sai da conta se não der mais. */
    private suspend fun renew() {
        val current = session ?: return
        try {
            val tokens = auth.refresh(current.refreshToken)
            save(current.copy(idToken = tokens.id_token, refreshToken = tokens.refresh_token))
        } catch (e: FirebaseFailure) {
            if (e.code in DEAD_SESSION) expire()
            throw ApiException("Entre de novo.")
        }
    }

    private suspend inline fun <reified T> send(method: HttpMethod, path: String, payload: T): HttpResponse =
        send(method, path) { contentType(ContentType.Application.Json); setBody(payload) }

    private suspend fun send(method: HttpMethod, path: String, body: HttpRequestBuilder.() -> Unit = {}): HttpResponse {
        var response = call(method, path, body)
        if (response.status.value == 401 && session != null) {
            renew()
            response = call(method, path, body)
        }
        if (response.status.isSuccess()) return response
        // Um 401 com o token recém-renovado é problema do servidor: não derruba a sessão.
        val message = runCatching { response.body<ErrorBody>().error }.getOrNull()
        throw ApiException(message ?: "O servidor respondeu com erro (${response.status.value}).")
    }

    private suspend fun call(method: HttpMethod, path: String, body: HttpRequestBuilder.() -> Unit): HttpResponse = connected {
        client.request(baseUrl.trimEnd('/') + path) {
            this.method = method
            session?.let { bearerAuth(it.idToken) }
            body()
        }
    }

    private companion object {
        val DEAD_SESSION = setOf("TOKEN_EXPIRED", "USER_DISABLED", "USER_NOT_FOUND", "INVALID_REFRESH_TOKEN")
    }
}
