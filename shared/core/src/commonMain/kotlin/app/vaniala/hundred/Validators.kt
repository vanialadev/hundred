package app.vaniala.hundred

/** Cada função devolve a mensagem de erro, ou null quando está tudo certo. */
object Validators {
    private val emailRegex = Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")

    fun email(value: String): String? =
        if (emailRegex.matches(value.trim())) null else "Digite um e-mail válido."

    fun password(value: String): String? =
        if (value.length >= 8) null else "A senha precisa de pelo menos 8 caracteres."

    fun register(name: String, email: String, password: String, confirmation: String): String? = when {
        name.isBlank() -> "Digite seu nome."
        else -> email(email) ?: password(password)
            ?: if (password == confirmation) null else "As senhas não são iguais."
    }
}
