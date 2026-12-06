import type { BusinessReportDayDto, BusinessReportDto } from '@qonaqet/api-client';
import { addDays } from '@qonaqet/util';

export const reportDay = (date: string, over: Partial<BusinessReportDayDto> = {}): BusinessReportDayDto => ({
  date,
  giftsSoldCount: 0,
  giftsSoldQepik: 0,
  redemptionCount: 0,
  redeemedQepik: 0,
  commissionQepik: 0,
  bySource: [],
  ...over,
});

/** `from`-dan `to`-ya hər gün üçün boş sətir; `over` tarixə görə doldurur. */
export const report = (from: string, to: string, over: Record<string, Partial<BusinessReportDayDto>> = {}): BusinessReportDto => {
  const days: BusinessReportDayDto[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(reportDay(d, over[d]));
  return {
    from,
    to,
    giftsSoldCount: days.reduce((s, d) => s + d.giftsSoldCount, 0),
    giftsSoldQepik: days.reduce((s, d) => s + d.giftsSoldQepik, 0),
    redemptionCount: days.reduce((s, d) => s + d.redemptionCount, 0),
    redeemedQepik: days.reduce((s, d) => s + d.redeemedQepik, 0),
    bySource: [
      { source: 'Gift', count: 1, valueQepik: 2000 },
      { source: 'BusinessDaily', count: 1, valueQepik: 0 },
    ],
    creditedQepik: 2000,
    commissionQepik: days.reduce((s, d) => s + d.commissionQepik, 0),
    balanceQepik: 1860,
    days,
    truncated: false,
  };
};
