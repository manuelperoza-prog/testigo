package expo.modules.invasivealarm

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class OverlayService : Service() {
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    AlarmReceiver.ensureChannels(this)
    val logId = intent?.getStringExtra("logId") ?: ""
    val title = intent?.getStringExtra("title") ?: "Hábito"
    val groupName = intent?.getStringExtra("groupName") ?: "Testigo"

    val notif = NotificationCompat.Builder(this, AlarmReceiver.CHANNEL_CRITICAL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("ALARMA T+120M · $title")
      .setContentText("Abriendo pantalla de evidencia...")
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .build()

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(9901, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
      } else {
        startForeground(9901, notif)
      }
    } catch (_: Exception) {}

    val deepLink = Uri.parse(
      "testigo://alarm-takeover?logId=${Uri.encode(logId)}&title=${Uri.encode(title)}&groupName=${Uri.encode(groupName)}"
    )
    val openIntent = Intent(Intent.ACTION_VIEW, deepLink).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    try {
      startActivity(openIntent)
    } catch (_: Exception) {}

    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf(startId)
    return START_NOT_STICKY
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
