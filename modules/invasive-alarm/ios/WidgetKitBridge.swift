import Foundation

/// Shared Codable snapshot written by `InvasiveAlarmModule` into App Group UserDefaults
/// (`group.com.testigo.app` -> `testigo_widget_snapshot`) and read by the WidgetKit Extension.
public struct TestigoWidgetSnapshot: Codable {
  public let label: String
  public let done: Int
  public let total: Int
  public let pct: Int
  public let overdueCount: Int
  public let nextTitle: String
  public let nextMeta: String
  public let darkMode: Bool
  public let updatedAtIso: String

  public static func loadFromAppGroup(
    appGroupId: String = "group.com.testigo.app",
    key: String = "testigo_widget_snapshot"
  ) -> TestigoWidgetSnapshot? {
    guard
      let defaults = UserDefaults(suiteName: appGroupId),
      let raw = defaults.string(forKey: key),
      let data = raw.data(using: .utf8)
    else {
      return nil
    }
    return try? JSONDecoder().decode(TestigoWidgetSnapshot.self, from: data)
  }
}
