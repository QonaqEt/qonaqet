import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import type { BusinessDto, BusinessStatus } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDay, formatQepik } from '@qonaqet/util';
import { BUSINESS_STATUS, BUSINESS_TYPE } from './labels';
import { BusinessesStore } from './businesses.store';

/** Bizneslər (E18-T03): müraciətlərin aktivləşdirilməsi, dayandırma, sandbox, soft delete və bərpa. Qalıcı silmə yoxdur. */
@Component({
  selector: 'qn-businesses-page',
  imports: [Button, Pager],
  providers: [BusinessesStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './businesses-page.html',
  styleUrls: ['../page.css'],
})
export class BusinessesPage {
  protected readonly store = inject(BusinessesStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = BUSINESS_STATUS;
  protected readonly typeLabels = BUSINESS_TYPE;
  protected readonly statuses = Object.keys(BUSINESS_STATUS) as BusinessStatus[];
  protected readonly formatDay = formatBakuDay;
  protected readonly money = formatQepik;
  protected readonly expanded = signal<string | null>(null);

  constructor() {
    void this.store.list.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as BusinessStatus | '');
    void this.store.list.load(1);
  }

  protected setIncludeDeleted(value: boolean): void {
    this.store.includeDeleted.set(value);
    void this.store.list.load(1);
  }

  protected toggle(business: BusinessDto): void {
    this.expanded.update((id) => (id === business.id ? null : business.id));
  }

  protected async activate(business: BusinessDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Biznes aktivləşdirilsin?',
      message: `"${business.name}" axtarışda görünəcək, müraciət edən biznes sahibi olacaq.`,
      confirmLabel: 'Aktivləşdir',
    });
    if (ok) await this.store.activate(business);
  }

  protected async suspend(business: BusinessDto): Promise<void> {
    const reason = await this.confirm.prompt({
      title: 'Biznes dayandırılsın?',
      message: `"${business.name}" axtarışdan çıxacaq və kod qəbul edə bilməyəcək. Şəbəkə vauçerləri başqa bizneslərdə işləməyə davam edir.`,
      confirmLabel: 'Dayandır',
      danger: true,
      reasonLabel: 'Səbəb',
      reasonHint: 'Audit log-a yazılır.',
    });
    if (reason) await this.store.suspend(business, reason);
  }

  protected async remove(business: BusinessDto): Promise<void> {
    const reason = await this.confirm.prompt({
      title: 'Biznes silinsin?',
      message: `"${business.name}", kataloqu və üzvlükləri siyahılardan çıxacaq (soft delete). Lazım olsa bərpa etmək olar.`,
      confirmLabel: 'Sil',
      danger: true,
      reasonLabel: 'Səbəb',
    });
    if (reason) await this.store.remove(business, reason);
  }
}
