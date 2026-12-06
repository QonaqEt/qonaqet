import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button, Pager } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { GIFT_STATUS, LIVE_STATUSES } from './labels';
import { GiftsStore } from './gifts.store';

/** Hədiyyələr (E18-T03): ID və ya email ilə axtarış, ən yenilər əvvəl. */
@Component({
  selector: 'qn-gifts-page',
  imports: [Button, Pager, RouterLink],
  providers: [GiftsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gifts-page.html',
  styleUrls: ['../page.css'],
})
export class GiftsPage {
  protected readonly store = inject(GiftsStore);
  protected readonly statusLabels = GIFT_STATUS;
  protected readonly live = LIVE_STATUSES;
  protected readonly format = formatBakuDateTime;
  protected readonly money = formatQepik;

  constructor() {
    void this.store.list.load(1);
  }

  protected search(event: Event): void {
    event.preventDefault();
    void this.store.list.load(1);
  }

  protected setIncludeDeleted(value: boolean): void {
    this.store.includeDeleted.set(value);
    void this.store.list.load(1);
  }
}
