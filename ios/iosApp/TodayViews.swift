import SwiftUI
import Shared

struct TodayView: View {
    @EnvironmentObject var session: Session
    @State private var today: Today?
    @State private var error: String?
    @State private var leveledUp: String?

    var body: some View {
        Screen(title: "Hoje") {
            if let today {
                Section {
                    Text(today.plan.label).font(.subheadline.bold()).foregroundStyle(Color.accentColor)
                    HStack(spacing: 24) {
                        Text("🔥 \(today.streak) \(today.streak == 1 ? "dia" : "dias")")
                        Text("⭐ \(today.points) pontos")
                    }
                    LevelBar(level: today.level, points: Int(today.points))
                }
                Section(today.done ? "Feito hoje ✓" : "Sua atividade do dia") {
                    Text(today.activity.title).font(.title3.bold())
                    Text("Cerca de \(today.activity.minutes) min · +\(today.activity.points) pontos")
                        .foregroundStyle(.secondary)
                }
                ErrorText(message: error)
                if today.done {
                    Text("Muito bem! Amanhã tem outra.")
                    ShareLink(item: "Fiz hoje: \(today.activity.title) 🔥 \(today.streak) dias seguidos no Hundred! https://vanialadev.github.io/hundred/") {
                        Text("Compartilhar").frame(maxWidth: .infinity)
                    }
                } else {
                    MainButton(title: "Fiz!") {
                        let before = today.level.index
                        await run { try await session.today.markDone() }
                        if let new = self.today, new.level.index > before { leveledUp = new.level.name }
                    }
                    if today.swapsLeft > 0 {
                        MainButton(title: today.plan.showsAds ? "Trocar atividade (\(today.swapsLeft))" : "Trocar atividade") { await run { try await session.today.swap() } }
                    }
                }
            } else if let error {
                ErrorText(message: error)
                MainButton(title: "Tentar de novo") { await run { try await session.today.today() } }
            } else {
                ProgressView().frame(maxWidth: .infinity)
            }
        }
        .task { await run { try await session.today.today() } }
        .alert("🎉 Novo nível!", isPresented: Binding(get: { leveledUp != nil }, set: { if !$0 { leveledUp = nil } })) {
            Button("Oba!") { leveledUp = nil }
        } message: { Text("Você agora é \(leveledUp ?? ""). Continue assim!") }
    }

    @MainActor
    private func run(_ call: () async throws -> TodayResult) async {
        guard let result = try? await call() else {
            error = "Algo deu errado. Tente de novo."
            return
        }
        error = result.error
        if let value = result.today { today = value }
    }
}

struct PreferencesView: View {
    @EnvironmentObject var session: Session
    let first: Bool
    let onDone: () -> Void
    @State private var contexts = Set<Shared.Context>()
    @State private var themes = Set<Theme>()
    @State private var error: String?
    @State private var loaded = false

    var body: some View {
        Screen(title: first ? "Vamos começar" : "Preferências") {
            Section("Com quem você costuma fazer as atividades?") {
                ForEach(Shared.Context.entries, id: \.self) { item in
                    Toggle(item.title, isOn: binding(item, in: $contexts))
                }
            }
            Section("Do que você gosta? (opcional)") {
                ForEach(Theme.entries, id: \.self) { item in
                    Toggle(item.title, isOn: binding(item, in: $themes))
                }
            }
            ErrorText(message: error)
            MainButton(title: "Salvar") {
                guard let result = try? await session.today.savePreferences(contexts: contexts, themes: themes) else {
                    error = "Algo deu errado. Tente de novo."
                    return
                }
                error = result.error
                if result.error == nil { onDone() }
            }
        }
        .task {
            // Quem já escolheu vê as próprias escolhas.
            guard !loaded, let saved = try? await session.today.preferences().preferences else { return }
            loaded = true
            contexts = Set(saved.contexts)
            themes = Set(saved.themes)
        }
    }

    private func binding<T: Hashable>(_ item: T, in set: Binding<Set<T>>) -> Binding<Bool> {
        Binding(
            get: { set.wrappedValue.contains(item) },
            set: { on in
                if on { set.wrappedValue.insert(item) } else { set.wrappedValue.remove(item) }
            }
        )
    }
}

/// Nível atual e quanto falta para o próximo.
struct LevelBar: View {
    let level: Level
    let points: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("🏅 \(level.name)").font(.headline)
            if let next = level.nextAt?.intValue {
                ProgressView(value: min(1, Double(points) / Double(next)))
                Text("Faltam \(next - points) pontos para \(level.nextName ?? "")")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
    }
}
