package expo.modules.invasivealarm

import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat

class AlarmReceiver : BroadcastReceiver() {
  companion object {
    const val CHANNEL_REMINDERS = "testigo_reminders"
    const val CHANNEL_CRITICAL = "testigo_critical_alarm"

    fun ensureChannels(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

      val reminders = NotificationChannel(
        CHANNEL_REMINDERS,
        "Recordatorios de hábitos",
        NotificationManager.IMPORTANCE_HIGH
      ).apply {
        enableVibration(true)
        description = "Recordatorios escalados de hábitos desde T-15 hasta T+90 min"
      }

      val alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      val alarmAudioAttrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val critical = NotificationChannel(
        CHANNEL_CRITICAL,
        "Alarmas invasivas T+120m",
        NotificationManager.IMPORTANCE_HIGH
      ).apply {
        enableVibration(true)
        setBypassDnd(true)
        setSound(alarmSound, alarmAudioAttrs)
        description = "Alarma de pantalla completa al alcanzar el límite T+120 min"
      }

      nm.createNotificationChannel(reminders)
      nm.createNotificationChannel(critical)
    }

    fun showReminderNotification(
      context: Context,
      logId: String,
      title: String,
      message: String,
      offsetMin: Int
    ) {
      ensureChannels(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

      val openDeepLink = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("testigo:///(tabs)")
      ).apply {
        setPackage(context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }

      val contentPi = PendingIntent.getActivity(
        context,
        (logId + "_" + offsetMin).hashCode(),
        openDeepLink,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      val notif = NotificationCompat.Builder(context, CHANNEL_REMINDERS)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Testigo · $title")
        .setContentText(message)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setDefaults(NotificationCompat.DEFAULT_ALL)
        .setContentIntent(contentPi)
        .setAutoCancel(true)
        .build()

      try {
        nm.notify((logId + "_" + offsetMin).hashCode(), notif)
      } catch (_: SecurityException) {}
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    val logId = intent.getStringExtra("logId") ?: return
    val habitId = intent.getStringExtra("habitId") ?: ""
    val title = intent.getStringExtra("title") ?: "Hábito"
    val groupName = intent.getStringExtra("groupName") ?: "Testigo"
    val offsetMin = intent.getIntExtra("offsetMin", 0)
    val soundEnabled = intent.getBooleanExtra("soundEnabled", true)
    val alreadySnoozed = intent.getBooleanExtra("alreadySnoozed", false)

    val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    val wakeLock = pm.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "testigo:AlarmReceiverWakeLock"
    )
    try {
      wakeLock.acquire(10_000L)
      ensureChannels(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

      if (offsetMin >= 120) {
        val km = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
        val isLocked = km.isKeyguardLocked

        val fullScreenIntent = Intent(context, FullScreenAlarmActivity::class.java).apply {
          addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK or
              Intent.FLAG_ACTIVITY_CLEAR_TOP or
              Intent.FLAG_ACTIVITY_SINGLE_TOP
          )
          putExtra("logId", logId)
          putExtra("habitId", habitId)
          putExtra("title", title)
          putExtra("groupName", groupName)
          putExtra("soundEnabled", soundEnabled)
          putExtra("alreadySnoozed", alreadySnoozed)
        }

        val fsPi = PendingIntent.getActivity(
          context,
          (logId + "_fs").hashCode(),
          fullScreenIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(context, CHANNEL_CRITICAL)
          .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
          .setContentTitle("ALARMA T+120M · $title")
          .setContentText("Sube evidencia ahora o aplaza 30 min (última advertencia).")
          .setPriority(NotificationCompat.PRIORITY_MAX)
          .setCategory(NotificationCompat.CATEGORY_ALARM)
          .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
          .setContentIntent(fsPi)
          .setFullScreenIntent(fsPi, true)
          .setOngoing(true)
          .setAutoCancel(true)
          .build()

        try {
          nm.notify((logId + "_crit").hashCode(), notif)
        } catch (_: SecurityException) {}

        // If unlocked & SYSTEM_ALERT_WINDOW is granted (or BAL exempted via setAlarmClock),
        // launch FullScreenAlarmActivity directly without crashing foreground service.
        if (!isLocked && Settings.canDrawOverlays(context)) {
          try {
            context.startActivity(fullScreenIntent)
          } catch (_: Exception) {}
        }
        return
      }

      val message = when {
        offsetMin < 0 -> "Faltan ${-offsetMin} min para $title ($groupName)."
        offsetMin == 0 -> "Es hora de: $title. Sube tu evidencia en Hoy."
        else -> "Llevas +$offsetMin min atrasado en $title. Evita el fallo."
      }

      showReminderNotification(context, logId, title, message, offsetMin)
    } finally {
      if (wakeLock.isHeld) {
        try { wakeLock.release() } catch (_: Exception) {}
      }
    }
  }
}
