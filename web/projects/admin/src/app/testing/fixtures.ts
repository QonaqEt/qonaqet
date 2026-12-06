import type { AdminVerificationDto, CategoryDto } from '@qonaqet/api-client';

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
