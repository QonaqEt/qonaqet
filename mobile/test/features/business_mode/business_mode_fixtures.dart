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
