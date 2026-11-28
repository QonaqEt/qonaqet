import Flutter
import UIKit

/// Sistem paylaşım pəncərəsi: `UIActivityViewController` — E14-T07.
///
/// Mətn və link bir `String` element kimi verilir: WhatsApp/Telegram bir neçə element gələndə bəzən yalnız birini
/// götürür, tək mətn isə hər yerdə eyni görünür və link önizləməsi yaranır. iPad-də popover ekranın ortasından açılır.
public class ShareSheetPlugin: NSObject, FlutterPlugin {
  public static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "az.qonaqet/share_sheet", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(ShareSheetPlugin(), channel: channel)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "share" else {
      result(FlutterMethodNotImplemented)
      return
    }
    guard let args = call.arguments as? [String: Any], let text = args["text"] as? String, !text.isEmpty else {
      result(FlutterError(code: "invalid_argument", message: "text tələb olunur", details: nil))
      return
    }
    guard let root = Self.topViewController() else {
      result(FlutterError(code: "no_view_controller", message: nil, details: nil))
      return
    }
    let controller = UIActivityViewController(activityItems: [text], applicationActivities: nil)
    if let subject = args["subject"] as? String {
      controller.setValue(subject, forKey: "subject")
    }
    if let popover = controller.popoverPresentationController {
      popover.sourceView = root.view
      popover.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 0, height: 0)
      popover.permittedArrowDirections = []
    }
    root.present(controller, animated: true)
    result(nil)
  }

  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    var top = scenes.flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
    while let presented = top?.presentedViewController {
      top = presented
    }
    return top
  }
}
