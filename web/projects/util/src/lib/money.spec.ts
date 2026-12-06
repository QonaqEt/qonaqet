import { formatQepik } from './money';

describe('formatQepik', () => {
  it('qəpiki manatla göstərir', () => {
    expect(formatQepik(1250)).toBe('12,50 ₼');
    expect(formatQepik(5)).toBe('0,05 ₼');
  });

  it('minlikləri ayırır və mənfi məbləği saxlayır', () => {
    expect(formatQepik(123456789)).toBe('1 234 567,89 ₼');
    expect(formatQepik(-700)).toBe('-7,00 ₼');
  });

  it('kəsr qəpiki rədd edir', () => {
    expect(() => formatQepik(1.5)).toThrow(RangeError);
  });
});
