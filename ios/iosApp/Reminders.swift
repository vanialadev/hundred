import SwiftUI
import UserNotifications

/// Lembrete diário feito no próprio aparelho: não precisa de servidor nem de chave da Apple.
enum Reminders {
    private static let id = "diario"
    static var isOn: Bool { UserDefaults.standard.bool(forKey: "lembreteLigado") }
    static var hour: Int { UserDefaults.standard.object(forKey: "lembreteHora") as? Int ?? 9 }

    /// Devolve false se a pessoa não deixou o app avisar.
    static func choose(on: Bool, hour: Int) async -> Bool {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [id])
        guard on else {
            UserDefaults.standard.set(false, forKey: "lembreteLigado")
            return true
        }
        guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true else {
            UserDefaults.standard.set(false, forKey: "lembreteLigado")
            return false
        }
        let content = UNMutableNotificationContent()
        content.title = "Hundred"
        content.body = "Sua atividade de hoje chegou. Que tal fazer agora?"
        content.sound = .default
        var time = DateComponents()
        time.hour = hour
        let request = UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: time, repeats: true))
        try? await center.add(request)
        UserDefaults.standard.set(true, forKey: "lembreteLigado")
        UserDefaults.standard.set(hour, forKey: "lembreteHora")
        return true
    }
}

struct ReminderSection: View {
    @State private var on = Reminders.isOn
    @State private var hour = Reminders.hour
    @State private var denied = false

    var body: some View {
        Section {
            Toggle("Avisar todo dia", isOn: $on)
                .onChange(of: on) {
                    Task { @MainActor in
                        let ok = await Reminders.choose(on: on, hour: hour)
                        denied = on && !ok
                        if !ok { on = false }
                    }
                }
            if on {
                Picker("Hora", selection: $hour) {
                    ForEach([8, 12, 18, 20], id: \.self) { Text("\($0)h").tag($0) }
                }
                .pickerStyle(.segmented)
                .onChange(of: hour) { Task { _ = await Reminders.choose(on: true, hour: hour) } }
            }
        } header: {
            Text("Lembrete diário")
        } footer: {
            if denied { Text("Ative as notificações do Hundred nos Ajustes do iPhone.") }
        }
    }
}
