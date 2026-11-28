import '../../../../core/network/api_client.dart';
import '../../../../core/network/json.dart';
import '../../domain/entities/payment.dart';
import '../../domain/repositories/payment_repository.dart';

final class ApiPaymentRepository implements PaymentRepository {
  ApiPaymentRepository(this._api);

  final ApiClient _api;

  @override
  Future<Payment> get(String id) async {
    final j = asJson(await _api.get('payments/${Uri.encodeComponent(id)}'));
    return Payment(
      id: j.str('id'),
      status: j.enumValue('status', PaymentStatus.values, PaymentStatus.pending),
      amountQepik: j.intOrNull('amountQepik') ?? 0,
      referenceId: j.strOrNull('referenceId') ?? '',
    );
  }
}
