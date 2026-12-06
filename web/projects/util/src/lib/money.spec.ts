import { formatQepik, parseAznToQepik, qepikToAznInput } from './money';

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

describe('parseAznToQepik', () => {
  it.each([
    ['12,5', 1250],
    ['12.50', 1250],
    ['1 250', 125000],
    ['0,05', 5],
    ['7', 700],
    ['3 ₼', 300],
  ])('%s → %d', (text, qepik) => expect(parseAznToQepik(text)).toBe(qepik));

  it.each(['', '-1', '1,234', 'abc', '1.2.3'])('yanlış yazılış %s → null', (text) => expect(parseAznToQepik(text)).toBeNull());

  it('qəpiyi input mətninə qaytarır', () => {
    expect(qepikToAznInput(125000)).toBe('1250,00');
    expect(qepikToAznInput(5)).toBe('0,05');
  });
});
