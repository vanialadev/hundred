package app.vaniala.hundred.android

import androidx.activity.compose.BackHandler
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.input.KeyboardType

private enum class AuthPage { LOGIN, REGISTER, FORGOT }

@Composable
fun AuthFlow(session: Session) {
    var page by rememberSaveable { mutableStateOf(AuthPage.LOGIN) }
    val back = { page = AuthPage.LOGIN }
    BackHandler(page != AuthPage.LOGIN, back)
    when (page) {
        AuthPage.LOGIN -> LoginScreen(session, onForgot = { page = AuthPage.FORGOT }, onRegister = { page = AuthPage.REGISTER })
        AuthPage.REGISTER -> RegisterScreen(session, back)
        AuthPage.FORGOT -> ForgotScreen(session, back)
    }
}

@Composable
private fun LoginScreen(session: Session, onForgot: () -> Unit, onRegister: () -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    val action = rememberAction()
    Screen("Entrar") {
        Field("E-mail", email, { email = it }, keyboard = KeyboardType.Email)
        Field("Senha", password, { password = it }, password = true)
        ErrorText(action.error)
        MainButton("Entrar", enabled = !action.busy) {
            action.run {
                val result = session.auth.login(email, password)
                session.user = result.user
                result.error
            }
        }
        Link("Esqueci a senha", onForgot)
        Link("Criar conta", onRegister)
    }
}

@Composable
private fun RegisterScreen(session: Session, onLogin: () -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var confirmation by rememberSaveable { mutableStateOf("") }
    val action = rememberAction()
    Screen("Criar conta", onLogin) {
        Field("Nome", name, { name = it })
        Field("E-mail", email, { email = it }, keyboard = KeyboardType.Email)
        Field("Senha", password, { password = it }, password = true)
        Field("Confirmar senha", confirmation, { confirmation = it }, password = true)
        ErrorText(action.error)
        MainButton("Criar conta", enabled = !action.busy) {
            action.run {
                val result = session.auth.register(name, email, password, confirmation)
                session.user = result.user
                result.error
            }
        }
        Link("Já tem conta? Entrar", onLogin)
    }
}

@Composable
private fun ForgotScreen(session: Session, onBack: () -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    var sent by rememberSaveable { mutableStateOf(false) }
    val action = rememberAction()
    Screen("Recuperar senha", onBack) {
        Text("Te mandamos um link por e-mail.")
        Field("E-mail", email, { email = it; sent = false }, keyboard = KeyboardType.Email)
        ErrorText(action.error)
        MainButton("Enviar link", enabled = !action.busy) {
            action.run(onSuccess = { sent = true }) { session.auth.forgotPassword(email) }
        }
        if (sent) Text("Se existir uma conta com esse e-mail, o link chega em instantes. Olhe também o spam.")
    }
}
