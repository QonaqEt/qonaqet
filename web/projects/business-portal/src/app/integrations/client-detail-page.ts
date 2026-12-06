import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { WebhookDeliveryDto, WebhookDeliveryStatus, WebhookSubscriptionDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { ClientDetailStore, LOG_PAGE_SIZE } from './client-detail.store';
import { SecretReveal } from './secret-reveal';

/** Webhook hadisə növləri (backend `WebhookEventTypes.All`), biznes üçün adları ilə. */
export const WEBHOOK_EVENTS: readonly { type: string; label: string }[] = [
  { type: 'redemption.created', label: 'Təhvil verildi' },
  { type: 'redemption.reversed', label: 'Təhvil geri alındı' },
  { type: 'catalog.synced', label: 'Menyu sinxronlaşdı' },
  { type: 'payout.created', label: 'Ödəniş edildi' },
  { type: 'gift.created', label: 'Hədiyyə yaradıldı' },
  { type: 'gift.delivered', label: 'Hədiyyə çatdırıldı' },
  { type: 'gift.redeemed', label: 'Hədiyyə istifadə olundu' },
  { type: 'gift.expired', label: 'Hədiyyənin vaxtı bitdi' },
  { type: 'partner.balance.low', label: 'Partnyor balansı azdır' },
];

const STATUS_LABELS: Record<WebhookDeliveryStatus, string> = {
  Pending: 'Növbədə',
  Sending: 'Göndərilir',
  Succeeded: 'Çatdırıldı',
  Retrying: 'Təkrar cəhd gözləyir',
  Failed: 'Uğursuz',
};

type Tab = 'webhooks' | 'deliveries' | 'requests';

/** Client-in webhook abunələri, çatdırılma jurnalı (yenidən göndərmə) və sorğu jurnalı (E17-T08). Yalnız sahib. */
@Component({
  selector: 'qn-client-detail-page',
  imports: [Button, Pager, RouterLink, SecretReveal],
  providers: [ClientDetailStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './client-detail-page.html',
  styleUrls: ['../page.css', './integrations.css'],
})
export class ClientDetailPage {
  /** Route parametri (`withComponentInputBinding`). */
  readonly clientId = input.required<string>();
  protected readonly store = inject(ClientDetailStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly events = WEBHOOK_EVENTS;
  protected readonly pageSize = LOG_PAGE_SIZE;
  protected readonly formatTime = formatBakuDateTime;
  protected readonly statusLabel = (status: WebhookDeliveryStatus) => STATUS_LABELS[status] ?? status;
  protected readonly eventLabel = (type: string) => WEBHOOK_EVENTS.find((e) => e.type === type)?.label ?? type;

  protected readonly tab = signal<Tab>('webhooks');
  protected readonly url = signal('');
  protected readonly eventTypes = signal<string[]>(['redemption.created', 'redemption.reversed']);
  protected readonly webhookError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.clientId();
      untracked(() => void this.store.load(id));
    });
  }

  protected select(tab: Tab, event?: KeyboardEvent): void {
    const order: Tab[] = ['webhooks', 'deliveries', 'requests'];
    let next = tab;
    if (event) {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      next = order[(order.indexOf(tab) + step + order.length) % order.length];
      setTimeout(() => document.getElementById(`tab-${next}`)?.focus());
    }
    this.tab.set(next);
  }

  protected toggleEvent(type: string, on: boolean): void {
    this.eventTypes.update((list) => (on ? [...new Set([...list, type])] : list.filter((t) => t !== type)));
  }

  protected async addWebhook(event: Event): Promise<void> {
    event.preventDefault();
    const url = this.url().trim();
    let error: string | null = null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && !(this.store.client()?.isSandbox && parsed.protocol === 'http:'))
        error = 'URL https:// ilə başlamalıdır (yalnız sandbox client-də http:// olar).';
    } catch {
      error = url ? 'URL düzgün deyil, məsələn https://pos.example.az/qonaqet.' : 'Webhook URL-ini yazın.';
    }
    if (!error && this.eventTypes().length === 0) error = 'Ən azı bir hadisə seçin.';
    this.webhookError.set(error);
    if (error) return;
    this.webhookError.set(await this.store.addWebhook(url, this.eventTypes()));
    if (!this.webhookError()) this.url.set('');
  }

  protected async removeWebhook(subscription: WebhookSubscriptionDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Webhook silinsin?',
      message: `${subscription.url} ünvanına bildirişlər dayanacaq. Lazım olsa yenidən əlavə edə bilərsiniz (yeni imza secret-i ilə).`,
      confirmLabel: 'Sil',
      danger: true,
    });
    if (ok) await this.store.removeWebhook(subscription);
  }

  protected canRedeliver(delivery: WebhookDeliveryDto): boolean {
    return delivery.status !== 'Pending' && delivery.status !== 'Sending';
  }
}
