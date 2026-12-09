import SwiftUI
import Shared

private let offline = "Algo deu errado. Tente de novo."

struct LoginView: View {
    @EnvironmentObject var session: Session
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?

    var body: some View {
        Screen(title: "Entrar") {
            Section {
                Field(label: "E-mail", text: $email, keyboard: .emailAddress)
                    .textContentType(.username)
                Field(label: "Senha", text: $password, secure: true)
                    .textContentType(.password)
                ErrorText(message: error)
            }
            MainButton(title: "Entrar") {
                let result = try? await session.auth.login(email: email, password: password)
                error = result == nil ? offline : result?.error
                session.user = result?.user
            }
            Section {
                NavigationLink("Esqueci a senha") { ForgotView() }
                NavigationLink("Criar conta") { RegisterView() }
            }
        }
    }
}

struct RegisterView: View {
    @EnvironmentObject var session: Session
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var confirmation = ""
    @State private var error: String?

    var body: some View {
        Screen(title: "Criar conta") {
            Section {
                Field(label: "Nome", text: $name)
                Field(label: "E-mail", text: $email, keyboard: .emailAddress)
                    .textContentType(.username)
                Field(label: "Senha (8 ou mais)", text: $password, secure: true)
                    .textContentType(.newPassword)
                Field(label: "Confirmar senha", text: $confirmation, secure: true)
                    .textContentType(.newPassword)
                ErrorText(message: error)
            }
            MainButton(title: "Criar conta") {
                let result = try? await session.auth.register(name: name, email: email, password: password, confirmation: confirmation)
                error = result == nil ? offline : result?.error
                session.user = result?.user
            }
        }
    }
}

struct ForgotView: View {
    @EnvironmentObject var session: Session
    @State private var email = ""
    @State private var error: String?
    @State private var sent = false

    var body: some View {
        Screen(title: "Recuperar senha") {
            Section {
                Field(label: "E-mail", text: $email, keyboard: .emailAddress)
                    .textContentType(.username)
                ErrorText(message: error)
            } footer: {
                Text(sent
                    ? "Se existir uma conta com esse e-mail, o link chega em instantes. Olhe também o spam."
                    : "Te mandamos um link por e-mail.")
            }
            MainButton(title: "Enviar link") {
                do {
                    error = try await session.auth.forgotPassword(email: email)
                    sent = error == nil
                } catch {
                    self.error = offline
                }
            }
        }
        .onChange(of: email) { sent = false }
    }
}
