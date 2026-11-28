# QONAQET mobil tətbiqi (Flutter)

Bir tətbiq, iki rejim: istifadəçi və biznes. Arxitektura, paket siyasəti və ekranlar: [CLAUDE.md](../CLAUDE.md) → "Mobile app".

## Quraşdırma

```bash
scripts/ci/install-flutter.sh            # pin olunmuş Flutter SDK (mobile/flutter-version)
(cd design-tokens && npm ci && npm run build)   # Dart theme generasiyası
cd mobile && flutter pub get --enforce-lockfile
```

## Flavor-lar

| Flavor | Giriş nöqtəsi | Android applicationId | iOS bundle id | API (default) |
|---|---|---|---|---|
| `dev` | `lib/main_dev.dart` | `az.qonaqet.app.dev` | `az.qonaqet.app.dev` | `http://10.0.2.2:5080` (emulator → lokal docker-compose) |
| `staging` | `lib/main_staging.dart` | `az.qonaqet.app.staging` | `az.qonaqet.app.staging` | `https://api.staging.qonaqet.az` |
| `prod` | `lib/main_prod.dart` | `az.qonaqet.app` | `az.qonaqet.app` | `https://api.qonaqet.az` |

```bash
flutter run --flavor dev -t lib/main_dev.dart
flutter build apk --debug --flavor dev -t lib/main_dev.dart
flutter build ios --flavor staging -t lib/main_staging.dart   # Xcode sxemləri: dev · staging · prod
```

URL-i dəyişmək (məs. fiziki cihaz): `--dart-define=QONAQET_API_BASE_URL=http://192.168.1.10:5080`,
`--dart-define=QONAQET_PUBLIC_BASE_URL=...`.

## Yoxlamalar (CI ilə eyni)

```bash
flutter analyze --fatal-infos
flutter test
```

## Push (FCM)

Firebase konfiqurasiyası repoda deyil; `--dart-define` ilə verilir (CI/release mühitindən). Verilməsə push sönülüdür,
tətbiqin qalanı işləyir:

```bash
flutter run --flavor dev -t lib/main_dev.dart \
  --dart-define=FIREBASE_PROJECT_ID=… --dart-define=FIREBASE_SENDER_ID=… \
  --dart-define=FIREBASE_API_KEY_ANDROID=… --dart-define=FIREBASE_APP_ID_ANDROID=… \
  --dart-define=FIREBASE_API_KEY_IOS=… --dart-define=FIREBASE_APP_ID_IOS=…
```

iOS-da APNs açarı Firebase layihəsinə yüklənməli və imzalama profilində Push Notifications aktiv olmalıdır.

## Xəritə (Google Maps)

`google_maps_flutter` açarı repoda deyil. Android: `flutter build apk … -PMAPS_API_KEY=…` və ya `MAPS_API_KEY` mühit dəyişəni
(`manifestPlaceholders["mapsApiKey"]`). iOS: Xcode build ayarı `MAPS_API_KEY` → `Info.plist` → `GMSApiKey`.
Açar verilməsə xəritə boş görünür; siyahı rejimi və tətbiqin qalanı işləyir.

Yerləşmə tətbiqin öz kanalı ilə (`az.qonaqet/location`, paket yoxdur); icazə rədd edilsə Bakı mərkəzi götürülür.

## Deep link-lər

`{PublicBaseUrl}/g/:token` → tətbiqdə `/g/:token`. Host-lar və `.well-known` şablonları: [deep-links/](deep-links/README.md).
