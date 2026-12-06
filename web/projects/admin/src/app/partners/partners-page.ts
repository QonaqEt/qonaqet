import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { IntegrationClientDto, IntegrationOwnerType } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik, parseAznToQepik } from '@qonaqet/util';
import { PartnersStore } from './partners.store';

export const SCOPES: { value: string; label: string }[] = [
  { value: 'codes:read', label: 'Kodları yoxlamaq' },
  { value: 'redemptions:write', label: 'Təhvil vermək' },
  { value: 'catalog:write', label: 'Kataloq sinxronu' },
  { value: 'gifts:issue', label: 'Hədiyyə buraxmaq (issuer)' },
  { value: 'gifts:read', label: 'Hədiyyələri oxumaq' },
  { value: 'coupons:validate', label: 'Kuponları yoxlamaq (brend)' },
  { value: 'webhooks', label: 'Webhook-lar' },
];

const OWNER_TYPES: { value: IntegrationOwnerType; label: string }[] = [
  { value: 'Partner', label: 'Partnyor (POS, bank, çatdırılma…)' },
  { value: 'Business', label: 'Biznes' },
];

interface ClientDraft {
  name: string;
  ownerType: IntegrationOwnerType;
  ownerId: string;
  businessIds: string[];
  scopes: string[];
  isSandbox: boolean;
  rateLimit: string;
}

const EMPTY: ClientDraft = { name: '', ownerType: 'Partner', ownerId: '', businessIds: [], scopes: [], isSandbox: true, rateLimit: '120' };

/**
 * Partnyorlar (E18-T05): inteqrasiya client-ləri (secret yalnız bir dəfə göstərilir), secret rotasiyası, ləğv və issuer partnyorların
 * prepaid balansının bank köçürməsi ilə artırılması (təsdiq, Idempotency-Key).
 */
@Component({
  selector: 'qn-partners-page',
  imports: [Button],
  providers: [PartnersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './partners-page.html',
  styleUrls: ['../page.css'],
})
export class PartnersPage {
  protected readonly store = inject(PartnersStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly scopes = SCOPES;
  protected readonly ownerTypes = OWNER_TYPES;
  protected readonly money = formatQepik;
  protected readonly formatDateTime = formatBakuDateTime;

  protected readonly creating = signal(false);
  protected readonly draft = signal<ClientDraft>(EMPTY);
  protected readonly submitted = signal(false);
  protected readonly errors = computed(() => {
    if (!this.submitted()) return {};
    const d = this.draft();
    const e: Partial<Record<'name' | 'ownerId' | 'scopes' | 'rateLimit', string>> = {};
    if (!d.name.trim()) e.name = 'Adı yazın.';
    if (d.ownerType === 'Business' && !d.ownerId) e.ownerId = 'Biznesi seçin.';
    if (!d.scopes.length) e.scopes = 'Ən azı bir icazə seçin.';
    const limit = Number(d.rateLimit);
    if (!Number.isInteger(limit) || limit < 10 || limit > 6000) e.rateLimit = '10–6000 arası tam ədəd.';
    return e;
  });

  protected readonly topUpFor = signal<IntegrationClientDto | null>(null);
  protected readonly topUpAmount = signal('');
  protected readonly topUpReference = signal('');
  protected readonly topUpSubmitted = signal(false);
  protected readonly topUpErrors = computed(() => {
    if (!this.topUpSubmitted()) return {};
    const e: { amount?: string; reference?: string } = {};
    const qepik = parseAznToQepik(this.topUpAmount());
    if (qepik === null || qepik <= 0) e.amount = 'Məbləği AZN ilə yazın.';
    if (!this.topUpReference().trim()) e.reference = 'Bank referansını yazın.';
    return e;
  });

  constructor() {
    void this.store.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected ownerLabel(client: IntegrationClientDto): string {
    if (client.ownerType === 'Business') return this.store.businesses().find((b) => b.id === client.ownerId)?.name ?? 'Biznes';
    return { Partner: 'Partnyor', Corporate: 'Şirkət', Brand: 'Brend', Business: 'Biznes' }[client.ownerType];
  }

  protected startCreate(): void {
    this.draft.set({ ...EMPTY });
    this.submitted.set(false);
    this.creating.set(true);
  }

  protected set<K extends keyof ClientDraft>(key: K, value: ClientDraft[K]): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected toggle(key: 'scopes' | 'businessIds', value: string, on: boolean): void {
    this.draft.update((d) => ({ ...d, [key]: on ? [...d[key], value] : d[key].filter((v) => v !== value) }));
  }

  protected async create(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.keys(this.errors()).length) return;
    const d = this.draft();
    const ok = await this.store.create({
      name: d.name.trim(),
      ownerType: d.ownerType,
      // Partnyorun ayrıca qeydi yoxdur: sahib ID-si client-in öz kimliyi kimi yaradılır.
      ownerId: d.ownerType === 'Business' ? d.ownerId : crypto.randomUUID(),
      businessIds: d.ownerType === 'Business' ? [d.ownerId, ...d.businessIds.filter((id) => id !== d.ownerId)] : d.businessIds,
      scopes: d.scopes,
      isSandbox: d.isSandbox,
      rateLimitPerMinute: Number(d.rateLimit),
    });
    if (ok) this.creating.set(false);
  }

  protected async rotate(client: IntegrationClientDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Yeni secret yaradılsın?',
      message: `${client.name}: yeni secret bir dəfə göstəriləcək. Köhnə secret 24 saat da işləyir, sonra etibarsız olur.`,
      confirmLabel: 'Secret yarat',
    });
    if (ok) await this.store.rotate(client);
  }

  protected async revoke(client: IntegrationClientDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Client ləğv edilsin?',
      message: `${client.name}: token-ləri dərhal işləməz olacaq, webhook-lar dayanacaq. Qeyd silinmir (audit üçün saxlanılır).`,
      confirmLabel: 'Ləğv et',
      danger: true,
    });
    if (ok) await this.store.revoke(client);
  }

  protected setIncludeDeleted(value: boolean): void {
    this.store.includeDeleted.set(value);
    void this.store.load();
  }

  protected async restore(client: IntegrationClientDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Client bərpa edilsin?',
      message: `${client.name} yenidən işləyəcək. Yeni secret yaradılır və bir dəfə göstərilir; köhnə secret işləmir.`,
      confirmLabel: 'Bərpa et',
    });
    if (ok) await this.store.restore(client);
  }

  protected startTopUp(client: IntegrationClientDto): void {
    this.topUpFor.set(client);
    this.topUpAmount.set('');
    this.topUpReference.set('');
    this.topUpSubmitted.set(false);
    this.store.resetTopUp();
  }

  protected editTopUp(field: 'amount' | 'reference', value: string): void {
    (field === 'amount' ? this.topUpAmount : this.topUpReference).set(value);
    this.store.resetTopUp();
  }

  protected async submitTopUp(event: Event): Promise<void> {
    event.preventDefault();
    this.topUpSubmitted.set(true);
    const client = this.topUpFor();
    if (!client || Object.keys(this.topUpErrors()).length) return;
    const qepik = parseAznToQepik(this.topUpAmount())!;
    const ok = await this.confirm.confirm({
      title: 'Balans artırılsın?',
      message: `${client.name} partnyorunun balansına ${this.money(qepik)} əlavə olunacaq. Pul bank hesabına daxil olubsa təsdiqləyin.`,
      confirmLabel: `${this.money(qepik)} əlavə et`,
    });
    if (!ok) return;
    if (await this.store.topUp(client, qepik, this.topUpReference().trim())) this.topUpFor.set(null);
  }
}
