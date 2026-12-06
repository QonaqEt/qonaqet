import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Button } from './button';

/** Server səhifələməsi (`page`/`pageSize` → `{ items, total }`): "Əvvəlki · N / M · Növbəti". */
@Component({
  selector: 'qn-pager',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'navigation', '[attr.aria-label]': 'label()' },
  template: `
    @if (pages() > 1) {
      <button qnButton variant="secondary" type="button" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)">Əvvəlki</button>
      <span class="status" aria-live="polite">Səhifə {{ page() }} / {{ pages() }}</span>
      <button qnButton variant="secondary" type="button" [disabled]="page() >= pages()" (click)="pageChange.emit(page() + 1)">Növbəti</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--qn-space-3);
    }
    .status {
      color: var(--qn-color-text-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Pager {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly label = input('Səhifələr');
  readonly pageChange = output<number>();
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
}
