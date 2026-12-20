package expo.modules.invasivealarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class InvasiveAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InvasiveAlarm")

    AsyncFunction("scheduleHabitChain") { payload: Map<String, Any?> ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val json = JSONObject(payload)
      AlarmScheduler.scheduleChain(context, json)
      true
    }

    AsyncFunction("cancelHabitChain") { logId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      AlarmScheduler.cancelChain(context, logId)
      true
    }

    AsyncFunction("dismissActiveAlarm") {
      FullScreenAlarmActivity.activeInstance?.stopAlertAndFinish()
      true
    }

    AsyncFunction("checkPermissions") {
      val context = appContext.reactContext
        ?: return@AsyncFunction mapOf(
          "notifications" to false,
          "exactAlarms" to false,
          "fullScreenIntent" to false,
          "overlay" to false,
          "ignoringBatteryOptimizations" to false
        )

      val notifications = NotificationManagerCompat.from(context).areNotificationsEnabled()
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val exactAlarms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        alarmManager.canScheduleExactAlarms()
      } else {
        true
      }
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val fullScreenIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        nm.canUseFullScreenIntent()
      } else {
        true
      }
      val overlay = Settings.canDrawOverlays(context)
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      val ignoringBattery = pm.isIgnoringBatteryOptimizations(context.packageName)

      mapOf(
        "notifications" to notifications,
        "exactAlarms" to exactAlarms,
        "fullScreenIntent" to fullScreenIntent,
        "overlay" to overlay,
        "ignoringBatteryOptimizations" to ignoringBattery
      )
    }

    AsyncFunction("requestExactAlarmPermission") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
          data = Uri.parse("package:${activity.packageName}")
        }
        activity.startActivity(intent)
      }
      null
    }

    AsyncFunction("requestFullScreenIntentPermission") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val intent = Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT).apply {
          data = Uri.parse("package:${activity.packageName}")
        }
        activity.startActivity(intent)
      }
      null
    }

    AsyncFunction("requestOverlayPermission") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).apply {
        data = Uri.parse("package:${activity.packageName}")
      }
      activity.startActivity(intent)
      null
    }

    AsyncFunction("requestBatteryExemption") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
        data = Uri.parse("package:${activity.packageName}")
      }
      activity.startActivity(intent)
      null
    }

    AsyncFunction("updateWidgetData") { snapshotJson: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      TestigoWidgetProvider.saveSnapshotAndRefresh(context, snapshotJson)
      true
    }
  }
}
