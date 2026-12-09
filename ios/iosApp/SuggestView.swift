import SwiftUI
import Shared

struct SuggestView: View {
    @EnvironmentObject var session: Session
    @State private var title = ""
    @State private var theme: Theme?
    @State private var contexts = Set<Shared.Context>()
    @State private var minutes = 30
    @State private var sent = false
    @State private var error: String?
    @State private var mine: [MySuggestion] = []

    var body: some View {
        Screen(title: "Sugerir atividade") {
            Text("Tem uma ideia boa? Se for aprovada, entra no app e você ganha o selo de colaborador.").foregroundStyle(.secondary)
            Field(label: "O que fazer (ex.: Aprenda a fazer pão em casa)", text: $title)
                .onChange(of: title) { sent = false }
            Section("Assunto") {
                Picker("Assunto", selection: $theme) {
                    Text("Geral").tag(Theme?.none)
                    ForEach(Theme.entries, id: \.self) { Text($0.title).tag(Theme?.some($0)) }
                }
            }
            Section("Com quem dá para fazer") {
                ForEach(Shared.Context.entries, id: \.self) { item in
                    Toggle(item.title, isOn: Binding(
                        get: { contexts.contains(item) },
                        set: { if $0 { contexts.insert(item) } else { contexts.remove(item) } }))
                }
            }
            Section("Quanto tempo leva") {
                Picker("Minutos", selection: $minutes) {
                    ForEach([15, 30, 60, 90, 120], id: \.self) { Text("\($0) min").tag($0) }
                }
                .pickerStyle(.segmented)
            }
            ErrorText(message: error)
            if sent { Text("Enviada! Vamos analisar.").foregroundStyle(Color.accentColor) }
            MainButton(title: "Enviar sugestão") {
                let failure = (try? await session.social.suggest(title: title, theme: theme, contexts: contexts, minutes: Int32(minutes))) ?? "Algo deu errado. Tente de novo."
                error = failure
                if failure == nil {
                    sent = true
                    title = ""
                    await load()
                }
            }
            if !mine.isEmpty {
                Section("Minhas sugestões") {
                    ForEach(mine, id: \.self) { Text("\($0.title) · \($0.statusLabel)") }
                }
            }
        }
        .task { await load() }
    }

    @MainActor
    private func load() async {
        if let list = (try? await session.social.mySuggestions())?.value as? [MySuggestion] { mine = list }
    }
}
