package expo.modules.invasivealarm

import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import java.lang.ref.WeakReference

object AlarmAlertController {
  private var ringtone: Ringtone? = null
  private var vibrator: Vibrator? = null
  private var activeActivityRef: WeakReference<FullScreenAlarmActivity>? = null
  private var activeLogId: String? = null

  fun attachActivity(activity: FullScreenAlarmActivity, logId: String) {
    activeActivityRef = WeakReference(activity)
    if (logId.isNotEmpty()) {
      activeLogId = logId
    }
  }

  fun start(context: Context, logId: String) {
    if (logId.isNotEmpty()) {
      activeLogId = logId
    }
    stopMediaOnly()

    try {
      val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      val rt = RingtoneManager.getRingtone(context.applicationContext, alarmUri)
      if (rt != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
          rt.audioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          rt.isLooping = true
        }
        rt.play()
        ringtone = rt
      }
    } catch (_: Exception) {}

    try {
      val vib = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        vm.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      val pattern = longArrayOf(0, 600, 350, 600, 350)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val attrs = VibrationAttributes.Builder()
          .setUsage(VibrationAttributes.USAGE_ALARM)
          .build()
        vib.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        @Suppress("DEPRECATION")
        val audioAttrs = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .build()
        @Suppress("DEPRECATION")
        vib.vibrate(VibrationEffect.createWaveform(pattern, 0), audioAttrs)
      } else {
        @Suppress("DEPRECATION")
        vib.vibrate(pattern, 0)
      }
      vibrator = vib
    } catch (_: Exception) {}
  }

  private fun stopMediaOnly() {
    try { ringtone?.stop() } catch (_: Exception) {}
    ringtone = null
    try { vibrator?.cancel() } catch (_: Exception) {}
    vibrator = null
  }

  fun stop(context: Context?) {
    stopMediaOnly()
    if (context != null && !activeLogId.isNullOrEmpty()) {
      try {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel((activeLogId + "_crit").hashCode())
      } catch (_: Exception) {}
    }
    activeLogId = null
    try {
      val act = activeActivityRef?.get()
      if (act != null && !act.isFinishing) {
        act.finish()
      }
    } catch (_: Exception) {}
    activeActivityRef = null
  }
}
