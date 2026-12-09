import SwiftUI

struct Screen<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        Form { content }
            .navigationTitle(title)
            .scrollDismissesKeyboard(.interactively)
    }
}

struct Field: View {
    let label: String
    @Binding var text: String
    var secure = false
    var keyboard: UIKeyboardType = .default

    var body: some View {
        if secure {
            SecureField(label, text: $text)
        } else {
            TextField(label, text: $text)
                .keyboardType(keyboard)
                .textInputAutocapitalization(keyboard == .emailAddress ? .never : .words)
                .autocorrectionDisabled(keyboard == .emailAddress)
        }
    }
}

/// Botão que chama o servidor: trava e mostra o andamento enquanto roda.
struct MainButton: View {
    let title: String
    let action: () async -> Void
    @State private var busy = false

    var body: some View {
        Button {
            busy = true
            Task { @MainActor in
                await action()
                busy = false
            }
        } label: {
            Group {
                if busy { ProgressView() } else { Text(title).bold() }
            }
            .frame(maxWidth: .infinity)
        }
        .disabled(busy)
    }
}

struct ErrorText: View {
    let message: String?

    var body: some View {
        if let message { Text(message).foregroundStyle(.red) }
    }
}
