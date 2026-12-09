package app.vaniala.hundred.android

import android.app.Activity
import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.revenuecat.purchases.Package
import com.revenuecat.purchases.PurchaseParams
import com.revenuecat.purchases.Purchases
import com.revenuecat.purchases.PurchasesConfiguration
import com.revenuecat.purchases.getOfferingsWith
import com.revenuecat.purchases.logInWith
import com.revenuecat.purchases.purchaseWith
import com.revenuecat.purchases.restorePurchasesWith

/** Compra do Premium pelo RevenueCat. Só funciona com REVENUECAT_KEY configurada e produtos criados nas lojas. */
object Billing {
    val available get() = BuildConfig.REVENUECAT_KEY.isNotBlank()

    /** O id do cliente no RevenueCat é o id do Firebase: assim o aviso de compra chega ao servidor com a pessoa certa. */
    fun start(context: Context, uid: String) {
        if (!available || uid.isBlank()) return
        if (!Purchases.isConfigured) {
            Purchases.configure(PurchasesConfiguration.Builder(context.applicationContext, BuildConfig.REVENUECAT_KEY).appUserID(uid).build())
        } else if (Purchases.sharedInstance.appUserID != uid) {
            Purchases.sharedInstance.logInWith(uid, onError = {}, onSuccess = { _, _ -> })
        }
    }
}

@Composable
fun PremiumScreen(session: Session, uid: String, onBack: () -> Unit, onPurchased: () -> Unit) {
    val context = LocalContext.current
    var packages by remember { mutableStateOf<List<Package>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(uid) {
        if (!Billing.available) return@LaunchedEffect
        Billing.start(context, uid)
        Purchases.sharedInstance.getOfferingsWith(
            onError = { error = "Não deu para carregar os planos. Tente de novo." },
            onSuccess = { packages = it.current?.availablePackages ?: emptyList() },
        )
    }
    Screen("Hundred Premium", onBack) {
        Text("Sem anúncios, trocas de atividade ilimitadas e tudo que vier de novo.", style = MaterialTheme.typography.titleMedium)
        Text("• Sem anúncios\n• Troque a atividade quantas vezes quiser\n• Apoie o desenvolvimento do app")
        when {
            !Billing.available -> Text("A assinatura ainda não está disponível nesta versão.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            packages == null -> if (error == null) CircularProgressIndicator()
            packages!!.isEmpty() -> Text("Nenhum plano disponível agora.")
            else -> packages!!.forEach { pkg ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(pkg.product.title.substringBefore(" ("), style = MaterialTheme.typography.titleMedium)
                        Text(pkg.product.price.formatted, color = MaterialTheme.colorScheme.primary)
                        MainButton("Assinar", enabled = !busy) {
                            val activity = context as? Activity ?: return@MainButton
                            busy = true
                            Purchases.sharedInstance.purchaseWith(
                                PurchaseParams.Builder(activity, pkg).build(),
                                onError = { e, cancelled -> busy = false; if (!cancelled) error = e.message },
                                onSuccess = { _, _ -> busy = false; onPurchased() },
                            )
                        }
                    }
                }
            }
        }
        error?.let { ErrorText(it) }
        if (Billing.available) OutlinedButton({
            Purchases.sharedInstance.restorePurchasesWith(
                onError = { error = "Não deu para restaurar agora." },
                onSuccess = { onPurchased() },
            )
        }, modifier = Modifier.fillMaxWidth()) { Text("Restaurar compras") }
        Text("A assinatura renova sozinha e pode ser cancelada a qualquer momento na loja (Google Play).", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
