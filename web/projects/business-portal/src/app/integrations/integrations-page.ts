import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { IntegrationClientDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { BUSINESS_SCOPES, IntegrationsStore } from './integrations.store';
import { SecretReveal } from './secret-reveal';

interface ClientForm {
  name: string;
  businessIds: string[];
  scopes: string[];
  isSandbox: boolean;
}

type FieldErrors = Partial<Record<'name' | 'businesses' | 'scopes', string>>;

/** İnteqrasiyalar (E17-T08): kassa/POS client-ləri — yaratma, secret rotasiyası, ləğv; secret bir dəfə göstərilir. Yalnız sahib. */
@Component({
  selector: 'qn-integrations-page',
  imports: [Button, RouterLink, SecretReveal],
  providers: [IntegrationsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './integrations-page.html',
  styleUrls: ['../page.css', './integrations.css'],
})
export class IntegrationsPage {
  protected readonly store = inject(IntegrationsStore);
  private readonly context = inject(BusinessContext);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly scopes = BUSINESS_SCOPES;
  protected readonly formatTime = formatBakuDateTime;

  /** Sahib olduğu aktiv bizneslər: client yalnız bunlara bağlana bilər. */
  protected readonly ownedBusinesses = computed(() => this.context.businesses().filter((b) => b.role === 'Owner'));
  private readonly businessNames = computed(() => new Map(this.context.businesses().map((b) => [b.businessId, b.name])));

  protected readonly creating = signal(false);
  protected readonly form = signal<ClientForm>({ name: '', businessIds: [], scopes: [], isSandbox: false });
  protected readonly errors = signal<FieldErrors>({});

  constructor() {
    void this.context.load();
    void this.store.load();
    effect(() => {
      const id = this.context.businessId();
      if (id) untracked(() => this.form.update((f) => (f.businessIds.length ? f : { ...f, businessIds: [id] })));
    });
  }

  protected businessLabel(client: IntegrationClientDto): string {
    return client.businessIds.map((id) => this.businessNames().get(id) ?? 'Başqa biznes').join(', ');
  }

  protected scopeLabel(scope: string): string {
    return this.scopes.find((s) => s.scope === scope)?.label ?? scope;
  }

  protected open(): void {
    const id = this.context.businessId();
    this.form.set({ name: '', businessIds: id ? [id] : [], scopes: ['codes:read', 'redemptions:write'], isSandbox: false });
    this.errors.set({});
    this.store.error.set(null);
    this.creating.set(true);
    setTimeout(() => document.getElementById('client-name')?.focus());
  }

  protected toggle(key: 'businessIds' | 'scopes', value: string, on: boolean): void {
    this.form.update((f) => ({ ...f, [key]: on ? [...new Set([...f[key], value])] : f[key].filter((v) => v !== value) }));
  }

  protected setName(name: string): void {
    this.form.update((f) => ({ ...f, name }));
  }

  protected setSandbox(isSandbox: boolean): void {
    this.form.update((f) => ({ ...f, isSandbox }));
  }

  protected validateName(): void {
    this.errors.update((e) => ({ ...e, name: this.validate().name }));
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.values(errors).some(Boolean)) return;
    const f = this.form();
    if (await this.store.create({ name: f.name.trim(), businessIds: f.businessIds, scopes: f.scopes, isSandbox: f.isSandbox })) this.creating.set(false);
  }

  protected async rotate(client: IntegrationClientDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Secret yenilənsin?',
      message: `"${client.name}" üçün yeni secret yaradılacaq. Köhnə secret 24 saat da işləyəcək: bu müddətdə POS sistemində yenisini yazın.`,
      confirmLabel: 'Secret-i yenilə',
    });
    if (ok) await this.store.rotate(client);
  }

  protected async revoke(client: IntegrationClientDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Client ləğv olunsun?',
      message: `"${client.name}" dərhal işləməyəcək: token-ləri və webhook-ları dayanır. Bu geri alınmır; lazım olsa yeni client yaradın.`,
      confirmLabel: 'Ləğv et',
      danger: true,
    });
    if (ok) await this.store.revoke(client);
  }

  private validate(): FieldErrors {
    const f = this.form();
    return {
      name: !f.name.trim() ? 'Ad yazın, məsələn "Kassa POS".' : f.name.trim().length > 120 ? 'Ad ən çox 120 simvol ola bilər.' : undefined,
      businesses: f.businessIds.length === 0 ? 'Ən azı bir biznes seçin.' : undefined,
      scopes: f.scopes.length === 0 ? 'Ən azı bir icazə seçin.' : undefined,
    };
  }
}
