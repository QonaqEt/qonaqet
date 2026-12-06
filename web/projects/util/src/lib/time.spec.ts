import { addDays, bakuDate, bakuEndOfDay, daysBetween, formatBakuDateTime, formatBakuDay, formatBakuTime, isExpired, monthStart, weekStart } from './time';

describe('time', () => {
  it('UTC gecə yarısından sonra Bakıda növbəti gündür', () => {
    expect(bakuDate(new Date('2026-12-05T21:30:00Z'))).toBe('2026-12-06');
    expect(bakuDate(new Date('2026-12-05T19:59:00Z'))).toBe('2026-12-05');
  });

  it('bitmə vaxtını müqayisə edir', () => {
    const now = new Date('2026-12-06T08:00:00Z');
    expect(isExpired('2026-12-06T08:00:00Z', now)).toBe(true);
    expect(isExpired('2026-12-06T08:00:01Z', now)).toBe(false);
  });
});

describe('Bakı vaxtı formatı', () => {
  it('UTC anını Bakı saatı ilə göstərir (UTC+4)', () => {
    expect(formatBakuTime('2026-12-06T10:05:00Z')).toBe('14:05');
    expect(formatBakuDay('2026-12-06T21:30:00Z')).toBe('07.12.2026');
    expect(formatBakuDateTime('2026-12-06T10:05:00Z')).toBe('06.12.2026 14:05');
  });
});

describe('təqvim köməkçiləri', () => {
  it('gün, həftə və ay sərhədləri', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // bazar → bazar ertəsi
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(monthStart('2026-12-06')).toBe('2026-12-01');
    expect(daysBetween('2026-12-01', '2026-12-06')).toBe(5);
  });
});

describe('bakuEndOfDay', () => {
  it('Bakı gününün sonunu UTC-yə çevirir', () => {
    expect(bakuEndOfDay('2027-09-30')).toBe('2027-09-30T19:59:59.000Z');
    expect(bakuDate(new Date(bakuEndOfDay('2027-01-01')))).toBe('2027-01-01');
  });

  it('yanlış formatı rədd edir', () => {
    expect(() => bakuEndOfDay('30.09.2027')).toThrow(RangeError);
  });
});
