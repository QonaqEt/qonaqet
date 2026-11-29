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
