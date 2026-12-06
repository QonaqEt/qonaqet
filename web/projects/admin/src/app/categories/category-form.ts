import type {
  CategoryDto,
  CategoryPrivacyLevel,
  CategoryRequest,
  ValidityType,
  VerificationFieldType,
} from '@qonaqet/api-client';
import { parseAznToQepik, qepikToAznInput } from '@qonaqet/util';

/** Formanın redaktə modeli: mətn sahələri olduğu kimi saxlanılır, göndəriləndə `CategoryRequest`-ə çevrilir. */
export interface FieldDraft {
  key: string;
  label: string;
  type: VerificationFieldType;
  required: boolean;
  /** Seçim variantları: hər sətirdə bir. */
  options: string;
}

export interface SubtypeDraft {
  code: string;
  name: string;
}

export interface CategoryDraft {
  code: string;
  name: string;
  description: string;
  color: string;
  sortOrder: string;
  isActive: boolean;
  isOpen: boolean;
  privacyLevel: CategoryPrivacyLevel;
  perDay: string;
  perMonth: string;
  poolAccess: boolean;
  poolSpendPerDay: string;
  requiresFin: boolean;
  minFiles: string;
  maxFiles: string;
  documentHint: string;
  subtypes: SubtypeDraft[];
  fields: FieldDraft[];
  validityType: ValidityType;
  validityMonth: string;
  validityDay: string;
  validityMonths: string;
}

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FIELD_KEY = /^[a-z][a-zA-Z0-9]*$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

export function emptyDraft(color: string): CategoryDraft {
  return {
    code: '',
    name: '',
    description: '',
    color,
    sortOrder: '100',
    isActive: true,
    isOpen: false,
    privacyLevel: 'Public',
    perDay: '1',
    perMonth: '15',
    poolAccess: false,
    poolSpendPerDay: '0',
    requiresFin: true,
    minFiles: '1',
    maxFiles: '3',
    documentHint: '',
    subtypes: [],
    fields: [],
    validityType: 'Months',
    validityMonth: '',
    validityDay: '',
    validityMonths: '12',
  };
}

export function toDraft(category: CategoryDto): CategoryDraft {
  const v = category.verification;
  const validity = v.validity ?? { type: 'None' as ValidityType };
  return {
    code: category.code,
    name: category.name,
    description: category.description ?? '',
    color: category.color,
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
    isOpen: category.isOpen,
    privacyLevel: category.privacyLevel,
    perDay: String(category.limits.perDay),
    perMonth: String(category.limits.perMonth),
    poolAccess: category.limits.poolAccess,
    poolSpendPerDay: qepikToAznInput(category.limits.poolSpendPerDayQepik),
    requiresFin: v.requiresFin,
    minFiles: String(v.minFiles),
    maxFiles: String(v.maxFiles),
    documentHint: v.documentHint ?? '',
    subtypes: (v.subtypes ?? []).map((s) => ({ ...s })),
    fields: (v.fields ?? []).map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, options: (f.options ?? []).join('\n') })),
    validityType: validity.type,
    validityMonth: validity.month != null ? String(validity.month) : '',
    validityDay: validity.day != null ? String(validity.day) : '',
    validityMonths: validity.months != null ? String(validity.months) : '',
  };
}

export const splitOptions = (text: string) =>
  text
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);

const int = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

/** Sahə → xəta mətni. Boş obyekt = forma düzgündür (server qaydaları ilə eyni). */
export function validateDraft(d: CategoryDraft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.name.trim()) e['name'] = 'Ad yazın.';
  else if (d.name.trim().length > 100) e['name'] = 'Ad ən çox 100 simvol ola bilər.';
  if (!SLUG.test(d.code.trim())) e['code'] = 'Kod kiçik latın hərfləri, rəqəm və tiredən ibarət olmalıdır, məsələn "student".';
  if (!COLOR.test(d.color)) e['color'] = 'Rəng seçin.';
  const sort = int(d.sortOrder);
  if (!(sort >= 0 && sort <= 10_000)) e['sortOrder'] = 'Sıra 0 ilə 10 000 arasında tam ədəd olmalıdır.';
  const perDay = int(d.perDay);
  const perMonth = int(d.perMonth);
  if (!(perDay >= 0)) e['perDay'] = 'Tam ədəd yazın.';
  if (!(perMonth >= 0)) e['perMonth'] = 'Tam ədəd yazın.';
  else if (perMonth < perDay) e['perMonth'] = 'Aylıq limit gündəlikdən az ola bilməz.';
  const spend = parseAznToQepik(d.poolSpendPerDay || '0');
  if (spend === null || spend < 0) e['poolSpendPerDay'] = 'Məbləği AZN ilə yazın, məsələn 5 və ya 7.50.';
  else if (!d.poolAccess && spend > 0) e['poolSpendPerDay'] = 'Hovuz xərci yalnız hovuza giriş olduqda.';

  if (!d.isOpen) {
    const min = int(d.minFiles);
    const max = int(d.maxFiles);
    if (!(min >= 0)) e['minFiles'] = 'Tam ədəd yazın.';
    if (!(max >= 0)) e['maxFiles'] = 'Tam ədəd yazın.';
    else if (max < min) e['maxFiles'] = 'Maksimum minimumdan az ola bilməz.';
    const codes = new Set<string>();
    d.subtypes.forEach((s, i) => {
      if (!SLUG.test(s.code.trim())) e[`subtype-${i}-code`] = 'Kod slug olmalıdır, məsələn "qazi".';
      else if (codes.has(s.code.trim())) e[`subtype-${i}-code`] = 'Kod təkrarlanır.';
      codes.add(s.code.trim());
      if (!s.name.trim()) e[`subtype-${i}-name`] = 'Ad yazın.';
    });
    const keys = new Set<string>();
    d.fields.forEach((f, i) => {
      if (!FIELD_KEY.test(f.key.trim())) e[`field-${i}-key`] = 'Açar kiçik hərflə başlayır, yalnız hərf və rəqəm, məsələn "university".';
      else if (keys.has(f.key.trim())) e[`field-${i}-key`] = 'Açar təkrarlanır.';
      keys.add(f.key.trim());
      if (!f.label.trim()) e[`field-${i}-label`] = 'Etiket yazın.';
      if (f.type === 'Select') {
        const options = splitOptions(f.options);
        if (!options.length) e[`field-${i}-options`] = 'Ən azı bir variant yazın (hər sətirdə bir).';
        else if (new Set(options).size !== options.length) e[`field-${i}-options`] = 'Variantlar təkrarlanır.';
      }
    });
    if (d.validityType === 'FixedDate') {
      const month = int(d.validityMonth);
      const day = int(d.validityDay);
      if (!(month >= 1 && month <= 12)) e['validityMonth'] = 'Ay 1–12.';
      if (!(day >= 1 && day <= 31)) e['validityDay'] = 'Gün 1–31.';
    }
    if (d.validityType === 'Months') {
      const months = int(d.validityMonths);
      if (!(months >= 1 && months <= 120)) e['validityMonths'] = 'Ay sayı 1–120.';
    }
  }
  return e;
}

/** Düzgün forma → server sorğusu. Açıq kateqoriyada təsdiq konfiqurasiyası göndərilmir. */
export function toRequest(d: CategoryDraft, iconFileId: string | null): CategoryRequest {
  return {
    code: d.code.trim(),
    name: d.name.trim(),
    description: d.description.trim() || null,
    iconFileId,
    color: d.color,
    sortOrder: int(d.sortOrder),
    isActive: d.isActive,
    isOpen: d.isOpen,
    privacyLevel: d.privacyLevel,
    limits: {
      perDay: int(d.perDay),
      perMonth: int(d.perMonth),
      poolAccess: d.poolAccess,
      poolSpendPerDayQepik: d.poolAccess ? (parseAznToQepik(d.poolSpendPerDay || '0') ?? 0) : 0,
    },
    verification: d.isOpen
      ? null
      : {
          requiresFin: d.requiresFin,
          minFiles: int(d.minFiles),
          maxFiles: int(d.maxFiles),
          documentHint: d.documentHint.trim() || null,
          subtypes: d.subtypes.map((s) => ({ code: s.code.trim(), name: s.name.trim() })),
          fields: d.fields.map((f) => ({
            key: f.key.trim(),
            label: f.label.trim(),
            type: f.type,
            required: f.required,
            options: f.type === 'Select' ? splitOptions(f.options) : null,
          })),
          validity:
            d.validityType === 'FixedDate'
              ? { type: 'FixedDate', month: int(d.validityMonth), day: int(d.validityDay) }
              : d.validityType === 'Months'
                ? { type: 'Months', months: int(d.validityMonths) }
                : { type: 'None' },
        },
  };
}
