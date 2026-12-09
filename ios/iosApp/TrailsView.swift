import SwiftUI
import Shared

struct TrailsView: View {
    @EnvironmentObject var session: Session
    @State private var trails: [TrailInfo]?
    @State private var error: String?

    var body: some View {
        Screen(title: "Trilhas") {
            Text("Pacotes de 7 dias com um tema. Durante a trilha, as atividades do dia vêm dela. Ao terminar você ganha uma medalha e pontos extras.").foregroundStyle(.secondary)
            ErrorText(message: error)
            if let trails {
                let busy = trails.contains { $0.active }
                ForEach(trails, id: \.id) { trail in
                    Section {
                        Text("\(trail.emoji) \(trail.name)\(trail.completed ? " 🏅" : "")").font(.headline)
                        Text(trail.about).foregroundStyle(.secondary)
                        if trail.active {
                            ProgressView(value: Double(trail.progress) / Double(trail.days))
                            Text("Dia \(trail.progress) de \(trail.days) feitos")
                            MainButton(title: "Sair da trilha") { await change { try await session.social.leaveTrail() } }
                        } else if !busy {
                            MainButton(title: trail.completed ? "Fazer de novo" : "Começar (+\(trail.bonus) pontos no fim)") {
                                await change { try await session.social.startTrail(id: trail.id) }
                            }
                        }
                    }
                }
                if busy { Text("Você só pode fazer uma trilha por vez.").font(.caption) }
            } else if error == nil {
                ProgressView().frame(maxWidth: .infinity)
            }
        }
        .task { await load() }
    }

    @MainActor
    private func change(_ call: () async throws -> String?) async {
        let failure = (try? await call()) ?? "Algo deu errado. Tente de novo."
        error = failure
        if failure == nil { await load() }
    }

    @MainActor
    private func load() async {
        guard let result = try? await session.social.trails() else {
            error = "Algo deu errado. Tente de novo."
            return
        }
        error = result.error
        trails = (result.value as? [TrailInfo]) ?? trails
    }
}
