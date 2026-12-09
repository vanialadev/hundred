package app.vaniala.hundred.android

import android.app.Application
import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import app.vaniala.hundred.Api
import app.vaniala.hundred.AuthRepository
import app.vaniala.hundred.FirebaseConfig
import app.vaniala.hundred.SocialRepository
import app.vaniala.hundred.TodayRepository
import kotlinx.coroutines.launch

/** Vive no ViewModel para a sessão não se perder ao girar a tela. */
class Session(application: Application) : AndroidViewModel(application) {
    private val api = Api(
        BuildConfig.API_URL,
        FirebaseConfig(BuildConfig.FIREBASE_API_KEY, BuildConfig.FIREBASE_EMULATOR),
        SecureStore(application),
    )
    val auth = AuthRepository(api)
    val today = TodayRepository(api)
    val social = SocialRepository(api)
    var user by mutableStateOf(auth.currentUser())

    private val prefs = application.getSharedPreferences("aparencia", Context.MODE_PRIVATE)
    var appearance by mutableStateOf(Appearance.entries.firstOrNull { it.name == prefs.getString("mode", null) } ?: Appearance.SYSTEM)
        private set

    fun chooseAppearance(value: Appearance) {
        appearance = value
        prefs.edit().putString("mode", value.name).apply()
    }

    init {
        api.onSessionExpired = { user = null }
    }

    /** Roda ao abrir o app logado e logo depois de entrar. */
    fun checkSession() {
        viewModelScope.launch { auth.checkSession(); syncPush() }
    }

    /** Se a pessoa ligou os avisos, garante que o servidor conhece o token deste aparelho. */
    fun syncPush() {
        val context = getApplication<Application>()
        if (user == null || !Push.isOn(context) || !Reminders.canNotify(context)) return
        viewModelScope.launch { Push.token()?.let { social.registerDevice(it, "android") } }
    }

    /** Liga ou desliga os avisos do servidor neste aparelho. */
    fun choosePush(on: Boolean) {
        val context = getApplication<Application>()
        Push.setOn(context, on)
        viewModelScope.launch {
            val token = Push.token() ?: return@launch
            if (on) { Push.createChannel(context); social.registerDevice(token, "android") } else social.unregisterDevice(token)
        }
    }

    fun logout() {
        // Tira o aparelho da lista antes de perder a sessão.
        val context = getApplication<Application>()
        if (Push.isOn(context)) viewModelScope.launch { Push.token()?.let { social.unregisterDevice(it) } }
        auth.logout()
        WidgetState.clear(getApplication())
        user = null
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        com.google.android.gms.ads.MobileAds.initialize(this)
        val session = ViewModelProvider(this)[Session::class.java]
        setContent { App(session) }
    }
}
