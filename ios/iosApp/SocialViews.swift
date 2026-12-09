import SwiftUI
import Shared

struct MuralView: View {
    @EnvironmentObject var session: Session
    @State private var everyone = false
    @State private var items: [FeedItem]?
    @State private var error: String?
    @State private var search = ""

    var body: some View {
        Screen(title: "Mural") {
            Picker("Quem", selection: $everyone) {
                Text("Quem eu sigo").tag(false)
                Text("Todos").tag(true)
            }
            .pickerStyle(.segmented)
            Section("Buscar pessoa") {
                Field(label: "@usuário", text: $search)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                NavigationLink("Ver perfil") { PersonView(handle: search.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "@", with: "")) }
                    .disabled(search.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            ErrorText(message: error)
            if let items {
                if items.isEmpty {
                    Text(everyone ? "Ainda ninguém publicou nada." : "Você ainda não segue ninguém, ou quem você segue ainda não fez nada. Busque um @usuário ou veja a aba Todos.")
                }
                ForEach(items, id: \.self) { item in FeedRow(item: item) }
            } else if error == nil {
                ProgressView().frame(maxWidth: .infinity)
            } else {
                MainButton(title: "Tentar de novo") { await load() }
            }
        }
        .task(id: everyone) { await load() }
    }

    @MainActor
    private func load() async {
        items = nil
        error = nil
        guard let result = try? await session.social.feed(everyone: everyone) else {
            error = "Algo deu errado. Tente de novo."
            return
        }
        error = result.error
        items = result.value as? [FeedItem]
    }
}

struct FeedRow: View {
    @EnvironmentObject var session: Session
    let item: FeedItem
    @State private var mine: String
    @State private var counts: [String: Int]

    init(item: FeedItem) {
        self.item = item
        _mine = State(initialValue: item.mine)
        _counts = State(initialValue: item.reactions.mapValues { $0.intValue })
    }

    var body: some View {
        Section {
            NavigationLink("@\(item.handle) · \(item.level)") { PersonView(handle: item.handle) }
                .font(.subheadline.bold())
            Text(item.title).font(.headline)
            Text(item.day).font(.caption).foregroundStyle(.secondary)
            HStack {
                ForEach(Reaction.entries, id: \.self) { reaction in
                    let on = mine == reaction.id
                    Button("\(reaction.emoji) \(counts[reaction.id] ?? 0)") { toggle(reaction, on: on) }
                        .buttonStyle(.bordered)
                        .tint(on ? Color.accentColor : .gray)
                }
            }
        }
    }

    private func toggle(_ reaction: Reaction, on: Bool) {
        let before = mine
        if !before.isEmpty { counts[before] = max(0, (counts[before] ?? 1) - 1) }
        if !on { counts[reaction.id] = (counts[reaction.id] ?? 0) + 1 }
        mine = on ? "" : reaction.id
        Task { _ = try? await session.social.react(handle: item.handle, day: item.day, reaction: on ? nil : reaction) }
    }
}

struct PersonView: View {
    @EnvironmentObject var session: Session
    @Environment(\.dismiss) private var dismiss
    let handle: String
    @State private var person: Person?
    @State private var following = false
    @State private var error: String?
    @State private var notice: String?
    @State private var reporting = false
    @State private var reason = ""

    var body: some View {
        Screen(title: "@\(handle)") {
            if let person {
                Section {
                    Text(person.name + (person.collaborator ? " 🤝" : "")).font(.title2.bold())
                    if !person.medals.isEmpty { Text(person.medals.map { "\($0.emoji)🏅" }.joined(separator: " ")) }
                    if person.collaborator { Text("Colaborador: sugeriu atividade aprovada").font(.caption).foregroundStyle(Color.accentColor) }
                    Text("🏅 \(person.level.name) · 🔥 \(person.streak) dias · ⭐ \(person.points) pontos · \(person.done) feitas · \(person.followers) seguidores")
                }
                if !person.mine {
                    MainButton(title: following ? "Deixar de seguir" : "Seguir") {
                        let failure = following
                            ? try? await session.social.unfollow(handle: person.handle)
                            : try? await session.social.follow(handle: person.handle)
                        error = failure ?? nil
                        if failure == nil || failure! == nil { following.toggle() }
                    }
                }
                ErrorText(message: error)
                if let notice { Text(notice) }
                Section("Últimas atividades") {
                    if person.recent.isEmpty { Text("Ainda não fez nenhuma.") }
                    ForEach(person.recent, id: \.self) { Text("\($0.day) · \($0.title)") }
                }
                if !person.mine {
                    Section {
                        Button("Denunciar") { reporting = true }
                        Button("Bloquear", role: .destructive) {
                            Task { @MainActor in
                                if let failure = try? await session.social.block(handle: person.handle) { error = failure } else { dismiss() }
                            }
                        }
                    }
                }
            } else if let error {
                ErrorText(message: error)
            } else {
                ProgressView().frame(maxWidth: .infinity)
            }
        }
        .task {
            guard let result = try? await session.social.person(handle: handle) else {
                error = "Algo deu errado. Tente de novo."
                return
            }
            error = result.error
            person = result.value as? Person
            following = person?.following ?? false
        }
        .alert("Denunciar @\(handle)", isPresented: $reporting) {
            TextField("Motivo", text: $reason)
            Button("Enviar") {
                let text = reason
                reason = ""
                Task { @MainActor in
                    let failure = (try? await session.social.report(handle: handle, reason: text)) ?? nil
                    if let failure { error = failure } else { notice = "Obrigado. Vamos analisar." }
                }
            }
            Button("Cancelar", role: .cancel) { reason = "" }
        }
    }
}

/// Escolher o nome de usuário e se o perfil é público.
struct PublicProfileSection: View {
    @EnvironmentObject var session: Session
    @State private var handle = ""
    @State private var isPublic = false
    @State private var saved = false
    @State private var error: String?

    var body: some View {
        Section {
            Field(label: "Nome de usuário", text: $handle)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .onChange(of: handle) { saved = false }
            Toggle("Deixar público", isOn: $isPublic)
                .onChange(of: isPublic) { saved = false }
            ErrorText(message: error)
            MainButton(title: saved ? "Salvo ✓" : "Salvar perfil") {
                guard let result = try? await session.social.saveProfile(handle: handle, visible: isPublic) else {
                    error = "Algo deu errado. Tente de novo."
                    return
                }
                error = result.error
                saved = result.error == nil
            }
        } header: {
            Text("Perfil público")
        } footer: {
            Text("Por padrão seu perfil é privado. Se ligar, outras pessoas veem seu nome de usuário, nome, sequência e o que você fez.")
        }
        .task {
            guard let saved = (try? await session.social.profile())?.value as? PublicProfile else { return }
            handle = saved.handle
            isPublic = saved.visible
        }
    }
}
