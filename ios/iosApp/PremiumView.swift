import SwiftUI
import RevenueCat

/// Compra do Premium pelo RevenueCat. Só funciona com a chave pública (appl_...) em REVENUECAT_KEY
/// e com os produtos criados na App Store Connect e no RevenueCat.
enum Billing {
    static var key: String { Bundle.main.object(forInfoDictionaryKey: "REVENUECAT_KEY") as? String ?? "" }
    static var available: Bool { !key.isEmpty }

    /// O id do cliente no RevenueCat é o id do Firebase: assim o aviso de compra chega ao servidor com a pessoa certa.
    static func start(uid: String) async {
        guard available, !uid.isEmpty else { return }
        if !Purchases.isConfigured {
            Purchases.configure(withAPIKey: key, appUserID: uid)
        } else if Purchases.shared.appUserID != uid {
            _ = try? await Purchases.shared.logIn(uid)
        }
    }
}

struct PremiumView: View {
    let uid: String
    let onPurchased: () async -> Void
    @State private var packages: [Package]?
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        Screen(title: "Hundred Premium") {
            Text("Sem anúncios, trocas de atividade ilimitadas e tudo que vier de novo.").font(.headline)
            Text("• Sem anúncios\n• Troque a atividade quantas vezes quiser\n• Apoie o desenvolvimento do app")
            if !Billing.available {
                Text("A assinatura ainda não está disponível nesta versão.").foregroundStyle(.secondary)
            } else if let packages {
                if packages.isEmpty { Text("Nenhum plano disponível agora.") }
                ForEach(packages, id: \.identifier) { pkg in
                    Section {
                        Text(pkg.storeProduct.localizedTitle).font(.headline)
                        Text(pkg.localizedPriceString).foregroundStyle(Color.accentColor)
                        MainButton(title: "Assinar") { await buy(pkg) }
                    }
                }
                Button("Restaurar compras") { Task { await restore() } }
            } else if error == nil {
                ProgressView().frame(maxWidth: .infinity)
            }
            ErrorText(message: error)
            Text("A assinatura renova sozinha e pode ser cancelada a qualquer momento nos Ajustes do iPhone (Apple ID > Assinaturas).")
                .font(.caption).foregroundStyle(.secondary)
        }
        .task {
            guard Billing.available else { return }
            await Billing.start(uid: uid)
            do { packages = try await Purchases.shared.offerings().current?.availablePackages ?? [] }
            catch { self.error = "Não deu para carregar os planos. Tente de novo." }
        }
    }

    @MainActor
    private func buy(_ pkg: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: pkg)
            if !result.userCancelled { await onPurchased() }
        } catch { self.error = error.localizedDescription }
    }

    @MainActor
    private func restore() async {
        do { _ = try await Purchases.shared.restorePurchases(); await onPurchased() }
        catch { self.error = "Não deu para restaurar agora." }
    }
}
