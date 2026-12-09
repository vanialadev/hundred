package app.vaniala.hundred.android

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.viewinterop.AndroidView
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView

/** Bloco de teste do Google. Trocar pelo bloco do AdMob de verdade antes de publicar. */
private const val BANNER_ID = "ca-app-pub-3940256099942544/9214589741"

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
