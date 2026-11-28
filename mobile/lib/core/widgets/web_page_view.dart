import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// Xarici səhifənin (ödəniş) göstərilməsi DI ilə verilir: tətbiqdə `webview_flutter`, testlərdə fake.
abstract class WebPageRenderer {
  const WebPageRenderer();

  Widget build(BuildContext context, Uri url);
}

class WebViewRenderer extends WebPageRenderer {
  const WebViewRenderer();

  @override
  Widget build(BuildContext context, Uri url) => _WebView(url: url);
}

class _WebView extends StatefulWidget {
  const _WebView({required this.url});

  final Uri url;

  @override
  State<_WebView> createState() => _WebViewState();
}

class _WebViewState extends State<_WebView> {
  late final WebViewController _controller = WebViewController()
    ..setJavaScriptMode(JavaScriptMode.unrestricted)
    ..loadRequest(widget.url);

  @override
  Widget build(BuildContext context) => WebViewWidget(controller: _controller);
}
