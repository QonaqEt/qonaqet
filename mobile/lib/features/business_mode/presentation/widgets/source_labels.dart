import 'package:flutter/material.dart';

import '../../domain/entities/day_redemptions.dart';

String sourceLabel(RedemptionSource source) => switch (source) {
  RedemptionSource.gift => 'Hədiyyələr',
  RedemptionSource.networkVoucher => 'Şəbəkə vauçerləri',
  RedemptionSource.pool => 'Hovuzdan',
  RedemptionSource.remote => 'Uzaqdan ısmarlanan',
  RedemptionSource.businessDaily => 'Gündəlik təklif',
  RedemptionSource.suspended => 'Askıda',
};

IconData sourceIcon(RedemptionSource source) => switch (source) {
  RedemptionSource.gift => Icons.card_giftcard_outlined,
  RedemptionSource.networkVoucher => Icons.hub_outlined,
  RedemptionSource.pool => Icons.savings_outlined,
  RedemptionSource.remote => Icons.volunteer_activism_outlined,
  RedemptionSource.businessDaily => Icons.today_outlined,
  RedemptionSource.suspended => Icons.coffee_outlined,
};
