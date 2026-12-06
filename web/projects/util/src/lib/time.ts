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

/** Anı Bakı vaxtı ilə saat:dəqiqə kimi göstərir ("14:05"). */
export function formatBakuTime(instant: string | Date | number): string {
  return new Intl.DateTimeFormat('az', { timeZone: BAKU_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    new Date(instant),
  );
}

/** Anı Bakı vaxtı ilə tarix + saat kimi göstərir ("06.12.2026 14:05"). */
export function formatBakuDateTime(instant: string | Date | number): string {
  return `${formatBakuDay(instant)} ${formatBakuTime(instant)}`;
}

/** Bakı tarixini "dd.MM.yyyy" kimi göstərir. */
export function formatBakuDay(instant: string | Date | number): string {
  const [year, month, day] = bakuDate(new Date(instant)).split('-');
  return `${day}.${month}.${year}`;
}
