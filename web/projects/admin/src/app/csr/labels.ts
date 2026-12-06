import type { CampaignStatus } from '@qonaqet/api-client';
import { formatBakuDay } from '@qonaqet/util';

export const CSR_STATUS: Record<CampaignStatus, string> = { Draft: 'Hazırlanır', Active: 'Aktiv', Ended: 'Bitib' };

/** Kampaniyanın günləri: bitmə anı eksklüzivdir, son gün ondan bir an əvvəldir. */
export function campaignPeriod(startsAt: string, endsAt: string): string {
  return `${formatBakuDay(startsAt)} – ${formatBakuDay(new Date(new Date(endsAt).getTime() - 1))}`;
}

export function goalPercent(raised: number, goal: number): number {
  return goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
}
