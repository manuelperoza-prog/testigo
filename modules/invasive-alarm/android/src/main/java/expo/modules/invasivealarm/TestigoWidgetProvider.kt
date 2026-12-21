package expo.modules.invasivealarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

class TestigoWidgetProvider : AppWidgetProvider() {
  companion object {
    private const val PREFS_NAME = "testigo_widget_prefs"
    private const val KEY_SNAPSHOT = "snapshot_json"

    fun saveSnapshotAndRefresh(context: Context, snapshotJson: String) {
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_SNAPSHOT, snapshotJson)
        .apply()

      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, TestigoWidgetProvider::class.java))
      for (id in ids) {
        updateWidget(context, manager, id)
      }
    }

    private fun updateWidget(context: Context, manager: AppWidgetManager, widgetId: Int) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val raw = prefs.getString(KEY_SNAPSHOT, null)
      val views = RemoteViews(context.packageName, R.layout.testigo_widget)

      if (raw != null) {
        val json = JSONObject(raw)
        val dark = json.optBoolean("darkMode", true)
        val overdue = json.optInt("overdueCount", 0)
        val done = json.optInt("done", 0)
        val total = json.optInt("total", 0)
        val pct = json.optInt("pct", 0).coerceIn(0, 100)
        val nextOverdue = json.optBoolean("nextOverdue", false)

        val accentHex = if (dark) "#8B5CF6" else "#6D28D9"
        val contrastHex = if (dark) "#F43F5E" else "#E11D48"
        val textPrimaryHex = if (dark) "#F4F4F8" else "#0D0D12"
        val textSecondaryHex = if (dark) "#9A9AA8" else "#525260"
        val textMutedHex = if (dark) "#636372" else "#828292"

        views.setInt(
          R.id.widget_root,
          "setBackgroundResource",
          if (dark) R.drawable.widget_bg_dark else R.drawable.widget_bg_light
        )

        views.setTextViewText(R.id.widget_label, json.optString("label", "TESTIGO · TODOS"))
        views.setTextColor(R.id.widget_label, Color.parseColor(textSecondaryHex))

        views.setTextViewText(
          R.id.widget_overdue,
          if (overdue > 0) "$overdue ATRASADO" else "AL DÍA"
        )
        views.setTextColor(
          R.id.widget_overdue,
          Color.parseColor(if (overdue > 0) contrastHex else accentHex)
        )
        views.setInt(
          R.id.widget_overdue,
          "setBackgroundResource",
          when {
            overdue > 0 && dark -> R.drawable.widget_badge_contrast_dark
            overdue > 0 && !dark -> R.drawable.widget_badge_contrast_light
            dark -> R.drawable.widget_badge_accent_dark
            else -> R.drawable.widget_badge_accent_light
          }
        )

        views.setTextViewText(R.id.widget_pct, "$pct%")
        views.setTextColor(R.id.widget_pct, Color.parseColor(accentHex))

        views.setTextViewText(R.id.widget_done_count, "$done / $total HECHOS")
        views.setTextColor(R.id.widget_done_count, Color.parseColor(textMutedHex))

        views.setTextViewText(R.id.widget_next_title, json.optString("nextTitle", "Sin pendientes"))
        views.setTextColor(R.id.widget_next_title, Color.parseColor(textPrimaryHex))

        views.setTextViewText(R.id.widget_next_meta, json.optString("nextMeta", "OK"))
        views.setTextColor(
          R.id.widget_next_meta,
          Color.parseColor(if (nextOverdue) contrastHex else textSecondaryHex)
        )

        views.setViewVisibility(R.id.widget_progress_dark, if (dark) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_progress_light, if (dark) View.GONE else View.VISIBLE)
        views.setProgressBar(
          if (dark) R.id.widget_progress_dark else R.id.widget_progress_light,
          100,
          pct,
          false
        )
      }

      val tapIntent = Intent(Intent.ACTION_VIEW, Uri.parse("testigo:///(tabs)")).apply {
        setPackage(context.packageName)
      }
      val pi = PendingIntent.getActivity(
        context,
        widgetId,
        tapIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_root, pi)
      manager.updateAppWidget(widgetId, views)
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
    for (id in widgetIds) {
      updateWidget(context, manager, id)
    }
  }
}
