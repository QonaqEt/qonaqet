/** Brend rəngləri (tokens.json → `color.brand.*`). */
export type BrandColor = 'nar' | 'saffron' | 'mint' | 'plum' | 'cream' | 'blush';

/** Hədiyyə temaları (tokens.json → `color.theme.*`). */
export type GiftThemeColor =
  | 'birthday'
  | 'love'
  | 'thanks'
  | 'family'
  | 'congrats'
  | 'just-because'
  | 'corporate';

/** `var(--qn-color-brand-nar)` kimi CSS ifadəsi qaytarır. */
export function brandColor(color: BrandColor): string {
  return `var(--qn-color-brand-${color})`;
}

/** Hədiyyə temasının vurğu rəngi. */
export function themeColor(theme: GiftThemeColor): string {
  return `var(--qn-color-theme-${theme})`;
}
