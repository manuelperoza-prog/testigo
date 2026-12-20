package expo.modules.invasivealarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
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
        val pct = json.optInt("pct", 0)

        views.setInt(
          R.id.widget_root,
          "setBackgroundColor",
          Color.parseColor(if (dark) "#09090D" else "#FFFFFF")
        )
        views.setTextViewText(R.id.widget_label, json.optString("label", "TESTIGO · TODOS"))
        views.setTextViewText(
          R.id.widget_overdue,
          if (overdue > 0) "$overdue ATRASADO" else "AL DÍA"
        )
        views.setTextColor(
          R.id.widget_overdue,
          Color.parseColor(if (overdue > 0) "#F43F5E" else if (dark) "#8B5CF6" else "#6D28D9")
        )
        views.setTextViewText(R.id.widget_pct, "$pct%")
        views.setTextColor(
          R.id.widget_pct,
          Color.parseColor(if (dark) "#8B5CF6" else "#6D28D9")
        )
        views.setTextViewText(R.id.widget_next_title, json.optString("nextTitle", "Sin pendientes"))
        views.setTextColor(
          R.id.widget_next_title,
          Color.parseColor(if (dark) "#F4F4F8" else "#0D0D12")
        )
        views.setTextViewText(R.id.widget_next_meta, json.optString("nextMeta", "0 / 0 HECHOS"))
      }

      val tapIntent = Intent(Intent.ACTION_VIEW, Uri.parse("testigo:///(tabs)"))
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
