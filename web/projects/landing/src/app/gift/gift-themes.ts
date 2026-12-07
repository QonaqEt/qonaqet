import { type GiftTheme } from '@qonaqet/api-client';

export interface ThemeView {
  /** Kartın başlığı. */
  label: string;
  /** CSS və şəkil adı: `--qn-color-theme-{slug}`, `/og/gift-{slug}.png`. */
  slug: string;
}

/** Hədiyyə temaları: başlıq, rəng və Open Graph şəkli (CLAUDE.md → hər temanın öz rəngi). */
export const GIFT_THEMES: Record<GiftTheme, ThemeView> = {
  Birthday: { label: 'Ad günün mübarək!', slug: 'birthday' },
  Love: { label: 'Sevgiylə', slug: 'love' },
  Thanks: { label: 'Təşəkkür edirəm!', slug: 'thanks' },
  Family: { label: 'Ailəmə', slug: 'family' },
  Congrats: { label: 'Təbriklər!', slug: 'congrats' },
  JustBecause: { label: 'Sadəcə belə', slug: 'just-because' },
  Corporate: { label: 'Komandamızdan', slug: 'corporate' },
};

export function themeView(theme: GiftTheme | null | undefined): ThemeView {
  return (theme && GIFT_THEMES[theme]) || GIFT_THEMES.JustBecause;
}

/** Temaya görə Open Graph şəkli (sayt kökünə nisbi). */
export function themeOgImage(theme: GiftTheme): string {
  return `/og/gift-${themeView(theme).slug}.png`;
}
