package app.vaniala.hundred

import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.request.HttpRequestData
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

class AuthTest {
    private class MemoryStore(var value: String? = null) : SessionStore {
        override fun read() = value
        override fun write(value: String?) { this.value = value }
    }

    private val saved = """{"name":"Ana","email":"ana@exemplo.com","idToken":"velho","refreshToken":"r"}"""
    private val account = """{"idToken":"novo","refreshToken":"r","displayName":"Ana"}"""

    private fun error(code: String) = HttpStatusCode.BadRequest to """{"error":{"message":"$code"}}"""

    private fun api(store: SessionStore, answer: (HttpRequestData) -> Pair<HttpStatusCode, String>) = Api(
        "http://servidor", FirebaseConfig("chave"), store,
        MockEngine { request ->
            val (status, body) = answer(request)
            respond(body, status, headersOf(HttpHeaders.ContentType, "application/json"))
        },
    )

    @Test
    fun loginGuardaASessao() = runTest {
        val store = MemoryStore()
        val auth = AuthRepository(api(store) { HttpStatusCode.OK to account })
        assertEquals("Ana", auth.login("ana@exemplo.com", "12345678").user?.name)
        assertTrue(store.value != null)
    }

    @Test
    fun traduzOErroDoFirebase() = runTest {
        val store = MemoryStore()
        val auth = AuthRepository(api(store) { error("INVALID_LOGIN_CREDENTIALS") })
        assertEquals("E-mail ou senha incorretos.", auth.login("ana@exemplo.com", "12345678").error)
        assertNull(store.value)
    }

    @Test
    fun recuperarSenhaNaoRevelaSeAContaExiste() = runTest {
        val auth = AuthRepository(api(MemoryStore()) { error("EMAIL_NOT_FOUND") })
        assertNull(auth.forgotPassword("ninguem@exemplo.com"))
    }

    @Test
    fun tokenVencidoERenovado() = runTest {
        val store = MemoryStore(saved)
        val auth = AuthRepository(api(store) { request ->
            when {
                request.url.toString().startsWith("https://securetoken.googleapis.com") ->
                    HttpStatusCode.OK to """{"id_token":"novo","refresh_token":"r2"}"""
                request.headers[HttpHeaders.Authorization] == "Bearer novo" ->
                    HttpStatusCode.OK to """{"name":"Ana","email":"ana@exemplo.com"}"""
                else -> HttpStatusCode.Unauthorized to """{"error":"Entre de novo."}"""
            }
        })
        auth.checkSession()
        assertTrue(store.value!!.contains("r2"))
    }

    @Test
    fun sessaoRecusadaSaiDaConta() = runTest {
        val store = MemoryStore(saved)
        val api = api(store) { request ->
            if (request.url.host == "servidor") HttpStatusCode.Unauthorized to "{}" else error("TOKEN_EXPIRED")
        }
        var expired = false
        api.onSessionExpired = { expired = true }
        AuthRepository(api).checkSession()
        assertTrue(expired)
        assertNull(store.value)
    }
}
