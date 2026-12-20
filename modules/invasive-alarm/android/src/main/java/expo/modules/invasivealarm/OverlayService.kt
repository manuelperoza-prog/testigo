package expo.modules.invasivealarm

import android.app.Service
import android.content.Intent
import android.net.Uri
import android.os.IBinder

class OverlayService : Service() {
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val logId = intent?.getStringExtra("logId") ?: ""
    val title = intent?.getStringExtra("title") ?: "Hábito"
    val groupName = intent?.getStringExtra("groupName") ?: "Testigo"

    val deepLink = Uri.parse(
      "testigo://alarm-takeover?logId=${Uri.encode(logId)}&title=${Uri.encode(title)}&groupName=${Uri.encode(groupName)}"
    )
    val openIntent = Intent(Intent.ACTION_VIEW, deepLink).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    startActivity(openIntent)
    stopSelf(startId)
    return START_NOT_STICKY
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
