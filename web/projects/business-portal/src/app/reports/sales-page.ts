import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import type { RedemptionSource } from '@qonaqet/api-client';
import { Button, Stat } from '@qonaqet/ui';
import { bakuDate, daysBetween, formatBakuDay, formatQepik, monthStart } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { SOURCE_LABELS } from '../redemption-sources';
import { MAX_RANGE_DAYS, ReportStore, type DateRange } from './report.store';

const SOURCES = Object.keys(SOURCE_LABELS) as RedemptionSource[];

/** Satışlar və təhvillər (E17-T05): tarix filtri, satılan hədiyyələr, mənbəyə görə təhvillər, komissiya, günlük cədvəl, CSV. Yalnız sahib. */
@Component({
  selector: 'qn-sales-page',
  imports: [Button, Stat],
  providers: [ReportStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sales-page.html',
  styleUrl: './reports.css',
})
export class SalesPage {
  protected readonly store = inject(ReportStore);
  private readonly context = inject(BusinessContext);
  protected readonly formatQepik = formatQepik;
  protected readonly formatDay = (date: string) => formatBakuDay(`${date}T12:00:00+04:00`);
  protected readonly sourceLabel = (source: RedemptionSource) => SOURCE_LABELS[source];

  private readonly today = bakuDate(new Date());
  protected readonly maxDate = this.today;
  /** Tətbiq olunmuş aralıq; forma göndəriləndə dəyişir. */
  protected readonly range = signal<DateRange>({ from: monthStart(this.today), to: this.today });
  protected readonly rangeError = signal<string | null>(null);

  protected readonly sources = computed(() => {
    const totals = this.store.report()?.bySource ?? [];
    return SOURCES.map((source) => totals.find((t) => t.source === source) ?? { source, count: 0, valueQepik: 0 });
  });
  protected readonly days = computed(() => [...(this.store.report()?.days ?? [])].reverse());

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => this.reload());
    });
  }

  protected apply(event: Event, from: string, to: string): void {
    event.preventDefault();
    if (!from || !to || to < from) {
      this.rangeError.set('Başlanğıc tarixi son tarixdən əvvəl olmalıdır.');
      return;
    }
    if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
      this.rangeError.set(`Aralıq ən çox ${MAX_RANGE_DAYS} gün ola bilər.`);
      return;
    }
    this.rangeError.set(null);
    this.range.set({ from, to });
    this.reload();
  }

  protected reload(): void {
    void this.store.load(this.range());
  }

  protected exportCsv(): void {
    void this.store.exportCsv(this.range());
  }
}
