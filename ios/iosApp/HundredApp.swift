import SwiftUI
import Shared

enum Appearance: String, CaseIterable {
    case system, light, dark

    var title: String {
        switch self {
        case .system: "Do aparelho"
        case .light: "Claro"
        case .dark: "Escuro"
        }
    }

    var scheme: ColorScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    /// Aplica nas janelas: o preferredColorScheme não volta direito para "do aparelho".
    func apply() {
        let style: UIUserInterfaceStyle = self == .system ? .unspecified : (self == .dark ? .dark : .light)
        for scene in UIApplication.shared.connectedScenes {
            (scene as? UIWindowScene)?.windows.forEach { $0.overrideUserInterfaceStyle = style }
        }
    }
}

/// Laranja do app, mais claro no tema escuro.
let tint = Color(UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 1.0, green: 0.60, blue: 0.40, alpha: 1)
        : UIColor(red: 0.76, green: 0.25, blue: 0.05, alpha: 1)
})

final class Session: ObservableObject {
    private let api: Api
    let auth: AuthRepository
    let today: TodayRepository
    let social: SocialRepository
    @Published var user: User?
    @Published var appearance = Appearance(rawValue: UserDefaults.standard.string(forKey: "appearance") ?? "") ?? .system {
        didSet {
            UserDefaults.standard.set(appearance.rawValue, forKey: "appearance")
            appearance.apply()
        }
    }

    init() {
        let url = Bundle.main.object(forInfoDictionaryKey: "API_URL") as? String ?? "https://vaniala-hundred.onrender.com"
        let key = Bundle.main.object(forInfoDictionaryKey: "FIREBASE_API_KEY") as? String ?? ""
        let emulator = Bundle.main.object(forInfoDictionaryKey: "FIREBASE_EMULATOR") as? String ?? ""
        api = Api(baseUrl: url, firebase: FirebaseConfig(apiKey: key, emulatorUrl: emulator), store: KeychainStore())
        auth = AuthRepository(api: api)
        today = TodayRepository(api: api)
        social = SocialRepository(api: api)
        user = auth.currentUser()
        api.onSessionExpired = { [weak self] in
            DispatchQueue.main.async { self?.user = nil }
        }
    }

    func logout() {
        // Tira o aparelho da lista antes de perder a sessão.
        if let token = Push.token { Task { _ = try? await social.unregisterDevice(token: token) } }
        auth.logout()
        user = nil
    }
}

@main
struct HundredApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var session = Session()

    var body: some Scene {
        WindowGroup {
            Group {
                if session.user == nil {
                    NavigationStack { LoginView() }
                } else {
                    MainView()
                }
            }
            .environmentObject(session)
            .tint(tint)
            .onAppear {
                Ads.start()
                session.appearance.apply()
                delegate.session = session
                Task { await Push.sync(session: session) }
            }
        }
    }
}
