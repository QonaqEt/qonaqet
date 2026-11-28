import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "ScreenBrightnessPlugin") {
      ScreenBrightnessPlugin.register(with: registrar)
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
