import { GIFT_THEMES, themeOgImage, themeView } from './gift-themes';

describe('gift themes', () => {
  it('hər temanın başlığı və şəkli var', () => {
    for (const theme of Object.keys(GIFT_THEMES) as (keyof typeof GIFT_THEMES)[]) {
      expect(themeView(theme).label.length).toBeGreaterThan(0);
      expect(themeOgImage(theme)).toMatch(/^\/og\/gift-[a-z-]+\.png$/);
    }
    expect(themeOgImage('JustBecause')).toBe('/og/gift-just-because.png');
  });

  it('naməlum tema "Sadəcə belə" olur', () => {
    expect(themeView(null).slug).toBe('just-because');
  });
});
