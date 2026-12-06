import { bakuDate, isExpired } from './time';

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
