import type { LeaderboardPeriodType } from '@qonaqet/api-client';
import { bakuDate } from '@qonaqet/util';

/** Dövr açarı backend-dəki kimi: həftə `2026-W49` (ISO), ay `2026-12`, bütün zamanlar `all`. */
export function currentPeriodKey(type: LeaderboardPeriodType, now: Date): string {
  if (type === 'AllTime') return 'all';
  const [y, m, d] = bakuDate(now).split('-').map(Number);
  if (type === 'Month') return `${y}-${String(m).padStart(2, '0')}`;
  const date = new Date(Date.UTC(y, m - 1, d));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const isoYear = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(isoYear, 0, 1)) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

export function isValidPeriodKey(type: LeaderboardPeriodType, key: string): boolean {
  if (type === 'AllTime') return key === 'all';
  if (type === 'Month') return /^\d{4}-(0[1-9]|1[0-2])$/.test(key);
  return /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(key);
}
