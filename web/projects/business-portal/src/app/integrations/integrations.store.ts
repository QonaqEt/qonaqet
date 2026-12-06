import { Injectable, inject, signal } from '@angular/core';
import { BusinessIntegrationClientsApi, type IntegrationClientDto, type OwnerClientRequest } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Sahibin client-ə verə biləcəyi scope-lar (backend `PartnerScopes.Business`). */
export const BUSINESS_SCOPES: readonly { scope: string; label: string; hint: string }[] = [
  { scope: 'codes:read', label: 'Kodları yoxlamaq', hint: 'Hədiyyə və ısmarlama kodunun tərkibini görmək' },
  { scope: 'redemptions:write', label: 'Təhvil vermək', hint: 'Kassadan təhvil və 15 dəqiqə ərzində geri alma' },
  { scope: 'catalog:write', label: 'Menyu sinxronu', hint: 'Kataloqu POS-dan yükləmək' },
  { scope: 'webhooks', label: 'Webhook-lar', hint: 'Təhvil və digər hadisələr barədə bildiriş almaq' },
];

/** Bir dəfə göstərilən secret: yaradılanda və rotasiyada. Səhifədən çıxanda itir. */
export interface RevealedSecret {
  title: string;
  clientId: string;
  secret: string;
}

/** İnteqrasiya client-ləri: siyahı, yaratma, secret rotasiyası, ləğv (soft delete). Yalnız sahib. */
@Injectable()
export class IntegrationsStore {
  private readonly api = inject(BusinessIntegrationClientsApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly clients = signal<IntegrationClientDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly notice = signal<string | null>(null);
  readonly revealed = signal<RevealedSecret | null>(null);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.clients.set(await firstValueFrom(this.api.list()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Uğurda true; xəta `error`-dadır. Secret `revealed`-a düşür. */
  async create(request: OwnerClientRequest): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await firstValueFrom(this.api.create(request));
      this.clients.update((list) => [created.client, ...list]);
      this.revealed.set({ title: `Client yaradıldı: ${created.client.name}`, clientId: created.client.clientId, secret: created.clientSecret });
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async rotate(client: IntegrationClientDto): Promise<void> {
    this.error.set(null);
    try {
      const rotated = await firstValueFrom(this.api.rotate({ clientId: client.id }));
      this.clients.update((list) => list.map((c) => (c.id === client.id ? rotated.client : c)));
      this.revealed.set({ title: `Yeni secret: ${client.name}`, clientId: rotated.client.clientId, secret: rotated.clientSecret });
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  async revoke(client: IntegrationClientDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.revoke({ clientId: client.id }));
      this.clients.update((list) => list.filter((c) => c.id !== client.id));
      this.notice.set(`Ləğv olundu: ${client.name}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
