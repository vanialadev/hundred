import SwiftUI
import UIKit
import GoogleMobileAds

/// Blocos de teste do Google. Trocar pelos do AdMob de verdade antes de publicar.
private let bannerID = "ca-app-pub-3940256099942544/2435281174"
private let rewardedID = "ca-app-pub-3940256099942544/1712485313"

enum Ads {
    static func start() { GADMobileAds.sharedInstance().start(completionHandler: nil) }

    /// Mostra um anúncio recompensado; se a pessoa assistir, chama `onReward`. `onFail` recebe a mensagem se não carregar.
    @MainActor
    static func showRewarded(onReward: @escaping () -> Void, onFail: @escaping (String) -> Void) {
        GADRewardedAd.load(withAdUnitID: rewardedID, request: GADRequest()) { ad, error in
            guard let ad, error == nil,
                  let root = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first else {
                onFail("Não há anúncio disponível agora. Tente de novo em instantes.")
                return
            }
            var top = root
            while let next = top.presentedViewController { top = next }
            ad.present(fromRootViewController: top) { onReward() }
        }
    }
}

/// Banner de anúncio. Só mostrar no plano grátis.
struct AdBanner: UIViewRepresentable {
    func makeUIView(context: Context) -> GADBannerView {
        let banner = GADBannerView(adSize: GADAdSizeBanner)
        banner.adUnitID = bannerID
        banner.rootViewController = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }.first
        banner.load(GADRequest())
        return banner
    }

    func updateUIView(_ uiView: GADBannerView, context: Context) {}
}
