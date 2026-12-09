package app.vaniala.hundred

import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpMethod
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

class TodayTest {
    private class MemoryStore(var value: String? = """{"name":"Ana","email":"a@b.com","idToken":"t","refreshToken":"r"}""") : SessionStore {
        override fun read() = value
        override fun write(value: String?) { this.value = value }
    }

    private val today = """{"activity":{"id":3,"title":"Ligue para sua mãe","minutes":10,"points":10,"theme":"geral"},"done":false,"swapsLeft":1,"points":40,"streak":2}"""

    private fun repository(status: HttpStatusCode = HttpStatusCode.OK, body: String = today, seen: MutableList<String> = mutableListOf()) =
        TodayRepository(Api("http://servidor", FirebaseConfig("k"), MemoryStore(), MockEngine { request ->
            seen += "${request.method.value} ${request.url.encodedPath} ${request.body.contentType ?: ""}"
            respond(body, status, headersOf(HttpHeaders.ContentType, "application/json"))
        }))

    @Test
    fun lerAAtividadeDoDia() = runTest {
        val result = repository().today()
        assertEquals("Ligue para sua mãe", result.today?.activity?.title)
        assertEquals(2, result.today?.streak)
    }

    @Test
    fun salvarPreferenciasEnviaOsIdsDoServidor() = runTest {
        val seen = mutableListOf<String>()
        val repo = repository(body = """{"contexts":["alone","mother"],"themes":["livros"]}""", seen = seen)
        val result = repo.savePreferences(setOf(Context.MOTHER, Context.ALONE), setOf(Theme.BOOKS))
        assertEquals(listOf(Context.ALONE, Context.MOTHER), result.preferences?.contexts)
        assertEquals(listOf(Theme.BOOKS), result.preferences?.themes)
        assertTrue(seen.single().startsWith("PUT /prefs"))
    }

    @Test
    fun precisaDeAoMenosUmContexto() = runTest {
        assertEquals("Escolha pelo menos uma opção de com quem você faz.", repository().savePreferences(emptySet(), emptySet()).error)
    }

    @Test
    fun mostraOErroDoServidor() = runTest {
        val result = repository(HttpStatusCode.PaymentRequired, """{"error":"As trocas de hoje acabaram."}""").swap()
        assertEquals("As trocas de hoje acabaram.", result.error)
    }
}
