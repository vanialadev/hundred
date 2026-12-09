package app.vaniala.hundred

import io.ktor.client.statement.HttpResponse
import kotlin.coroutines.cancellation.CancellationException

/** Erro com mensagem pronta para mostrar na tela. */
class ApiException(message: String) : Exception(message)

/** Roda a chamada e devolve a mensagem de erro, ou null se deu certo. */
suspend fun errorOf(block: suspend () -> Unit): String? = try {
    block()
    null
} catch (e: CancellationException) {
    throw e
} catch (e: ApiException) {
    e.message
} catch (e: Exception) {
    "Algo deu errado. Tente de novo."
}

/** Troca falha de rede por uma mensagem que dá para entender. */
internal suspend fun connected(request: suspend () -> HttpResponse): HttpResponse = try {
    request()
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    throw ApiException("Sem conexão com o servidor. Confira a internet e tente de novo.")
}
