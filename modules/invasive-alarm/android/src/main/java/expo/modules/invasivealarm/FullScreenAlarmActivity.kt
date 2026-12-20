package expo.modules.invasivealarm

import android.app.Activity
import android.content.Intent
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.WindowManager

class FullScreenAlarmActivity : Activity() {
  private var ringtone: Ringtone? = null
  private var vibrator: Vibrator? = null

  companion object {
    var activeInstance: FullScreenAlarmActivity? = null
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    activeInstance = this

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
          WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      )
    }

    val logId = intent.getStringExtra("logId") ?: ""
    val title = intent.getStringExtra("title") ?: "Hábito"
    val groupName = intent.getStringExtra("groupName") ?: "Testigo"
    val soundEnabled = intent.getBooleanExtra("soundEnabled", true)

    if (soundEnabled) {
      startLoopingAlert()
    }

    // Deep-link straight into React Native alarm-takeover.tsx screen
    val deepLink = Uri.parse(
      "testigo://alarm-takeover?logId=${Uri.encode(logId)}&title=${Uri.encode(title)}&groupName=${Uri.encode(groupName)}"
    )
    val rnIntent = Intent(Intent.ACTION_VIEW, deepLink).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    startActivity(rnIntent)
  }

  private fun startLoopingAlert() {
    try {
      val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      ringtone = RingtoneManager.getRingtone(applicationContext, alarmUri)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        ringtone?.isLooping = true
      }
      ringtone?.play()
    } catch (_: Exception) {}

    try {
      @Suppress("DEPRECATION")
      vibrator = getSystemService(VIBRATOR_SERVICE) as Vibrator
      val pattern = longArrayOf(0, 600, 400, 600, 400)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
      } else {
        @Suppress("DEPRECATION")
        vibrator?.vibrate(pattern, 0)
      }
    } catch (_: Exception) {}
  }

  fun stopAlertAndFinish() {
    try { ringtone?.stop() } catch (_: Exception) {}
    try { vibrator?.cancel() } catch (_: Exception) {}
    finish()
  }

  override fun onDestroy() {
    try { ringtone?.stop() } catch (_: Exception) {}
    try { vibrator?.cancel() } catch (_: Exception) {}
    if (activeInstance === this) activeInstance = null
    super.onDestroy()
  }
}
