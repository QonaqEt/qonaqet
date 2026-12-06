import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { GiftExpiryAction, GiftKind, GiftScope } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { addDays, bakuDate, formatQepik } from '@qonaqet/util';
import { EXPIRY_ACTION } from './labels';
import { NewOrderStore } from './new-order.store';
import { OrderSteps } from './order-steps';
import { MAX_SCHEDULE_DAYS, MESSAGE_MAX, type OrderTemplate, emptyTemplate, toCreateRequest, unitPriceQepik, validateTemplate } from './order-template';

/** Sifariş sihirbazı, 1-ci addım (E18-T06): hədiyyə şablonu (nə, harada, mesaj, vaxt, müddət bitəndə nə olsun) və brend önizləməsi. */
@Component({
  selector: 'qn-new-order-page',
  imports: [Button, OrderSteps, RouterLink],
  providers: [NewOrderStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './new-order-page.html',
  styleUrls: ['../page.css', './order.css'],
})
export class NewOrderPage {
  protected readonly store = inject(NewOrderStore);
  private readonly router = inject(Router);
  protected readonly today = bakuDate(new Date());
  protected readonly maxDate = addDays(this.today, MAX_SCHEDULE_DAYS);
  protected readonly messageMax = MESSAGE_MAX;
  protected readonly expiryLabels = EXPIRY_ACTION;
  protected readonly expiryActions = Object.keys(EXPIRY_ACTION) as GiftExpiryAction[];
  protected readonly money = formatQepik;

  protected readonly draft = signal<OrderTemplate>(emptyTemplate(this.today));
  protected readonly submitted = signal(false);
  protected readonly business = computed(() => this.store.businesses().find((b) => b.id === this.draft().businessId) ?? null);
  protected readonly errors = computed(() =>
    this.submitted() ? validateTemplate(this.draft(), this.business(), this.store.catalog(), this.today) : {},
  );
  protected readonly unitPrice = computed(() => unitPriceQepik(this.draft(), this.store.catalog()));

  constructor() {
    void this.store.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected set<K extends keyof OrderTemplate>(key: K, value: OrderTemplate[K]): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected setKind(kind: GiftKind): void {
    this.draft.update((d) => ({ ...d, kind, scope: kind === 'Items' ? 'Business' : d.scope, quantities: {} }));
  }

  protected setScope(scope: GiftScope): void {
    this.draft.update((d) => ({ ...d, scope }));
  }

  protected setBusiness(id: string): void {
    this.draft.update((d) => ({ ...d, businessId: id, quantities: {} }));
    void this.store.loadCatalog(id);
  }

  protected setQty(itemId: string, value: string): void {
    const qty = Math.max(0, Math.min(10, Math.trunc(Number(value)) || 0));
    this.draft.update((d) => ({ ...d, quantities: { ...d.quantities, [itemId]: qty } }));
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.keys(this.errors()).length) return;
    const order = await this.store.create(toCreateRequest(this.draft(), this.store.catalog()));
    if (order) await this.router.navigate(['/gift-orders', order.id]);
  }
}
