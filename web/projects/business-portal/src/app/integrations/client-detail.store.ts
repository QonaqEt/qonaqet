import { Injectable, inject, signal } from '@angular/core';
import {
  BusinessIntegrationClientsApi,
  type IntegrationClientDto,
  type PartnerRequestLogItem,
  type WebhookDeliveryDto,
  type WebhookSubscriptionDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import type { PagedList } from '../ledger/ledger.store';
import type { RevealedSecret } from './integrations.store';

export const LOG_PAGE_SIZE = 20;

const empty = <T>(): PagedList<T> => ({ state: 'idle', page: 1, items: [], total: 0, error: null });

/** Bir client-in webhook abunələri, çatdırılma jurnalı (yenidən göndərmə ilə) və partner API sorğu jurnalı. */
@Injectable()
export class ClientDetailStore {
  private readonly api = inject(BusinessIntegrationClientsApi);
  private clientId = '';

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error' | 'missing'>('idle');
  readonly client = signal<IntegrationClientDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly webhooks = signal<WebhookSubscriptionDto[]>([]);
  readonly deliveries = signal<PagedList<WebhookDeliveryDto>>(empty());
  readonly requests = signal<PagedList<PartnerRequestLogItem>>(empty());
  readonly saving = signal(false);
  readonly notice = signal<string | null>(null);
  readonly revealed = signal<RevealedSecret | null>(null);

  async load(clientId: string): Promise<void> {
    this.clientId = clientId;
    this.state.set('loading');
    this.error.set(null);
    try {
      const client = (await firstValueFrom(this.api.list())).find((c) => c.id === clientId) ?? null;
      this.client.set(client);
      if (!client) {
        this.state.set('missing');
        return;
      }
      this.webhooks.set(await firstValueFrom(this.api.listWebhooks({ clientId })));
      this.state.set('ready');
      void this.loadDeliveries();
      void this.loadRequests();
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  async loadDeliveries(page = 1): Promise<void> {
    this.deliveries.update((l) => ({ ...l, state: 'loading', page, error: null }));
    try {
      const result = await firstValueFrom(this.api.deliveries({ clientId: this.clientId, page, pageSize: LOG_PAGE_SIZE }));
      this.deliveries.set({ state: 'ready', page, items: result.items, total: result.total, error: null });
    } catch (error) {
      this.deliveries.update((l) => ({ ...l, state: 'error', error: errorMessage(error) }));
    }
  }

  async loadRequests(page = 1): Promise<void> {
    this.requests.update((l) => ({ ...l, state: 'loading', page, error: null }));
    try {
      const result = await firstValueFrom(this.api.requests({ clientId: this.clientId, page, pageSize: LOG_PAGE_SIZE }));
      this.requests.set({ state: 'ready', page, items: result.items, total: result.total, error: null });
    } catch (error) {
      this.requests.update((l) => ({ ...l, state: 'error', error: errorMessage(error) }));
    }
  }

  /** Abunə; uğurda null, xətada mətn (formanın altında göstərilir). İmza secret-i `revealed`-a düşür. */
  async addWebhook(url: string, eventTypes: string[]): Promise<string | null> {
    this.saving.set(true);
    try {
      const created = await firstValueFrom(this.api.createWebhook({ clientId: this.clientId }, { url, eventTypes }));
      this.webhooks.update((list) => [...list, created.subscription]);
      this.revealed.set({ title: `Webhook əlavə olundu: ${created.subscription.url}`, clientId: this.client()?.clientId ?? '', secret: created.secret });
      return null;
    } catch (error) {
      return errorMessage(error);
    } finally {
      this.saving.set(false);
    }
  }

  async removeWebhook(subscription: WebhookSubscriptionDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.deleteWebhook({ clientId: this.clientId, subscriptionId: subscription.id }));
      this.webhooks.update((list) => list.filter((s) => s.id !== subscription.id));
      this.notice.set(`Webhook silindi: ${subscription.url}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  async redeliver(delivery: WebhookDeliveryDto): Promise<void> {
    this.error.set(null);
    try {
      const queued = await firstValueFrom(this.api.redeliver({ clientId: this.clientId, deliveryId: delivery.deliveryId }));
      this.deliveries.update((l) => ({ ...l, items: l.items.map((d) => (d.deliveryId === delivery.deliveryId ? queued : d)) }));
      this.notice.set(`Yenidən növbəyə qoyuldu: ${delivery.eventType}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
