import { Injectable, inject, signal } from '@angular/core';
import {
  AdminBusinessesApi,
  AdminIntegrationClientsApi,
  type BusinessDto,
  type ClientRequest,
  type IntegrationClientDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { newIdempotencyKey } from '../shared/paged-list';

/** Partnyor (inteqrasiya) client-ləri: yaratma, secret rotasiyası, ləğv (soft delete), prepaid balans və bank köçürməsi ilə artım. */
@Injectable()
export class PartnersStore {
  private readonly api = inject(AdminIntegrationClientsApi);
  private readonly businessesApi = inject(AdminBusinessesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly clients = signal<IntegrationClientDto[]>([]);
  readonly balances = signal<Record<string, number>>({});
  readonly businesses = signal<BusinessDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busy = signal(false);
  readonly includeDeleted = signal(false);
  /** Yeni/rotasiya olunmuş secret: yalnız bir dəfə göstərilir, səhifədən çıxanda itir. */
  readonly secret = signal<{ clientId: string; secret: string } | null>(null);
  private topUpKey: string | null = null;

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      const [clients, balances, businesses] = await Promise.all([
        firstValueFrom(this.api.list({ includeDeleted: this.includeDeleted() || undefined })),
        firstValueFrom(this.api.balances()),
        firstValueFrom(this.businessesApi.list({ page: 1, pageSize: 50 })),
      ]);
      this.clients.set(clients);
      this.balances.set(Object.fromEntries(balances.map((b) => [b.clientId, b.balanceQepik])));
      this.businesses.set(businesses.items);
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  create(body: ClientRequest): Promise<boolean> {
    return this.run(async () => {
      const created = await firstValueFrom(this.api.create(body));
      this.clients.update((list) => [created.client, ...list]);
      this.secret.set({ clientId: created.client.clientId, secret: created.clientSecret });
      return `Yaradıldı: ${created.client.name}`;
    });
  }

  rotate(client: IntegrationClientDto): Promise<boolean> {
    return this.run(async () => {
      const rotated = await firstValueFrom(this.api.rotateSecret({ clientId: client.id }));
      this.clients.update((list) => list.map((c) => (c.id === client.id ? rotated.client : c)));
      this.secret.set({ clientId: rotated.client.clientId, secret: rotated.clientSecret });
      return `Yeni secret yaradıldı: ${client.name}. Köhnəsi 24 saat da işləyir.`;
    });
  }

  revoke(client: IntegrationClientDto): Promise<boolean> {
    return this.run(async () => {
      await firstValueFrom(this.api.revoke({ clientId: client.id }));
      this.clients.update((list) =>
        this.includeDeleted() ? list.map((c) => (c.id === client.id ? { ...c, revokedAt: new Date().toISOString() } : c)) : list.filter((c) => c.id !== client.id),
      );
      return `Ləğv edildi: ${client.name}`;
    });
  }

  /** Ləğv edilmiş client-in bərpası: köhnə secret geri gəlmir, yeni secret bir dəfə göstərilir. */
  restore(client: IntegrationClientDto): Promise<boolean> {
    return this.run(async () => {
      const restored = await firstValueFrom(this.api.restore({ clientId: client.id }));
      this.clients.update((list) => list.map((c) => (c.id === client.id ? restored.client : c)));
      this.secret.set({ clientId: restored.client.clientId, secret: restored.clientSecret });
      return `Bərpa edildi: ${client.name}. Köhnə secret işləmir.`;
    });
  }

  resetTopUp(): void {
    this.topUpKey = null;
    this.actionError.set(null);
  }

  topUp(client: IntegrationClientDto, amountQepik: number, bankReference: string): Promise<boolean> {
    this.topUpKey ??= newIdempotencyKey();
    const key = this.topUpKey;
    return this.run(async () => {
      const result = await firstValueFrom(this.api.confirmTopUp({ clientId: client.id }, { amountQepik, bankReference }, { idempotencyKey: key }));
      this.topUpKey = null;
      this.balances.update((b) => ({ ...b, [client.id]: result.balanceQepik }));
      return `Balans artırıldı: ${client.name}`;
    });
  }

  dismissSecret(): void {
    this.secret.set(null);
  }

  private async run(call: () => Promise<string>): Promise<boolean> {
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      this.notice.set(await call());
      return true;
    } catch (error) {
      this.actionError.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
