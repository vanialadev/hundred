import SwiftUI
import Shared

struct MainView: View {
    @EnvironmentObject var session: Session
    /// nil = carregando; false = primeira vez, precisa escolher.
    @State private var chosen: Bool?
    @State private var error: String?
    @State private var editing = false

    var body: some View {
        Group {
            if chosen == nil {
                NavigationStack {
                    Screen(title: "Hundred") {
                        if let error {
                            ErrorText(message: error)
                            MainButton(title: "Tentar de novo") { await load() }
                        } else {
                            ProgressView().frame(maxWidth: .infinity)
                        }
                    }
                }
            } else if chosen == false {
                NavigationStack { PreferencesView(first: true) { chosen = true } }
            } else {
                TabView {
                    NavigationStack { TodayView() }
                        .tabItem { Label("Hoje", systemImage: "checkmark.circle.fill") }
                    NavigationStack { MuralView() }
                        .tabItem { Label("Mural", systemImage: "star.fill") }
                    NavigationStack { CalendarView() }
                        .tabItem { Label("Calendário", systemImage: "calendar") }
                    NavigationStack { ProfileView() }
                        .tabItem { Label("Perfil", systemImage: "person.fill") }
                }
            }
        }
        .task { await load() }
    }

    @MainActor
    private func load() async {
        error = nil
        try? await session.auth.checkSession()
        guard let result = try? await session.today.preferences() else {
            error = "Algo deu errado. Tente de novo."
            return
        }
        error = result.error
        if let value = result.preferences { chosen = !value.contexts.isEmpty }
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
            Section {
                NavigationLink("Minhas preferências") { PreferencesView(first: false) {} }
                NavigationLink("Sugerir atividade") { SuggestView() }
            }
            ReminderSection()
            PushSection()
            PublicProfileSection()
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
