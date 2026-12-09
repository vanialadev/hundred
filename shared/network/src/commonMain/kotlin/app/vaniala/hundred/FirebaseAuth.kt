package app.vaniala.hundred

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.forms.submitForm
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.http.parameters
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Dados do projeto no Firebase. A chave da API web não é segredo.
 * emulatorUrl preenchido manda tudo para o emulador local em vez do Google.
 */
data class FirebaseConfig(val apiKey: String, val emulatorUrl: String = "")

@Serializable
internal data class FirebaseAccount(
    val idToken: String,
    val refreshToken: String,
    val email: String = "",
    val displayName: String = "",
)

@Serializable
internal data class Tokens(val id_token: String, val refresh_token: String)

@Serializable
private data class FirebaseError(val error: Detail) {
    @Serializable
    data class Detail(val message: String)
}

internal class FirebaseFailure(val code: String) : Exception(code)

/** Login pela API REST do Firebase Auth: o mesmo código no Android e no iOS, sem SDK nativo. */
internal class FirebaseAuth(private val client: HttpClient, private val config: FirebaseConfig) {
    private fun url(host: String, path: String): String {
        val base = config.emulatorUrl.trimEnd('/').let { if (it.isEmpty()) "https://$host" else "$it/$host" }
        return "$base/$path?key=${config.apiKey}"
    }

    suspend fun signUp(email: String, password: String): FirebaseAccount = account("signUp", credentials(email, password)).body()

    suspend fun signIn(email: String, password: String): FirebaseAccount =
        account("signInWithPassword", credentials(email, password)).body()

    suspend fun setName(idToken: String, name: String): FirebaseAccount = account("update", buildJsonObject {
        put("idToken", idToken)
        put("displayName", name)
        put("returnSecureToken", true)
    }).body()

    suspend fun sendPasswordReset(email: String) {
        account("sendOobCode", buildJsonObject {
            put("requestType", "PASSWORD_RESET")
            put("email", email)
        })
    }

    suspend fun delete(idToken: String) {
        account("delete", buildJsonObject { put("idToken", idToken) })
    }

    suspend fun refresh(refreshToken: String): Tokens = check(connected {
        client.submitForm(
            url("securetoken.googleapis.com", "v1/token"),
            parameters {
                append("grant_type", "refresh_token")
                append("refresh_token", refreshToken)
            },
        )
    }).body()

    private fun credentials(email: String, password: String) = buildJsonObject {
        put("email", email)
        put("password", password)
        put("returnSecureToken", true)
    }

    private suspend fun account(action: String, payload: JsonObject): HttpResponse = check(connected {
        client.post(url("identitytoolkit.googleapis.com", "v1/accounts:$action")) {
            contentType(ContentType.Application.Json)
            // Idioma do e-mail de recuperar senha.
            header("X-Firebase-Locale", "pt-BR")
            setBody(payload)
        }
    })

    private suspend fun check(response: HttpResponse): HttpResponse {
        if (response.status.isSuccess()) return response
        // Vem como "CODIGO" ou "CODIGO : explicação".
        val message = runCatching { response.body<FirebaseError>().error.message }.getOrNull()
        throw FirebaseFailure(message?.substringBefore(' ') ?: "HTTP_${response.status.value}")
    }
}

internal fun firebaseMessage(code: String): String = when (code) {
    "EMAIL_EXISTS" -> "Já existe uma conta com esse e-mail."
    "INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND" -> "E-mail ou senha incorretos."
    "INVALID_EMAIL" -> "Digite um e-mail válido."
    "WEAK_PASSWORD" -> "Escolha uma senha mais forte."
    "USER_DISABLED" -> "Essa conta foi desativada."
    "TOO_MANY_ATTEMPTS_TRY_LATER" -> "Muitas tentativas. Espere um pouco."
    else -> "Não deu para falar com o login. Tente de novo."
}
