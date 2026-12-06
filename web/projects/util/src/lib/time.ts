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

/** `yyyy-MM-dd` tarixinə gün əlavə edir (təqvim hesabı, saat qurşağından asılı deyil). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Həftənin başlanğıcı (bazar ertəsi). */
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

/** Ayın birinci günü. */
export function monthStart(date: string): string {
  return `${date.slice(0, 8)}01`;
}

/** İki `yyyy-MM-dd` tarixi arasında gün sayı (`to - from`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Bakı günü (`YYYY-MM-DD`) → həmin günün sonu ISO kimi (`…T23:59:59+04:00`). Azərbaycanda 2016-dan yay vaxtı yoxdur, ofset sabitdir.
 * Admin "etibarlıdır: … qədər" kimi tarixləri belə göndərir.
 */
export function bakuEndOfDay(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError(`tarix YYYY-MM-DD olmalıdır: ${date}`);
  return new Date(`${date}T23:59:59+04:00`).toISOString();
}
