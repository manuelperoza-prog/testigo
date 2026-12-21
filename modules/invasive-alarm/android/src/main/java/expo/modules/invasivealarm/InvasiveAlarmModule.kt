package expo.modules.invasivealarm

import android.app.Activity
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class InvasiveAlarmModule : Module() {
  private fun syncLockScreenFlags(activity: Activity?, incomingIntent: Intent?) {
    if (activity == null) return
    val isAlarmTakeover = incomingIntent?.data?.host == "alarm-takeover"
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        activity.setShowWhenLocked(isAlarmTakeover)
        activity.setTurnScreenOn(isAlarmTakeover)
      }
      if (isAlarmTakeover) {
        @Suppress("DEPRECATION")
        activity.window.addFlags(
          WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        )
      } else {
        @Suppress("DEPRECATION")
        activity.window.clearFlags(
          WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        )
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("InvasiveAlarm")

    OnActivityEntersForeground {
      val activity = appContext.currentActivity
      syncLockScreenFlags(activity, activity?.intent)
    }

    OnNewIntent { intent ->
      val activity = appContext.currentActivity
      syncLockScreenFlags(activity, intent)
    }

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
      val context = appContext.reactContext
      AlarmAlertController.stop(context)
      val activity = appContext.currentActivity
      activity?.runOnUiThread {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
          activity.setShowWhenLocked(false)
          activity.setTurnScreenOn(false)
        }
        @Suppress("DEPRECATION")
        activity.window.clearFlags(
          WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        )
      }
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

    AsyncFunction("requestNotificationSettings") {
      val activity = appContext.currentActivity ?: return@AsyncFunction null
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
          putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
        }
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
          data = Uri.parse("package:${activity.packageName}")
        }
      }
      activity.startActivity(intent)
      null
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

    AsyncFunction("triggerTestNotification") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
        return@AsyncFunction false
      }
      AlarmReceiver.showReminderNotification(
        context,
        "test_notif",
        "Recordatorio activo",
        "Las notificaciones de Testigo están funcionando correctamente.",
        0
      )
      true
    }

    AsyncFunction("triggerTestFullScreenAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      AlarmScheduler.scheduleTestFullScreen(context, 3000L)
      true
    }

    AsyncFunction("updateWidgetData") { snapshotJson: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      TestigoWidgetProvider.saveSnapshotAndRefresh(context, snapshotJson)
      true
    }
  }
}
