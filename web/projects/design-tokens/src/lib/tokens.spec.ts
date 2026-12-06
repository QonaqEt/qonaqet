import { brandColor, themeColor } from './tokens';

describe('design tokens', () => {
  it('brend rəngini CSS dəyişəni kimi qaytarır', () => {
    expect(brandColor('nar')).toBe('var(--qn-color-brand-nar)');
  });

  it('tema rəngini CSS dəyişəni kimi qaytarır', () => {
    expect(themeColor('just-because')).toBe('var(--qn-color-theme-just-because)');
  });
});
