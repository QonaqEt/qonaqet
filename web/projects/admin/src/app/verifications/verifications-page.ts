import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { VerificationStatus } from '@qonaqet/api-client';
import { Button, Pager } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { STATUS_LABELS } from './labels';
import { PAGE_SIZE, VerificationsStore } from './verifications.store';

/** Təsdiq növbəsi (E18-T02): status və kateqoriya filtri, ən köhnə sorğular əvvəl. */
@Component({
  selector: 'qn-verifications-page',
  imports: [Button, Pager, RouterLink],
  providers: [VerificationsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verifications-page.html',
  styleUrls: ['../page.css'],
})
export class VerificationsPage {
  protected readonly store = inject(VerificationsStore);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = Object.keys(STATUS_LABELS) as VerificationStatus[];
  protected readonly format = formatBakuDateTime;

  constructor() {
    void this.store.loadCategories();
    void this.store.load(1);
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as VerificationStatus | '');
    void this.store.load(1);
  }

  protected setCategory(value: string): void {
    this.store.categoryId.set(value);
    void this.store.load(1);
  }
}
