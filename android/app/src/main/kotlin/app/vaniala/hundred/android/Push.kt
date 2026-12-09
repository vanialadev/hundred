package app.vaniala.hundred.android

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.tasks.await

/** Notificações do servidor (desafios e sequência), pelo Firebase Cloud Messaging. */
object Push {
    const val CHANNEL = "avisos"
    private const val PREFS = "push"

    fun isOn(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("on", false)
    fun setOn(context: Context, on: Boolean) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", on).apply()

    fun createChannel(context: Context) {
        context.getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Avisos do Hundred", NotificationManager.IMPORTANCE_DEFAULT))
    }

    /** Token do aparelho, ou nulo se o Firebase não respondeu (sem internet, sem Google Play). */
    suspend fun token(): String? = runCatching { FirebaseMessaging.getInstance().token.await() }.getOrNull()
}

class HundredMessaging : FirebaseMessagingService() {
    /** O Firebase trocou o token: o próximo abrir do app registra o novo. */
    override fun onNewToken(token: String) {
        getSharedPreferences("push", MODE_PRIVATE).edit().putBoolean("stale", true).apply()
    }

    /** Com o app aberto o Firebase não mostra sozinho, então mostramos aqui. */
    override fun onMessageReceived(message: RemoteMessage) {
        val note = message.notification ?: return
        if (!Push.isOn(this) || !Reminders.canNotify(this)) return
        Push.createChannel(this)
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(this, Push.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat).setContentTitle(note.title).setContentText(note.body)
            .setContentIntent(open).setAutoCancel(true).build()
        NotificationManagerCompat.from(this).notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
    }
}
