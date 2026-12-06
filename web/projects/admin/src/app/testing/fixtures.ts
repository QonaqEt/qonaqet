import type { AdminCorporateOrderDto, AdminGiftDto, AdminPaymentDto, AdminPoolDto, AdminReportDto, AdminUserDto, AdminVerificationDto, BusinessDto, CampaignDto, CategoryDto } from '@qonaqet/api-client';

/** Test məlumatları (yalnız spec fayllarında). */
export function category(over: Partial<CategoryDto> = {}): CategoryDto {
  return {
    id: 'c1',
    code: 'student',
    name: 'Tələbə',
    description: null,
    iconFileId: null,
    color: '#16B89B', // lint-allow-hex (test məlumatı: serverin qaytardığı rəng)
    sortOrder: 20,
    isActive: true,
    isOpen: false,
    privacyLevel: 'Public',
    verification: {
      requiresFin: true,
      minFiles: 1,
      maxFiles: 2,
      documentHint: 'Arayış',
      subtypes: [],
      fields: [{ key: 'university', label: 'Universitet', type: 'Select', required: true, options: ['BDU', 'ADA'] }],
      validity: { type: 'FixedDate', month: 9, day: 30 },
    },
    limits: { perDay: 2, perMonth: 40, poolAccess: true, poolSpendPerDayQepik: 500 },
    isDeleted: false,
    ...over,
  };
}

export function verification(over: Partial<AdminVerificationDto['request']> = {}, rest: Partial<AdminVerificationDto> = {}): AdminVerificationDto {
  return {
    request: {
      id: 'v1',
      categoryId: 'c1',
      categoryCode: 'student',
      categoryName: 'Tələbə',
      subtype: null,
      fields: { university: 'BDU' },
      fileCount: 2,
      status: 'Pending',
      rejectReason: null,
      validUntil: null,
      createdAt: '2026-12-01T08:00:00Z',
      reviewedAt: null,
      ...over,
    },
    userId: 'u1',
    userEmail: 'aysel@mail.az',
    fileIds: ['f1', 'f2'],
    hasFin: true,
    ...rest,
  };
}

export function business(over: Partial<BusinessDto> = {}): BusinessDto {
  return {
    id: 'b1',
    name: 'Çayxana',
    slug: 'cayxana',
    type: 'Cafe',
    voen: '1234567890',
    address: 'Nizami 1',
    latitude: 40.4,
    longitude: 49.8,
    phone: '+994501112233',
    email: 'cay@mail.az',
    iban: null,
    workingHours: [],
    logoFileId: null,
    coverFileId: null,
    acceptsPool: true,
    acceptsNetworkVouchers: false,
    voucherMinQepik: 500,
    voucherMaxQepik: 10000,
    status: 'Pending',
    ownerUserId: 'u9',
    createdAt: '2026-12-01T08:00:00Z',
    activatedAt: null,
    suspendedAt: null,
    isDeleted: false,
    isSandbox: false,
    ...over,
  };
}

export function user(over: Partial<AdminUserDto> = {}): AdminUserDto {
  return {
    id: 'u1',
    email: 'leyla@mail.az',
    firstName: 'Leyla',
    lastName: null,
    roles: ['User'],
    isBlocked: false,
    blockReason: null,
    businessId: null,
    corporateId: null,
    brandId: null,
    verifiedCategoryCount: 0,
    createdAt: '2026-11-01T08:00:00Z',
    isDeleted: false,
    deletedAt: null,
    deleteReason: null,
    ...over,
  };
}

export function gift(over: Partial<AdminGiftDto> = {}): AdminGiftDto {
  return {
    id: 'g1',
    kind: 'Voucher',
    scope: 'Business',
    businessId: 'b1',
    businessName: 'Çayxana',
    items: [],
    amountQepik: 3000,
    remainingQepik: 1000,
    redeemedQepik: 2000,
    refundedQepik: 0,
    refundDueQepik: 0,
    donatedQepik: 0,
    status: 'PartiallyRedeemed',
    theme: 'Family',
    senderDisplay: 'Named',
    senderName: 'Kamal',
    senderUserId: 'u2',
    senderEmail: 'kamal@mail.az',
    corporateOrderId: null,
    partnerClientId: null,
    recipientName: 'Ana',
    recipientEmail: 'ana@mail.az',
    recipientUserId: null,
    paymentId: 'p1',
    createdAt: '2026-12-01T08:00:00Z',
    paidAt: '2026-12-01T08:01:00Z',
    deliverAt: '2026-12-01T08:01:00Z',
    deliveredAt: '2026-12-01T08:02:00Z',
    openedAt: null,
    expiresAt: '2027-01-30T08:02:00Z',
    expiryAction: 'RefundToPayer',
    isSandbox: false,
    isDeleted: false,
    canResendEmail: true,
    canRefund: true,
    ...over,
  };
}

export function corporateOrder(over: Partial<AdminCorporateOrderDto['order']> = {}): AdminCorporateOrderDto {
  return {
    corporateId: 'co1',
    corporateName: 'Kapital',
    order: {
      id: 'o1',
      kind: 'Voucher',
      scope: 'Network',
      businessId: null,
      items: [],
      unitPriceQepik: 2000,
      message: null,
      deliverAt: '2026-12-10T08:00:00Z',
      expiryAction: 'DonateToPool',
      recipientCount: 100,
      totalQepik: 200000,
      paymentMethod: 'BankTransfer',
      paymentId: null,
      bankReference: null,
      status: 'AwaitingPayment',
      sentCount: 0,
      createdAt: '2026-12-01T08:00:00Z',
      paidAt: null,
      completedAt: null,
      ...over,
    },
  };
}

export function pool(over: Partial<AdminPoolDto> = {}): AdminPoolDto {
  return {
    id: 'p1',
    categoryId: 'c1',
    categoryName: 'Tələbələr',
    campaignId: null,
    campaignTitle: null,
    campaignStatus: null,
    balanceQepik: 10000,
    reservedQepik: 2000,
    availableQepik: 8000,
    ledgerQepik: 8000,
    differenceQepik: 0,
    ...over,
  };
}

export function campaign(over: Partial<CampaignDto> = {}): CampaignDto {
  return {
    id: 'k1',
    title: 'Novruz süfrəsi',
    slug: 'novruz-sufresi',
    description: 'Bayram ısmarlaması',
    bannerFileId: null,
    categoryId: 'c1',
    startsAt: '2027-03-14T20:00:00Z',
    endsAt: '2027-03-21T20:00:00Z',
    goalQepik: 500000,
    raisedQepik: 125000,
    rolledOverQepik: 0,
    progressPercent: 25,
    status: 'Draft',
    poolId: null,
    corporateId: null,
    ...over,
  };
}

export function payment(over: Partial<AdminPaymentDto['payment']> = {}, rest: Partial<AdminPaymentDto> = {}): AdminPaymentDto {
  return {
    payment: {
      id: 'pay1', status: 'Paid', purpose: 'Gift', referenceId: 'g1', amountQepik: 2000, refundedQepik: 0,
      createdAt: '2026-12-01T08:00:00Z', paidAt: '2026-12-01T08:01:00Z', ...over,
    },
    provider: 'Payriff', providerOrderId: 'ORD-1', payerUserId: 'u1', refunds: [], ...rest,
  };
}

export function report(over: Partial<AdminReportDto> = {}): AdminReportDto {
  return {
    id: 'r1', reporterUserId: 'u1', reporterEmail: 'leyla@example.az', targetType: 'Business', targetId: 'b1',
    targetName: 'Nar Kafe', reason: 'Kodu qəbul etmədilər', status: 'Open', createdAt: '2026-12-05T10:00:00Z', ...over,
  };
}
