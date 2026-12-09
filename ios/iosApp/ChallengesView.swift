import SwiftUI
import Shared

/// Desafios de hoje com amigos e o botão de desafiar alguém que você segue.
struct ChallengesSection: View {
    @EnvironmentObject var session: Session
    let canInvite: Bool
    let onTodayChanged: () async -> Void
    @State private var items: [ChallengeItem] = []
    @State private var friends: [Followed]?
    @State private var picking = false
    @State private var notice: String?
    @State private var error: String?

    var body: some View {
        Group {
            ForEach(items, id: \.id) { c in
                Section {
                    if c.incoming && c.status == "pending" {
                        Text("🤝 @\(c.handle) te desafiou").font(.headline)
                        Text(c.title)
                        Text("Se os dois fizerem hoje, cada um ganha +\(c.bonus) pontos.").font(.caption).foregroundStyle(.secondary)
                        MainButton(title: "Aceitar") {
                            await answer(c, accept: true)
                            await onTodayChanged()
                        }
                        Button("Recusar") { Task { await answer(c, accept: false) } }
                    } else if c.status == "pending" {
                        Text("🤝 Esperando @\(c.handle) aceitar o desafio")
                    } else {
                        Text("🤝 Desafio com @\(c.handle)").font(.headline)
                        Text("Você: \(c.myDone ? "fez ✓" : "falta fazer") · @\(c.handle): \(c.theirDone ? "fez ✓" : "ainda não fez")")
                        Text(c.rewarded ? "Bônus de +\(c.bonus) pontos recebido! 🎉" : "Quando os dois fizerem: +\(c.bonus) pontos para cada.").font(.caption)
                    }
                }
            }
            ErrorText(message: error)
            if let notice { Text(notice).foregroundStyle(Color.accentColor) }
            if canInvite {
                Button("Desafiar um amigo") {
                    picking = true
                    Task { friends = (try? await session.social.following())?.value as? [Followed] ?? [] }
                }
            }
        }
        .task { await load() }
        .confirmationDialog("Quem você quer desafiar?", isPresented: $picking, titleVisibility: .visible) {
            ForEach(friends ?? [], id: \.handle) { f in
                Button("@\(f.handle)") {
                    Task {
                        let failure = (try? await session.social.challenge(handle: f.handle)) ?? "Algo deu errado. Tente de novo."
                        error = failure
                        if failure == nil { notice = "Desafio enviado para @\(f.handle)!"; await load() }
                    }
                }
            }
        } message: {
            if (friends ?? []).isEmpty { Text("Você ainda não segue ninguém com perfil público. Busque um @usuário no Mural e siga.") }
        }
    }

    @MainActor
    private func answer(_ c: ChallengeItem, accept: Bool) async {
        error = (try? await session.social.answerChallenge(id: c.id, accept: accept)) ?? "Algo deu errado. Tente de novo."
        if error == nil { await load() }
    }

    @MainActor
    private func load() async {
        if let list = (try? await session.social.challenges())?.value as? [ChallengeItem] { items = list }
    }
}
