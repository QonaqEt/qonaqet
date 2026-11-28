import 'package:flutter/material.dart';

import '../../platform/screen_brightness.dart';
import 'qr_matrix.dart';

/// Server matrisindən QR (E14-T10): `CustomPainter`, quiet zone ilə, açıq fonda tünd modullar.
/// Göstərildiyi müddətdə ekran parlaqlığı artırılır (kassada skan asan olsun), bağlananda bərpa olunur.
class QrCodeView extends StatefulWidget {
  const QrCodeView({
    required this.matrix,
    this.semanticLabel = 'QR kod',
    this.boostBrightness = true,
    this.brightness,
    super.key,
  });

  final QrMatrix matrix;
  final String semanticLabel;
  final bool boostBrightness;

  /// Testlər üçün; default [ScreenBrightness.instance].
  final ScreenBrightness? brightness;

  @override
  State<QrCodeView> createState() => _QrCodeViewState();
}

class _QrCodeViewState extends State<QrCodeView> {
  ScreenBrightness get _brightness => widget.brightness ?? ScreenBrightness.instance;

  @override
  void initState() {
    super.initState();
    if (widget.boostBrightness) {
      _brightness.boost();
    }
  }

  @override
  void dispose() {
    if (widget.boostBrightness) {
      _brightness.restore();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      label: widget.semanticLabel,
      image: true,
      child: AspectRatio(
        aspectRatio: 1,
        child: CustomPaint(
          painter: QrPainter(widget.matrix, dark: scheme.onSurface, light: scheme.surface),
        ),
      ),
    );
  }
}

/// Modulları piksel sərhədlərinə yuvarlaqlaşdırılmış kvadratlar kimi çəkir (bulanıq kənar və aralıq xətlər olmasın).
class QrPainter extends CustomPainter {
  QrPainter(this.matrix, {required this.dark, required this.light});

  final QrMatrix matrix;
  final Color dark;
  final Color light;

  @override
  void paint(Canvas canvas, Size size) {
    final side = size.shortestSide;
    final modules = matrix.size + 2 * QrMatrix.quietZone;
    final module = (side / modules).floorToDouble().clamp(1.0, double.infinity);
    final drawn = module * modules;
    final origin = Offset(((size.width - drawn) / 2).roundToDouble(), ((size.height - drawn) / 2).roundToDouble());

    canvas.drawRect(origin & Size.square(drawn), Paint()..color = light);
    final path = Path();
    for (var y = 0; y < matrix.size; y++) {
      for (var x = 0; x < matrix.size; x++) {
        if (matrix.isDark(x, y)) {
          path.addRect(Rect.fromLTWH(
            origin.dx + (x + QrMatrix.quietZone) * module,
            origin.dy + (y + QrMatrix.quietZone) * module,
            module,
            module,
          ));
        }
      }
    }
    canvas.drawPath(path, Paint()
      ..color = dark
      ..isAntiAlias = false);
  }

  @override
  bool shouldRepaint(QrPainter old) => old.matrix != matrix || old.dark != dark || old.light != light;
}
