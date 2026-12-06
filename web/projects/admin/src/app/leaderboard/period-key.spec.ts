import { currentPeriodKey, isValidPeriodKey } from './period-key';

describe('period key', () => {
  it('Bakı vaxtı ilə ISO həftə, ay və all', () => {
    expect(currentPeriodKey('Week', new Date('2026-12-06T10:00:00Z'))).toBe('2026-W49');
    expect(currentPeriodKey('Week', new Date('2027-01-01T10:00:00Z'))).toBe('2026-W53');
    expect(currentPeriodKey('Month', new Date('2026-11-30T21:00:00Z'))).toBe('2026-12');
    expect(currentPeriodKey('AllTime', new Date())).toBe('all');
  });

  it('format yoxlanışı', () => {
    expect(isValidPeriodKey('Week', '2026-W49')).toBe(true);
    expect(isValidPeriodKey('Week', '2026-W54')).toBe(false);
    expect(isValidPeriodKey('Month', '2026-13')).toBe(false);
    expect(isValidPeriodKey('AllTime', 'all')).toBe(true);
  });
});
