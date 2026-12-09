import SwiftUI
import Shared

struct MainView: View {
    @EnvironmentObject var session: Session

    var body: some View {
        TabView {
            NavigationStack { TodayView() }
                .tabItem { Label("Hoje", systemImage: "checkmark.circle.fill") }
            NavigationStack { ProfileView() }
                .tabItem { Label("Perfil", systemImage: "person.fill") }
        }
        .task { try? await session.auth.checkSession() }
    }
}

struct TodayView: View {
    @EnvironmentObject var session: Session

    var body: some View {
        Screen(title: "Hoje") {
            Section("Olá, \(session.user?.name ?? "")!") {
                Text("Sua atividade do dia").font(.headline)
                Text("Em breve: uma coisa nova para fazer todo dia, com pontos e sequência.")
            }
        }
    }
}

struct ProfileView: View {
    @EnvironmentObject var session: Session
    @State private var confirming = false
    @State private var password = ""
    @State private var error: String?

    var body: some View {
        Screen(title: "Perfil") {
            Section {
                Text(session.user?.name ?? "").font(.headline)
                Text(session.user?.email ?? "").foregroundStyle(.secondary)
            }
            Section("Tema") {
                Picker("Tema", selection: $session.appearance) {
                    ForEach(Appearance.allCases, id: \.self) { Text($0.title) }
                }
                .pickerStyle(.segmented)
            }
            Section {
                ErrorText(message: error)
                Button("Sair da conta") { session.logout() }
                Button("Excluir conta", role: .destructive) { confirming = true }
            }
        }
        .alert("Excluir conta?", isPresented: $confirming) {
            SecureField("Senha", text: $password)
            Button("Excluir", role: .destructive) {
                let typed = password
                password = ""
                Task { @MainActor in
                    do {
                        error = try await session.auth.deleteAccount(password: typed)
                        if error == nil { session.user = nil }
                    } catch {
                        self.error = "Algo deu errado. Tente de novo."
                    }
                }
            }
            Button("Cancelar", role: .cancel) { password = "" }
        } message: {
            Text("Apaga seus dados. Não dá para desfazer. Digite sua senha para confirmar.")
        }
    }
}
