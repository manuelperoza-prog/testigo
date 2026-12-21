package expo.modules.invasivealarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView

class FullScreenAlarmActivity : Activity() {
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
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    setContentView(R.layout.activity_full_screen_alarm)

    val logId = intent.getStringExtra("logId") ?: ""
    val title = intent.getStringExtra("title") ?: "Hábito"
    val groupName = intent.getStringExtra("groupName") ?: "Testigo"
    val soundEnabled = intent.getBooleanExtra("soundEnabled", true)
    val alreadySnoozed = intent.getBooleanExtra("alreadySnoozed", false)

    findViewById<TextView>(R.id.alarm_title)?.text = title
    findViewById<TextView>(R.id.alarm_group)?.text =
      "$groupName · Sube evidencia ahora o tu racha global volverá a 0."

    AlarmAlertController.attachActivity(this, logId)
    if (soundEnabled) {
      AlarmAlertController.start(this, logId)
    }

    findViewById<Button>(R.id.alarm_btn_open)?.setOnClickListener {
      openReactTakeover(logId, title, groupName, alreadySnoozed, dismissKeyguard = true)
    }

    findViewById<Button>(R.id.alarm_btn_dismiss)?.setOnClickListener {
      AlarmAlertController.stop(this)
    }

    // Automatically open React Native alarm-takeover.tsx screen over lockscreen / foreground
    openReactTakeover(logId, title, groupName, alreadySnoozed, dismissKeyguard = false)
  }

  private fun openReactTakeover(
    logId: String,
    title: String,
    groupName: String,
    alreadySnoozed: Boolean,
    dismissKeyguard: Boolean
  ) {
    if (dismissKeyguard && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      try {
        val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
        if (km.isKeyguardLocked) {
          km.requestDismissKeyguard(this, null)
        }
      } catch (_: Exception) {}
    }

    val deepLink = Uri.parse(
      "testigo://alarm-takeover?logId=${Uri.encode(logId)}&title=${Uri.encode(title)}&groupName=${Uri.encode(groupName)}&alreadySnoozed=${alreadySnoozed}"
    )
    val rnIntent = Intent(Intent.ACTION_VIEW, deepLink).apply {
      setPackage(packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
      )
    }
    try {
      startActivity(rnIntent)
    } catch (_: Exception) {}
  }

  fun stopAlertAndFinish() {
    AlarmAlertController.stop(this)
  }

  override fun onDestroy() {
    if (activeInstance === this) activeInstance = null
    super.onDestroy()
  }
}
