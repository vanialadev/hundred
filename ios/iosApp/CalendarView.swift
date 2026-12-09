import SwiftUI
import Shared

struct CalendarView: View {
    @EnvironmentObject var session: Session
    @State private var month = Date()
    @State private var days: [CalendarDay] = []
    @State private var selected: String?
    @State private var error: String?
    @State private var notice: String?

    private let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.firstWeekday = 1
        c.locale = Locale(identifier: "pt_BR")
        return c
    }()

    private var key: String {
        let c = calendar.dateComponents([.year, .month], from: month)
        return String(format: "%04d-%02d", c.year ?? 0, c.month ?? 0)
    }

    private func dayKey(_ n: Int) -> String { "\(key)-\(String(format: "%02d", n))" }

    var body: some View {
        Screen(title: "Calendário") {
            HStack {
                Button("‹") { shift(-1) }
                Spacer()
                Text(month.formatted(.dateTime.month(.wide).year().locale(Locale(identifier: "pt_BR")))).font(.headline)
                Spacer()
                Button("›") { shift(1) }.disabled(calendar.isDate(month, equalTo: Date(), toGranularity: .month))
            }
            let range = calendar.range(of: .day, in: .month, for: month) ?? 1..<31
            let first = calendar.date(from: calendar.dateComponents([.year, .month], from: month)) ?? month
            let offset = calendar.component(.weekday, from: first) - 1
            let columns = Array(repeating: GridItem(.flexible()), count: 7)
            LazyVGrid(columns: columns) {
                ForEach(["D", "S", "T", "Q", "Q", "S", "S"].indices, id: \.self) { Text(["D", "S", "T", "Q", "Q", "S", "S"][$0]).foregroundStyle(.secondary) }
                ForEach(0..<offset, id: \.self) { _ in Color.clear.frame(height: 40) }
                ForEach(Array(range), id: \.self) { n in
                    let entry = days.first { $0.day == dayKey(n) }
                    Button { selected = dayKey(n) } label: {
                        Text("\(n)")
                            .frame(maxWidth: .infinity, minHeight: 40)
                            .background(Circle().fill(color(entry)))
                            .foregroundStyle(entry?.done == true ? Color.white : Color.primary)
                    }
                    .buttonStyle(.plain)
                }
            }
            ErrorText(message: error)
            if let notice { Text(notice).foregroundStyle(Color.accentColor) }
            if let selected {
                if let entry = days.first(where: { $0.day == selected }) {
                    Section {
                        Text(entry.title).font(.headline)
                        Text(entry.done ? "Feita ✓" : "Não feita").foregroundStyle(.secondary)
                        if entry.replayed { Text("Já refeita") }
                        if entry.canReplay {
                            MainButton(title: "Refazer por metade dos pontos (+\(entry.replayPoints))") {
                                guard let result = try? await session.social.replay(day: entry.day) else {
                                    error = "Algo deu errado. Tente de novo."
                                    return
                                }
                                error = result.error
                                if result.error == nil {
                                    notice = "Refeita! Você ganhou \(entry.replayPoints) pontos."
                                    await load()
                                }
                            }
                            Text("Refazer não conta na sequência.").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                } else {
                    Text("Nesse dia não houve atividade.")
                }
            } else {
                Text("Toque em um dia para ver a atividade dele.").foregroundStyle(.secondary)
            }
        }
        .task(id: key) { await load() }
    }

    private func color(_ entry: CalendarDay?) -> Color {
        guard let entry else { return Color.gray.opacity(0.08) }
        if entry.done { return Color.accentColor }
        return entry.replayed ? Color.accentColor.opacity(0.3) : Color.gray.opacity(0.25)
    }

    private func shift(_ n: Int) {
        month = calendar.date(byAdding: .month, value: n, to: month) ?? month
        selected = nil
    }

    @MainActor
    private func load() async {
        guard let result = try? await session.social.calendar(month: key) else {
            error = "Algo deu errado. Tente de novo."
            return
        }
        error = result.error
        days = (result.value as? [CalendarDay]) ?? days
    }
}
