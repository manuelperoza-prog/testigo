package expo.modules.invasivealarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

object AlarmScheduler {
  private const val PREFS_NAME = "testigo_alarms_prefs"
  private const val KEY_SCHEDULES = "pending_chains"

  // Offsets in minutes relative to scheduled_at (T)
  private val CHAIN_OFFSETS_MIN = listOf(-15, -5, 0, 30, 60, 90, 120)

  fun scheduleChain(context: Context, payloadJson: JSONObject) {
    AlarmReceiver.ensureChannels(context)

    val logId = payloadJson.getString("logId")
    val habitId = payloadJson.optString("habitId", "")
    val title = payloadJson.optString("title", "Hábito")
    val groupName = payloadJson.optString("groupName", "Testigo")
    val scheduledAtMs = payloadJson.getLong("scheduledAtEpochMs")
    val deadlineAtMs = payloadJson.optLong("deadlineAtEpochMs", scheduledAtMs + 120 * 60_000L)
    val soundEnabled = payloadJson.optBoolean("soundEnabled", true)
    val alreadySnoozed = payloadJson.optBoolean("alreadySnoozed", false)

    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      alarmManager.canScheduleExactAlarms()
    } else {
      true
    }
    val now = System.currentTimeMillis()

    CHAIN_OFFSETS_MIN.forEach { offset ->
      val triggerAt = if (offset == 120) deadlineAtMs else scheduledAtMs + offset * 60_000L
      if (triggerAt <= now) return@forEach

      val intent = Intent(context, AlarmReceiver::class.java).apply {
        action = "expo.modules.invasivealarm.TRIGGER"
        putExtra("logId", logId)
        putExtra("habitId", habitId)
        putExtra("title", title)
        putExtra("groupName", groupName)
        putExtra("offsetMin", offset)
        putExtra("soundEnabled", soundEnabled)
        putExtra("alreadySnoozed", alreadySnoozed)
      }

      val requestCode = (logId + "_" + offset).hashCode()
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      val pendingIntent = PendingIntent.getBroadcast(context, requestCode, intent, flags)

      try {
        if (offset == 120 && canExact) {
          val showIntent = Intent(context, FullScreenAlarmActivity::class.java)
          val showPi = PendingIntent.getActivity(context, requestCode + 1, showIntent, flags)
          alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, showPi), pendingIntent)
        } else if (canExact) {
          alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
        } else {
          alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
        }
      } catch (_: SecurityException) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
      }
    }

    persistSchedule(context, logId, payloadJson)
  }

  fun scheduleTestFullScreen(context: Context, delayMs: Long = 3000L) {
    AlarmReceiver.ensureChannels(context)
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      alarmManager.canScheduleExactAlarms()
    } else {
      true
    }
    val triggerAt = System.currentTimeMillis() + delayMs
    val testLogId = "test_alarm_preview"
    val intent = Intent(context, AlarmReceiver::class.java).apply {
      action = "expo.modules.invasivealarm.TRIGGER"
      putExtra("logId", testLogId)
      putExtra("habitId", "test")
      putExtra("title", "Prueba de alarma T+120")
      putExtra("groupName", "Testigo · Diagnóstico")
      putExtra("offsetMin", 120)
      putExtra("soundEnabled", true)
      putExtra("alreadySnoozed", true)
    }
    val requestCode = (testLogId + "_120").hashCode()
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val pendingIntent = PendingIntent.getBroadcast(context, requestCode, intent, flags)

    try {
      if (canExact) {
        val showIntent = Intent(context, FullScreenAlarmActivity::class.java)
        val showPi = PendingIntent.getActivity(context, requestCode + 1, showIntent, flags)
        alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, showPi), pendingIntent)
      } else {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
      }
    } catch (_: SecurityException) {
      alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
    }
  }

  fun cancelChain(context: Context, logId: String) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE

    CHAIN_OFFSETS_MIN.forEach { offset ->
      val intent = Intent(context, AlarmReceiver::class.java).apply {
        action = "expo.modules.invasivealarm.TRIGGER"
      }
      val requestCode = (logId + "_" + offset).hashCode()
      val pi = PendingIntent.getBroadcast(context, requestCode, intent, flags)
      if (pi != null) {
        alarmManager.cancel(pi)
        pi.cancel()
      }
      nm.cancel(requestCode)
    }
    nm.cancel((logId + "_crit").hashCode())
    removeSchedule(context, logId)
  }

  fun rescheduleAll(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY_SCHEDULES, "{}") ?: "{}"
    val root = JSONObject(raw)
    val keys = root.keys()
    while (keys.hasNext()) {
      val id = keys.next()
      val entry = root.optJSONObject(id) ?: continue
      scheduleChain(context, entry)
    }
  }

  private fun persistSchedule(context: Context, logId: String, payload: JSONObject) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val root = JSONObject(prefs.getString(KEY_SCHEDULES, "{}") ?: "{}")
    root.put(logId, payload)
    prefs.edit().putString(KEY_SCHEDULES, root.toString()).apply()
  }

  private fun removeSchedule(context: Context, logId: String) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val root = JSONObject(prefs.getString(KEY_SCHEDULES, "{}") ?: "{}")
    root.remove(logId)
    prefs.edit().putString(KEY_SCHEDULES, root.toString()).apply()
  }
}
