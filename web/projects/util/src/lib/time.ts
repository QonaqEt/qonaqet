/** Biznes günləri Asia/Baku saat qurşağındadır (CLAUDE.md → Domain model). */
export const BAKU_TIME_ZONE = 'Asia/Baku';

/** UTC anını Bakı tarixinə (`yyyy-MM-dd`) çevirir. */
export function bakuDate(instant: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BAKU_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Bitmə məntiqidir: `expiresAt` indi və ya keçmişdədirsə true. */
export function isExpired(expiresAt: string | Date, now: Date = new Date()): boolean {
  return new Date(expiresAt).getTime() <= now.getTime();
}
