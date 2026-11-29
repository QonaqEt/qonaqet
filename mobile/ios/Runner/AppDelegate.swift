import CoreLocation
import Flutter
import GoogleMaps
import UIKit
import UniformTypeIdentifiers

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Google Maps (E15-T02): açar Info.plist → GMSApiKey ($(MAPS_API_KEY) build ayarından); repoda sirr yoxdur.
    if let key = Bundle.main.object(forInfoDictionaryKey: "GMSApiKey") as? String, !key.isEmpty {
      GMSServices.provideAPIKey(key)
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "ScreenBrightnessPlugin") {
      ScreenBrightnessPlugin.register(with: registrar)
    }
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "LocationPlugin") {
      LocationPlugin.register(with: registrar)
    }
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "DocumentPickerPlugin") {
      DocumentPickerPlugin.register(with: registrar)
    }
  }
}

/// QR göstəriləndə ekran parlaqlığı (E14-T10). iOS-da parlaqlıq sistem səviyyəsindədir, ona görə əvvəlki dəyər
/// saxlanılır və tətbiq aktivliyini itirəndə də bərpa olunur, geri qayıdanda yenidən artırılır.
final class ScreenBrightnessPlugin: NSObject, FlutterPlugin {
  private var saved: CGFloat?
  private var boosted = false

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "az.qonaqet/screen_brightness", binaryMessenger: registrar.messenger())
    let instance = ScreenBrightnessPlugin()
    registrar.addMethodCallDelegate(instance, channel: channel)
    let center = NotificationCenter.default
    center.addObserver(instance, selector: #selector(resignActive), name: UIApplication.willResignActiveNotification, object: nil)
    center.addObserver(instance, selector: #selector(becomeActive), name: UIApplication.didBecomeActiveNotification, object: nil)
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "boost":
      boosted = true
      apply()
      result(nil)
    case "restore":
      boosted = false
      putBack()
      result(nil)
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private var screen: UIScreen? {
    (UIApplication.shared.connectedScenes.first { $0.activationState == .foregroundActive } as? UIWindowScene)?.screen
  }

  private func apply() {
    guard let screen else { return }
    if saved == nil { saved = screen.brightness }
    screen.brightness = 1.0
  }

  private func putBack() {
    if let value = saved { screen?.brightness = value }
    saved = nil
  }

  @objc private func resignActive() {
    if boosted { putBack() }
  }

  @objc private func becomeActive() {
    if boosted { apply() }
  }
}

/// Cari yerləşmə (E15): yalnız "istifadə zamanı" icazəsi, bir dəfəlik oxu. Rədd ediləndə Dart tərəfi Bakı mərkəzini götürür.
final class LocationPlugin: NSObject, FlutterPlugin, CLLocationManagerDelegate {
  private let manager = CLLocationManager()
  private var pending: [FlutterResult] = []

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "az.qonaqet/location", binaryMessenger: registrar.messenger())
    let instance = LocationPlugin()
    instance.manager.delegate = instance
    instance.manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    registrar.addMethodCallDelegate(instance, channel: channel)
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "current" else {
      result(FlutterMethodNotImplemented)
      return
    }
    pending.append(result)
    guard pending.count == 1 else { return }
    switch manager.authorizationStatus {
    case .notDetermined:
      manager.requestWhenInUseAuthorization()
    case .authorizedWhenInUse, .authorizedAlways:
      manager.requestLocation()
    default:
      finish(error: "denied")
    }
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    guard !pending.isEmpty else { return }
    switch manager.authorizationStatus {
    case .notDetermined:
      return
    case .authorizedWhenInUse, .authorizedAlways:
      manager.requestLocation()
    default:
      finish(error: "denied")
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let location = locations.last else {
      finish(error: "unavailable")
      return
    }
    let value: [String: Double] = ["latitude": location.coordinate.latitude, "longitude": location.coordinate.longitude]
    let results = pending
    pending.removeAll()
    results.forEach { $0(value) }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    finish(error: "unavailable")
  }

  private func finish(error code: String) {
    let results = pending
    pending.removeAll()
    results.forEach { $0(FlutterError(code: code, message: nil, details: nil)) }
  }
}

/// Təsdiq sənədləri (E15-T08): sistem sənəd seçicisi. Limitdən böyük fayl yaddaşa oxunmur, yalnız ölçüsü qaytarılır.
final class DocumentPickerPlugin: NSObject, FlutterPlugin, UIDocumentPickerDelegate {
  private var pending: FlutterResult?
  private var maxBytes = 0

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "az.qonaqet/documents", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(DocumentPickerPlugin(), channel: channel)
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "pick" else {
      result(FlutterMethodNotImplemented)
      return
    }
    guard pending == nil else {
      result(FlutterError(code: "busy", message: nil, details: nil))
      return
    }
    let args = call.arguments as? [String: Any] ?? [:]
    let mimeTypes = args["mimeTypes"] as? [String] ?? []
    maxBytes = (args["maxBytes"] as? NSNumber)?.intValue ?? 0
    let types = mimeTypes.compactMap { UTType(mimeType: $0) }
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: types.isEmpty ? [.item] : types, asCopy: true)
    picker.allowsMultipleSelection = args["multiple"] as? Bool ?? true
    picker.delegate = self
    guard let root = (UIApplication.shared.connectedScenes.first { $0.activationState == .foregroundActive } as? UIWindowScene)?
      .keyWindow?.rootViewController
    else {
      result(FlutterError(code: "unavailable", message: nil, details: nil))
      return
    }
    pending = result
    var top = root
    while let presented = top.presentedViewController { top = presented }
    top.present(picker, animated: true)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    let limit = maxBytes
    let items: [[String: Any]] = urls.map { url in
      let size = (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? -1
      let mime = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
      var item: [String: Any] = ["name": url.lastPathComponent, "mimeType": mime, "size": size]
      if size >= 0, size <= limit, let data = try? Data(contentsOf: url) {
        item["bytes"] = FlutterStandardTypedData(bytes: data)
      }
      return item
    }
    pending?(items)
    pending = nil
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    pending?([])
    pending = nil
  }
}
