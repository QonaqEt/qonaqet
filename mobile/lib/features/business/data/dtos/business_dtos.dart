import '../../../../core/network/json.dart';
import '../../domain/entities/business.dart';

abstract final class BusinessDtos {
  static BusinessSummary summary(Json j) => BusinessSummary(
    id: j.str('id'),
    name: j.str('name'),
    slug: j.str('slug'),
    type: j.enumValue('type', BusinessType.values, BusinessType.other),
    address: j.strOrNull('address') ?? '',
    latitude: j.number('latitude'),
    longitude: j.number('longitude'),
    phone: j.strOrNull('phone'),
    logoFileId: j.strOrNull('logoFileId'),
    coverFileId: j.strOrNull('coverFileId'),
    acceptsPool: j.flag('acceptsPool'),
    acceptsNetworkVouchers: j.flag('acceptsNetworkVouchers'),
    voucherMinQepik: j.intOrNull('voucherMinQepik') ?? 0,
    voucherMaxQepik: j.intOrNull('voucherMaxQepik') ?? 0,
    distanceMeters: j.numberOrNull('distanceMeters'),
    workingHours: j.list('workingHours', hours),
  );

  static DailyHours hours(Json j) => DailyHours(
    day: j.intOrNull('day') ?? _day(j.strOrNull('day')),
    opens: j.strOrNull('opens') ?? '',
    closes: j.strOrNull('closes') ?? '',
  );

  static int _day(String? name) => const [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ].indexOf(name ?? '').clamp(0, 6);

  static CatalogItem item(Json j) => CatalogItem(
    id: j.str('id'),
    businessId: j.str('businessId'),
    title: j.str('title'),
    description: j.strOrNull('description'),
    priceQepik: j.integer('priceQepik'),
    imageFileId: j.strOrNull('imageFileId'),
    group: j.strOrNull('group'),
    isGiftable: j.flag('isGiftable'),
  );

  static BusinessPage page(Json j) =>
      BusinessPage(business: summary(j.obj('business')), catalog: j.list('catalog', item));
}
