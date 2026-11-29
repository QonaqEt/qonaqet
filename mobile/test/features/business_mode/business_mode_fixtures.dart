import '../../support/app_harness.dart';

Map<String, Object?> staffBusiness({
  String id = 'b1',
  String name = 'Nar Kafe',
  String? role = 'Staff',
  String status = 'Active',
}) => {
  'businessId': id,
  'name': name,
  'slug': 'nar-kafe-$id',
  'type': 'Cafe',
  'status': status,
  'role': role,
  'logoFileId': null,
};

/// Biznes roluna malik istifadəçi (`GET me`) və `GET business/mine`.
FakeApi businessApi({
  List<Map<String, Object?>>? businesses,
  List<Map<String, Object?>> applications = const [],
  List<String> roles = const ['User', 'BusinessStaff'],
  Map<String, Handler>? routes,
}) => FakeApi({
  'GET me': (_, _) => {'id': 'u1', 'email': 'barista@example.az', 'firstName': 'Rəşad', 'roles': roles},
  'GET business/mine': (_, _) => {'businesses': businesses ?? [staffBusiness()], 'applications': applications},
  'GET business/*/redemptions': (_, _) => dayRedemptions(),
  ...?routes,
});

Map<String, Object?> voucherPreview({int remaining = 5000, String status = 'Opened', int? redeemedNow, String scope = 'Business'}) => {
  'kind': 'Gift',
  'id': 'g1',
  'title': scope == 'Network' ? 'Şəbəkə vauçeri' : 'Vauçer',
  'status': status,
  'amountQepik': remaining,
  'label': 'Hədiyyə',
  'expiresAt': '2027-01-20T19:59:59Z',
  'canRedeem': remaining > 0,
  'redeemedAt': null,
  'gift': {'kind': 'Voucher', 'scope': scope, 'items': <Object>[], 'remainingQepik': remaining, 'redeemedNowQepik': redeemedNow},
  'redemptionId': redeemedNow == null ? null : 'r1',
};

Map<String, Object?> itemsPreview({String status = 'Delivered'}) => {
  'kind': 'Gift',
  'id': 'g2',
  'title': '2 × Latte, 1 × Paxlava',
  'status': status,
  'amountQepik': 1500,
  'label': 'Hədiyyə',
  'expiresAt': '2027-01-20T19:59:59Z',
  'canRedeem': true,
  'gift': {
    'kind': 'Items',
    'scope': 'Business',
    'items': [
      {'catalogItemId': 'latte', 'title': 'Latte', 'unitPriceQepik': 500, 'remainingQty': 2},
      {'catalogItemId': 'baklava', 'title': 'Paxlava', 'unitPriceQepik': 500, 'remainingQty': 1},
    ],
    'remainingQepik': 1500,
  },
};

Map<String, Object?> claimPreview({String status = 'Reserved', bool canRedeem = true, String? redeemedAt}) => {
  'kind': 'Claim',
  'id': 'c1',
  'title': 'Çay',
  'status': status,
  'amountQepik': null,
  'label': 'Qonaq',
  'expiresAt': '2026-11-29T10:30:00Z',
  'canRedeem': canRedeem,
  'redeemedAt': redeemedAt,
};

Map<String, Object?> dayRedemptions({List<Map<String, Object?>> items = const [], bool truncated = false}) {
  final totals = <String, (int, int)>{};
  var count = 0;
  var value = 0;
  for (final i in items) {
    final s = i['source']! as String;
    final n = (i['isReversal'] ?? false) == true ? -1 : 1;
    final v = i['valueQepik']! as int;
    final t = totals[s] ?? (0, 0);
    totals[s] = (t.$1 + n, t.$2 + v);
    count += n;
    value += v;
  }
  return {
    'date': '2026-11-29',
    'count': count,
    'valueQepik': value,
    'totals': [for (final e in totals.entries) {'source': e.key, 'count': e.value.$1, 'valueQepik': e.value.$2}],
    'items': items,
    'truncated': truncated,
  };
}

Map<String, Object?> dayItem(String source, String title, {int value = 0, bool byMe = false, bool reversal = false, String at = '2026-11-29T08:15:00Z'}) => {
  'id': '$source-$title-$at',
  'source': source,
  'title': title,
  'valueQepik': value,
  'isReversal': reversal,
  'byMe': byMe,
  'at': at,
};
