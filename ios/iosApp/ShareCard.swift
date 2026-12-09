import SwiftUI

/// O que vai escrito no cartão.
struct CardInfo {
    let headline: String
    let title: String
    let points: Int
    let streak: Int
    let level: String
}

/// Cartão de imagem para compartilhar, desenhado no próprio aparelho. Quadrado (1080x1080) ou stories (1080x1920).
struct ShareCardView: View {
    let card: CardInfo
    let height: CGFloat

    var body: some View {
        ZStack(alignment: .topLeading) {
            LinearGradient(colors: [Color(red: 1, green: 0.6, blue: 0.4), Color(red: 0.76, green: 0.25, blue: 0.05)], startPoint: .topLeading, endPoint: .bottomTrailing)
            VStack(alignment: .leading, spacing: 28) {
                Spacer()
                Text(card.headline.uppercased()).font(.system(size: 56, weight: .bold)).opacity(0.85)
                Text(card.title).font(.system(size: card.title.count > 70 ? 64 : 78, weight: .bold)).lineLimit(6).minimumScaleFactor(0.6)
                Text("🔥 \(card.streak) \(card.streak == 1 ? "dia" : "dias")   ⭐ \(card.points) pontos").font(.system(size: 56, weight: .bold))
                Text("🏅 \(card.level)").font(.system(size: 48)).opacity(0.9)
                Spacer()
                // Marca d'água: é o que apresenta o app para quem vê.
                Text("Hundred").font(.system(size: 64, weight: .bold))
                Text("Uma coisa nova por dia · vanialadev.github.io/hundred").font(.system(size: 36)).opacity(0.8)
            }
            .foregroundStyle(.white)
            .padding(90)
        }
        .frame(width: 1080, height: height)
    }
}

enum ShareCard {
    @MainActor
    static func image(_ card: CardInfo, story: Bool) -> Image? {
        let renderer = ImageRenderer(content: ShareCardView(card: card, height: story ? 1920 : 1080))
        renderer.scale = 1
        guard let ui = renderer.uiImage else { return nil }
        return Image(uiImage: ui)
    }
}

/// Botões que abrem o menu de compartilhar do iPhone com a imagem pronta.
struct ShareCardButtons: View {
    let card: CardInfo

    var body: some View {
        if let square = ShareCard.image(card, story: false) {
            ShareLink(item: square, preview: SharePreview(card.title, image: square)) {
                Text("Compartilhar imagem").frame(maxWidth: .infinity)
            }
        }
        if let story = ShareCard.image(card, story: true) {
            ShareLink(item: story, preview: SharePreview(card.title, image: story)) {
                Text("Compartilhar para stories").frame(maxWidth: .infinity)
            }
        }
    }
}
