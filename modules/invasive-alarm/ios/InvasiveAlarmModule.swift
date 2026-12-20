import ExpoModulesCore
import UserNotifications
#if canImport(WidgetKit)
import WidgetKit
#endif

public class InvasiveAlarmModule: Module {
  private let offsetsMinutes = [-15, -5, 0, 30, 60, 90, 120]
  private let appGroupId = "group.com.testigo.app"
  private let widgetKey = "testigo_widget_snapshot"

  public func definition() -> ModuleDefinition {
    Name("InvasiveAlarm")

    AsyncFunction("scheduleHabitChain") { (payload: [String: Any]) -> Bool in
      guard
        let logId = payload["logId"] as? String,
        let scheduledMs = payload["scheduledAtEpochMs"] as? Double
      else {
        return false
      }

      let title = (payload["title"] as? String) ?? "Hábito"
      let groupName = (payload["groupName"] as? String) ?? "Testigo"
      let deadlineMs = (payload["deadlineAtEpochMs"] as? Double) ?? (scheduledMs + 120 * 60 * 1000)
      let center = UNUserNotificationCenter.current()
      let nowMs = Date().timeIntervalSince1970 * 1000

      for offset in self.offsetsMinutes {
        let triggerMs = offset == 120 ? deadlineMs : scheduledMs + Double(offset * 60 * 1000)
        if triggerMs <= nowMs { continue }

        let content = UNMutableNotificationContent()
        content.title = offset >= 120 ? "ALARMA T+120M · \(title)" : "Testigo · \(title)"
        if offset < 0 {
          content.body = "Faltan \(-offset) min para \(title) (\(groupName))."
          content.interruptionLevel = .active
        } else if offset == 0 {
          content.body = "Hora exacta de \(title). Sube tu evidencia en Hoy."
          content.interruptionLevel = .timeSensitive
        } else if offset < 120 {
          content.body = "Atrasado +\(offset) min en \(title). Evita el fallo."
          content.interruptionLevel = .timeSensitive
        } else {
          content.body = "Sube evidencia ahora o aplaza 30 min (última advertencia)."
          content.interruptionLevel = .critical
          content.sound = .defaultCritical
        }
        content.userInfo = ["logId": logId, "title": title, "groupName": groupName, "offsetMin": offset]

        let interval = max(1, (triggerMs - nowMs) / 1000)
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        let identifier = "testigo_\(logId)_\(offset)"
        let request = UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
        center.add(request)
      }

      return true
    }

    AsyncFunction("cancelHabitChain") { (logId: String) -> Bool in
      let ids = self.offsetsMinutes.map { "testigo_\(logId)_\($0)" }
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ids)
      return true
    }

    AsyncFunction("dismissActiveAlarm") { () -> Bool in
      UNUserNotificationCenter.current().removeAllDeliveredNotifications()
      return true
    }

    AsyncFunction("checkPermissions") { () -> [String: Bool] in
      let settings = await UNUserNotificationCenter.current().notificationSettings()
      let granted = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
      return [
        "notifications": granted,
        "exactAlarms": granted,
        "fullScreenIntent": granted,
        "overlay": granted,
        "ignoringBatteryOptimizations": true
      ]
    }

    AsyncFunction("requestExactAlarmPermission") { () async in
      _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge, .criticalAlert])
    }

    AsyncFunction("requestFullScreenIntentPermission") { () async in
      _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge, .criticalAlert])
    }

    AsyncFunction("requestOverlayPermission") { () in
      // iOS manages system banners via UNUserNotificationCenter interruption levels
    }

    AsyncFunction("requestBatteryExemption") { () in
      // No battery optimization exemption prompt required on iOS
    }

    AsyncFunction("updateWidgetData") { (snapshotJson: String) -> Bool in
      if let defaults = UserDefaults(suiteName: self.appGroupId) {
        defaults.set(snapshotJson, forKey: self.widgetKey)
      }
      #if canImport(WidgetKit)
      WidgetCenter.shared.reloadAllTimelines()
      #endif
      return true
    }
  }
}
