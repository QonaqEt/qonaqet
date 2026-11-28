import 'dart:convert';

import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/my_verifications.dart';
import '../../domain/entities/verification_submission.dart';
import '../../domain/repositories/verification_repository.dart';
import '../dtos/verification_dtos.dart';

final class ApiVerificationRepository implements VerificationRepository {
  ApiVerificationRepository(this._api);

  final ApiClient _api;

  @override
  Future<MyVerifications> mine() async => VerificationDtos.mine(asJson(await _api.get('verification/me')));

  @override
  Future<VerificationRequest> submit(VerificationSubmission s) async => VerificationDtos.request(
    asJson(
      await _api.post(
        'verification',
        body: MultipartBody(
          fields: {
            'categoryId': s.categoryId,
            'subtype': ?s.subtype,
            if (s.fields.isNotEmpty) 'fields': jsonEncode(s.fields),
            'fin': ?s.fin,
          },
          files: [
            for (final d in s.documents)
              MultipartFilePart(field: 'files', filename: d.name, contentType: d.mimeType, bytes: d.bytes),
          ],
        ),
      ),
    ),
  );
}
