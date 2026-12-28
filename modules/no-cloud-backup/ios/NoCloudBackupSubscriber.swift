import ExpoModulesCore

/// Kayıtlar ve not fotoğrafları iCloud yedeğine girmesin; gizlilik metni bu sözü veriyor.
/// Android'de aynı işi app.json içindeki allowBackup yapıyor.
public class NoCloudBackupSubscriber: ExpoAppDelegateSubscriber {
  /// expo-sqlite'ın ve lib/noteImages.ts dosyasının klasörleri. Klasör dışarıda kalınca içindekiler de kalır.
  private static let folders = ["SQLite", "note-images"]

  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let files = FileManager.default
    guard let documents = files.urls(for: .documentDirectory, in: .userDomainMask).first else {
      return true
    }
    for name in Self.folders {
      var folder = documents.appendingPathComponent(name, isDirectory: true)
      do {
        // İlk açılışta klasör henüz yok; ilk kayıttan önce oluşturulup işaretlenir.
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
      } catch {
        NSLog("UniMan: %@ iCloud yedeğinden çıkarılamadı: %@", name, error.localizedDescription)
      }
    }
    return true
  }
}
