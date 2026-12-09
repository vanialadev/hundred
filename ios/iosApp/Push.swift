import SwiftUI
import UserNotifications
import Shared

/// Avisos do servidor no iPhone (desafios e sequência), pelo Firebase Cloud Messaging.
/// O iPhone entrega o token da Apple e o servidor o troca por um token do Firebase.
/// Para chegar de verdade é preciso ligar "Push Notifications" em Signing & Capabilities (conta Apple paga)
/// e subir a chave APNs no Firebase. Sem isso o app continua funcionando, só não recebe avisos.
enum Push {
    static var isOn: Bool { UserDefaults.standard.bool(forKey: "pushLigado") }
    static var token: String? { UserDefaults.standard.string(forKey: "pushToken") }

    #if DEBUG
    static let sandbox = true
    #else
    static let sandbox = false
    #endif

    /// Pede permissão e o token da Apple. O resultado chega no AppDelegate.
    @MainActor
    static func enable() async -> Bool {
        let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        guard granted else { return false }
        UserDefaults.standard.set(true, forKey: "pushLigado")
        UIApplication.shared.registerForRemoteNotifications()
        return true
    }

    @MainActor
    static func disable(session: Session) async {
        UserDefaults.standard.set(false, forKey: "pushLigado")
        if let token { _ = try? await session.social.unregisterDevice(token: token) }
        UserDefaults.standard.removeObject(forKey: "pushToken")
        UIApplication.shared.unregisterForRemoteNotifications()
    }

    /// Se os avisos estão ligados e há sessão, garante que o servidor conhece este aparelho.
    @MainActor
    static func sync(session: Session) async {
        guard session.user != nil, isOn else { return }
        if let token {
            _ = try? await session.social.registerDevice(token: token, platform: "ios", sandbox: sandbox)
        } else {
            UIApplication.shared.registerForRemoteNotifications()
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    /// Fica com a sessão do app para registrar o token assim que a Apple o entregar.
    weak var session: Session?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let hex = deviceToken.map { String(format: "%02x", $0) }.joined()
        UserDefaults.standard.set(hex, forKey: "pushToken")
        Task { @MainActor in
            guard let session else { return }
            await Push.sync(session: session)
        }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        // Sem a capacidade de push no projeto isso falha; o app segue sem avisos.
    }

    /// Com o app aberto, mostra o aviso mesmo assim.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }
}

struct PushSection: View {
    @EnvironmentObject var session: Session
    @State private var on = Push.isOn
    @State private var denied = false

    var body: some View {
        Section {
            Toggle("Receber avisos", isOn: $on)
                .onChange(of: on) {
                    Task { @MainActor in
                        if on {
                            let ok = await Push.enable()
                            denied = !ok
                            if !ok { on = false }
                        } else {
                            await Push.disable(session: session)
                            denied = false
                        }
                    }
                }
        } header: {
            Text("Avisos")
        } footer: {
            if denied {
                Text("Ative as notificações do Hundred nos Ajustes do iPhone.")
            } else {
                Text("Receba aviso quando um amigo te desafiar, aceitar ou fizer o desafio, e quando sua sequência estiver em risco.")
            }
        }
    }
}
