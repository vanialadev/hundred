package app.vaniala.hundred

import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.encodedPath
import io.ktor.http.headersOf
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlinx.coroutines.test.runTest

class SocialTest {
    private class MemoryStore : SessionStore {
        var value: String? = """{"name":"Ana","email":"a@b.com","idToken":"t","refreshToken":"r"}"""
        override fun read() = value
        override fun write(value: String?) { this.value = value }
    }

    private fun repository(status: HttpStatusCode, body: String, seen: MutableList<String> = mutableListOf()) =
        SocialRepository(Api("http://servidor", FirebaseConfig("k"), MemoryStore(), MockEngine { request ->
            seen += "${request.method.value} ${request.url.encodedPath}"
            respond(body, status, headersOf(HttpHeaders.ContentType, "application/json"))
        }))

    @Test
    fun usuarioInvalidoNemVaiAoServidor() = runTest {
        val seen = mutableListOf<String>()
        assertEquals("Use de 3 a 20 letras minúsculas, números ou _.", repository(HttpStatusCode.OK, "{}", seen).saveProfile("Ab", true).error)
        assertEquals(emptyList(), seen)
    }

    @Test
    fun salvaPerfilSemArroba() = runTest {
        val seen = mutableListOf<String>()
        val result = repository(HttpStatusCode.OK, """{"handle":"ana_1","public":true}""", seen).saveProfile("@Ana_1", true)
        assertEquals("ana_1", result.value?.handle)
        assertEquals(listOf("PUT /profile"), seen)
    }

    @Test
    fun leOMural() = runTest {
        val feed = repository(HttpStatusCode.OK, """[{"handle":"caio_2","name":"Caio","day":"2026-03-10","title":"Ande de bicicleta","reactions":{"fire":2},"mine":"fire"}]""").feed(false)
        assertEquals(2, feed.value?.single()?.reactions?.get("fire"))
    }

    @Test
    fun leOCalendarioERefaz() = runTest {
        val days = repository(HttpStatusCode.OK, """[{"day":"2026-01-05","title":"Leia","done":false,"replayed":false,"canReplay":true,"replayPoints":10}]""").calendar("2026-01")
        assertEquals(10, days.value?.single()?.replayPoints)
        val replay = repository(HttpStatusCode.OK, """{"gained":10,"points":10,"level":{"name":"Novato","index":0,"nextAt":150,"nextName":"Constante"}}""").replay("2026-01-05")
        assertEquals(10, replay.value?.gained)
    }

    @Test
    fun denunciaExigeMotivo() = runTest {
        assertEquals("Conte o motivo.", repository(HttpStatusCode.NoContent, "").report("caio_2", " "))
        assertNull(repository(HttpStatusCode.NoContent, "").report("caio_2", "Spam"))
    }

    @Test
    fun mostraErroDoServidor() = runTest {
        assertEquals("Pessoa não encontrada.", repository(HttpStatusCode.NotFound, """{"error":"Pessoa não encontrada."}""").person("zzz").error)
    }
}
