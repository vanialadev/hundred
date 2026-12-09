package app.vaniala.hundred.android

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.viewinterop.AndroidView
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback

/** Bloco de teste do Google. Trocar pelo bloco do AdMob de verdade antes de publicar. */
private const val BANNER_ID = "ca-app-pub-3940256099942544/9214589741"
private const val REWARDED_ID = "ca-app-pub-3940256099942544/5224354917"

/** Banner de anúncio. Só mostrar no plano grátis. */
@Composable
fun AdBanner(modifier: Modifier = Modifier) {
    val width = LocalConfiguration.current.screenWidthDp - 48
    AndroidView(
        modifier = modifier.fillMaxWidth(),
        factory = { context ->
            AdView(context).apply {
                setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(context, width))
                adUnitId = BANNER_ID
                loadAd(AdRequest.Builder().build())
            }
        },
    )
}

/**
 * Anúncio recompensado: mostra o anúncio e, se a pessoa assistir até o fim, chama `onReward`.
 * `onFail` recebe a mensagem se o anúncio não carregar (sem internet ou sem anúncio disponível).
 */
fun showRewardedAd(activity: android.app.Activity, onReward: () -> Unit, onFail: (String) -> Unit) {
    RewardedAd.load(activity, REWARDED_ID, AdRequest.Builder().build(), object : RewardedAdLoadCallback() {
        override fun onAdLoaded(ad: RewardedAd) {
            ad.show(activity) { onReward() }
        }

        override fun onAdFailedToLoad(error: LoadAdError) {
            onFail("Não há anúncio disponível agora. Tente de novo em instantes.")
        }
    })
}
