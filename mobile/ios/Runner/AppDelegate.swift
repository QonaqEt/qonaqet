import CoreLocation
import Flutter
import GoogleMaps
import UIKit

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
