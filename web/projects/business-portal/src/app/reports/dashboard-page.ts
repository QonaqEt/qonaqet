import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import type { BusinessReportDayDto } from '@qonaqet/api-client';
import { Button, Chart, Stat, type ChartPoint } from '@qonaqet/ui';
import { addDays, bakuDate, formatQepik, monthStart, weekStart } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { ReportStore, type DateRange } from './report.store';

interface Period {
  title: string;
  count: number;
  valueQepik: number;
  giftsSold: number;
  commissionQepik: number;
}

/** Bir sorğu ilə bu gün / həftə / ay və son 30 gün: ən erkən başlanğıcdan bu günə. */
export function dashboardRange(today: string): DateRange {
  const from = [addDays(today, -29), weekStart(today), monthStart(today)].sort()[0]!;
  return { from, to: today };
}

function period(title: string, days: readonly BusinessReportDayDto[], from: string): Period {
  const inside = days.filter((d) => d.date >= from);
  return {
    title,
    count: inside.reduce((s, d) => s + d.redemptionCount, 0),
    valueQepik: inside.reduce((s, d) => s + d.redeemedQepik, 0),
    giftsSold: inside.reduce((s, d) => s + d.giftsSoldCount, 0),
    commissionQepik: inside.reduce((s, d) => s + d.commissionQepik, 0),
  };
}

/** Panel (E17-T05): bu gün / həftə / ay göstəriciləri, balans və son 30 günün təhvil dəyəri. Yalnız sahib. */
@Component({
  selector: 'qn-dashboard-page',
  imports: [Button, Chart, Stat],
  providers: [ReportStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Panel</h1>
    @switch (store.state()) {
      @case ('error') {
        <div role="alert" class="state">
          <p>{{ store.error() }}</p>
          <button qnButton type="button" (click)="reload()">Yenidən cəhd et</button>
        </div>
      }
      @case ('ready') {
        @for (p of periods(); track p.title) {
          <section class="period" [attr.aria-label]="p.title">
            <h2>{{ p.title }}</h2>
            <div class="stats">
              <qn-stat label="Təhvillər" [value]="p.count.toString()" [hint]="formatQepik(p.valueQepik)" />
              <qn-stat label="Satılan hədiyyələr" [value]="p.giftsSold.toString()" />
              <qn-stat label="Komissiya" [value]="formatQepik(p.commissionQepik)" />
            </div>
          </section>
        }
        <section class="period" aria-labelledby="balance-title">
          <h2 id="balance-title">Balans</h2>
          <div class="stats">
            <qn-stat label="Ödəniləcək balans" [value]="formatQepik(store.report()!.balanceQepik)" hint="Ledger üzrə, payout-lar çıxılıb" />
          </div>
        </section>
        <section aria-labelledby="chart-title">
          <h2 id="chart-title">Son 30 gün: təhvil dəyəri</h2>
          <qn-chart [points]="chartPoints()" [summary]="chartSummary()" [valueFormatter]="formatQepik" />
        </section>
      }
      @default {
        <p role="status" class="state">Yüklənir…</p>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--qn-space-5);
    }
    h1 {
      margin: 0;
      font-size: var(--qn-font-size-h2);
    }
    h2 {
      margin: 0 0 var(--qn-space-3);
      font-size: var(--qn-font-size-lead);
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
      gap: var(--qn-space-4);
    }
    .state {
      margin: 0;
    }
  `,
})
export class DashboardPage {
  protected readonly store = inject(ReportStore);
  private readonly context = inject(BusinessContext);
  protected readonly formatQepik = formatQepik;
  private readonly today = bakuDate(new Date());

  protected readonly periods = computed(() => {
    const days = this.store.report()?.days ?? [];
    return [
      period('Bu gün', days, this.today),
      period('Bu həftə', days, weekStart(this.today)),
      period('Bu ay', days, monthStart(this.today)),
    ];
  });

  protected readonly chartPoints = computed<ChartPoint[]>(() =>
    (this.store.report()?.days ?? [])
      .filter((d) => d.date > addDays(this.today, -30))
      .map((d) => ({ label: `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}`, value: d.redeemedQepik })),
  );
  protected readonly chartSummary = computed(() => {
    const total = this.chartPoints().reduce((s, p) => s + p.value, 0);
    return `Son 30 gündə günlük təhvil dəyəri, cəmi ${formatQepik(total)}`;
  });

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => this.reload());
    });
  }

  protected reload(): void {
    void this.store.load(dashboardRange(this.today));
  }
}
