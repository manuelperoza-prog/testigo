package expo.modules.invasivealarm

import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat

class AlarmReceiver : BroadcastReceiver() {
  companion object {
    const val CHANNEL_REMINDERS = "testigo_reminders"
    const val CHANNEL_CRITICAL = "testigo_critical_alarm"
  }

  override fun onReceive(context: Context, intent: Intent) {
    val logId = intent.getStringExtra("logId") ?: return
    val habitId = intent.getStringExtra("habitId") ?: ""
    val title = intent.getStringExtra("title") ?: "Hábito"
    val groupName = intent.getStringExtra("groupName") ?: "Testigo"
    val offsetMin = intent.getIntExtra("offsetMin", 0)
    val soundEnabled = intent.getBooleanExtra("soundEnabled", true)

    ensureChannels(context)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    if (offsetMin >= 120) {
      val km = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
      val isLocked = km.isKeyguardLocked

      // Launch full-screen Activity over lock screen (or overlay when unlocked if granted)
      val fullScreenIntent = Intent(context, FullScreenAlarmActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        putExtra("logId", logId)
        putExtra("habitId", habitId)
        putExtra("title", title)
        putExtra("groupName", groupName)
        putExtra("soundEnabled", soundEnabled)
      }

      if (!isLocked && Settings.canDrawOverlays(context)) {
        val overlayIntent = Intent(context, OverlayService::class.java).apply {
          putExtra("logId", logId)
          putExtra("title", title)
          putExtra("groupName", groupName)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(overlayIntent)
        } else {
          context.startService(overlayIntent)
        }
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
        .setFullScreenIntent(fsPi, true)
        .setAutoCancel(true)
        .build()

      nm.notify((logId + "_crit").hashCode(), notif)
      return
    }

    val openDeepLink = Intent(
      Intent.ACTION_VIEW,
      Uri.parse("testigo:///(tabs)")
    ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }

    val contentPi = PendingIntent.getActivity(
      context,
      (logId + "_" + offsetMin).hashCode(),
      openDeepLink,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val message = when {
      offsetMin < 0 -> "Faltan ${-offsetMin} min para $title ($groupName)."
      offsetMin == 0 -> "Es hora de: $title. Sube tu evidencia en Hoy."
      else -> "Llevas +$offsetMin min atrasado en $title. Evita el fallo."
    }

    val notif = NotificationCompat.Builder(context, CHANNEL_REMINDERS)
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle("Testigo · $title")
      .setContentText(message)
      .setPriority(if (offsetMin >= 0) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
      .setContentIntent(contentPi)
      .setAutoCancel(true)
      .build()

    nm.notify((logId + "_" + offsetMin).hashCode(), notif)
  }

  private fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val reminders = NotificationChannel(
      CHANNEL_REMINDERS,
      "Recordatorios de hábitos",
      NotificationManager.IMPORTANCE_HIGH
    )
    val critical = NotificationChannel(
      CHANNEL_CRITICAL,
      "Alarmas invasivas T+120m",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      enableVibration(true)
      setBypassDnd(true)
    }

    nm.createNotificationChannel(reminders)
    nm.createNotificationChannel(critical)
  }
}
