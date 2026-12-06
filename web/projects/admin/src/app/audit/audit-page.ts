import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Button, Pager } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { type AuditFilter, AuditStore, EMPTY_AUDIT_FILTER } from './audit.store';

/** Audit log (E18-T05): filtrlər (obyekt, icraçı, əməliyyat, tarix) və hər yazının məlumatları. */
@Component({
  selector: 'qn-audit-page',
  imports: [Button, Pager],
  providers: [AuditStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './audit-page.html',
  styleUrls: ['../page.css'],
})
export class AuditPage {
  protected readonly store = inject(AuditStore);
  protected readonly draft = signal<AuditFilter>(EMPTY_AUDIT_FILTER);
  protected readonly formatDateTime = formatBakuDateTime;

  constructor() {
    void this.store.list.load(1);
  }

  protected set(key: keyof AuditFilter, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update((f) => ({ ...f, [key]: value }));
  }

  protected entries(data: Record<string, string>): { key: string; value: string }[] {
    return Object.entries(data).map(([key, value]) => ({ key, value }));
  }

  protected apply(event: Event): void {
    event.preventDefault();
    this.store.filter.set(this.draft());
    void this.store.list.load(1);
  }

  protected reset(): void {
    this.draft.set(EMPTY_AUDIT_FILTER);
    this.store.filter.set(EMPTY_AUDIT_FILTER);
    void this.store.list.load(1);
  }
}
