import 'package:flutter/services.dart';

/// QR göstəriləndə ekran parlaqlığını artırır və sonra bərpa edir (E14-T10). Native tərəf tətbiqin öz kodudur
/// (Android `MainActivity`, iOS `AppDelegate`) — paket yoxdur. Bir neçə QR eyni anda açıq ola bilər, ona görə
/// sayğacla işləyir: sonuncu bağlananda bərpa olunur.
class ScreenBrightness {
  ScreenBrightness([MethodChannel? channel]) : _channel = channel ?? defaultChannel;

  static const defaultChannel = MethodChannel('az.qonaqet/screen_brightness');
  static final ScreenBrightness instance = ScreenBrightness();

  final MethodChannel _channel;
  int _holders = 0;

  Future<void> boost() async {
    if (_holders++ == 0) {
      await _call('boost');
    }
  }

  Future<void> restore() async {
    if (_holders == 0) {
      return;
    }
    if (--_holders == 0) {
      await _call('restore');
    }
  }

  Future<void> _call(String method) async {
    try {
      await _channel.invokeMethod<void>(method);
    } on MissingPluginException {
      // Testlər / dəstəklənməyən platforma: parlaqlıq dəyişmir, QR yenə göstərilir.
    } on PlatformException {
      // Eyni səbəb.
    }
  }
}
