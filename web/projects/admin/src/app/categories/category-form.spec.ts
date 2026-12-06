import { category } from '../testing/fixtures';
import { emptyDraft, toDraft, toRequest, validateDraft } from './category-form';

describe('category-form', () => {
  it('server kateqoriyası → forma → sorğu dəyişmədən qayıdır', () => {
    const source = category();
    const request = toRequest(toDraft(source), null);
    expect(request.verification).toEqual({ ...source.verification, subtypes: [], fields: [{ ...source.verification.fields![0] }] });
    expect(request.limits).toEqual(source.limits);
    expect(request.code).toBe('student');
  });

  it('açıq kateqoriyada təsdiq konfiqurasiyası göndərilmir, hovuzsuz xərc 0-dır', () => {
    const draft = { ...emptyDraft('#000000'), name: 'Hamı', code: 'everyone', isOpen: true, poolAccess: false }; // lint-allow-hex
    expect(validateDraft(draft)).toEqual({});
    const request = toRequest(draft, null);
    expect(request.verification).toBeNull();
    expect(request.limits.poolSpendPerDayQepik).toBe(0);
  });

  it('sahə konstruktorunun səhvlərini tapır', () => {
    const draft = {
      ...emptyDraft('#000000'), // lint-allow-hex
      name: 'Qazi',
      code: 'Qazi ailəsi',
      perDay: '3',
      perMonth: '2',
      fields: [
        { key: 'University', label: '', type: 'Text' as const, required: true, options: '' },
        { key: 'city', label: 'Şəhər', type: 'Select' as const, required: false, options: '\n' },
        { key: 'city', label: 'Şəhər 2', type: 'Date' as const, required: false, options: '' },
      ],
      subtypes: [{ code: 'qazi', name: 'Qazi' }, { code: 'qazi', name: '' }],
      validityType: 'FixedDate' as const,
      validityMonth: '13',
      validityDay: '0',
    };
    const errors = validateDraft(draft);
    expect(Object.keys(errors).sort()).toEqual(
      ['code', 'field-0-key', 'field-0-label', 'field-1-options', 'field-2-key', 'perMonth', 'subtype-1-code', 'subtype-1-name', 'validityDay', 'validityMonth'].sort(),
    );
  });

  it('seçim variantları sətirlərə bölünür, Months etibarlılığı göndərilir', () => {
    const draft = {
      ...emptyDraft('#000000'), // lint-allow-hex
      name: 'Ehtiyacı olan',
      code: 'in-need',
      fields: [{ key: 'district', label: 'Rayon', type: 'Select' as const, required: true, options: ' Nəsimi \nYasamal\n\n' }],
      validityType: 'Months' as const,
      validityMonths: '6',
    };
    expect(validateDraft(draft)).toEqual({});
    const v = toRequest(draft, 'icon-1').verification!;
    expect(v.fields![0].options).toEqual(['Nəsimi', 'Yasamal']);
    expect(v.validity).toEqual({ type: 'Months', months: 6 });
  });
});
