package app.vaniala.hundred.android

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import app.vaniala.hundred.Api
import app.vaniala.hundred.FirebaseConfig
import app.vaniala.hundred.Today
import app.vaniala.hundred.TodayRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** Cópia do que o widget mostra, guardada no aparelho. O app atualiza sempre que carrega o dia. */
object WidgetState {
    private const val PREFS = "widget"

    fun save(context: Context, today: Today) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("title", today.activity.title).putBoolean("done", today.done)
            .putInt("streak", today.streak).putInt("points", today.points).putBoolean("known", true).apply()
        refresh(context)
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
        refresh(context)
    }

    /** Redesenha todos os widgets na tela inicial. */
    fun refresh(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        manager.getAppWidgetIds(ComponentName(context, HundredWidget::class.java)).forEach { manager.updateAppWidget(it, views(context)) }
    }

    private fun views(context: Context): RemoteViews {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val views = RemoteViews(context.packageName, R.layout.widget)
        val open = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.widget_root, open)
        if (!prefs.getBoolean("known", false)) {
            views.setTextViewText(R.id.widget_title, "Abra o Hundred para ver a atividade de hoje.")
            views.setTextViewText(R.id.widget_stats, "")
            views.setViewVisibility(R.id.widget_done, View.GONE)
            return views
        }
        val done = prefs.getBoolean("done", false)
        views.setTextViewText(R.id.widget_title, prefs.getString("title", ""))
        views.setTextViewText(R.id.widget_stats, "🔥 ${prefs.getInt("streak", 0)} · ⭐ ${prefs.getInt("points", 0)}")
        views.setViewVisibility(R.id.widget_done, if (done) View.GONE else View.VISIBLE)
        if (done) views.setTextViewText(R.id.widget_stats, "Feito ✓  🔥 ${prefs.getInt("streak", 0)} · ⭐ ${prefs.getInt("points", 0)}")
        val markDone = PendingIntent.getBroadcast(
            context, 1, Intent(context, HundredWidget::class.java).setAction(HundredWidget.ACTION_DONE),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.widget_done, markDone)
        return views
    }
}

/** Widget da tela inicial: atividade do dia, sequência e o botão Fiz!. */
class HundredWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        WidgetState.refresh(context)
        run(goAsync(), context) { it.today() }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_DONE) run(goAsync(), context) { it.markDone() }
    }

    /** Fala com o servidor com a mesma sessão do app; sem sessão, o widget só pede para abrir o app. */
    private fun run(pending: PendingResult, context: Context, call: suspend (TodayRepository) -> app.vaniala.hundred.TodayResult) {
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val api = Api(BuildConfig.API_URL, FirebaseConfig(BuildConfig.FIREBASE_API_KEY, BuildConfig.FIREBASE_EMULATOR), SecureStore(context))
                if (api.user == null) {
                    WidgetState.clear(context)
                } else {
                    call(TodayRepository(api)).today?.let { WidgetState.save(context, it) }
                }
            } catch (_: Exception) {
                // Sem internet: mantém o que já estava na tela.
            } finally {
                pending.finish()
            }
        }
    }

    companion object {
        const val ACTION_DONE = "app.vaniala.hundred.android.WIDGET_DONE"
    }
}
