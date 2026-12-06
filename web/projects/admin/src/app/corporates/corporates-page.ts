import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { CorporateDto } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { CorporatesStore } from './corporates.store';

interface CorporateDraft {
  name: string;
  voen: string;
  contactEmail: string;
  brandColor: string;
}

type Mode = { kind: 'create' } | { kind: 'edit'; corporate: CorporateDto } | { kind: 'assign'; corporate: CorporateDto } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCorporate(d: CorporateDraft): Partial<Record<keyof CorporateDraft, string>> {
  const e: Partial<Record<keyof CorporateDraft, string>> = {};
  if (!d.name.trim()) e.name = 'Şirkətin adını yazın.';
  if (!/^\d{10}$/.test(d.voen.trim())) e.voen = 'VÖEN 10 rəqəmdir.';
  if (!EMAIL.test(d.contactEmail.trim())) e.contactEmail = 'Düzgün email yazın.';
  if (d.brandColor && !/^#[0-9A-Fa-f]{6}$/.test(d.brandColor)) e.brandColor = 'Rəng #RRGGBB formatında olmalıdır.'; // lint-allow-hex
  return e;
}

/** Şirkətlər (E18-T04): korporativ hesablar və onlara bağlı istifadəçilər (CorporateUser rolu). */
@Component({
  selector: 'qn-corporates-page',
  imports: [Button],
  providers: [CorporatesStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './corporates-page.html',
  styleUrls: ['../page.css'],
})
export class CorporatesPage {
  protected readonly store = inject(CorporatesStore);
  protected readonly mode = signal<Mode>(null);
  protected readonly draft = signal<CorporateDraft>({ name: '', voen: '', contactEmail: '', brandColor: '' });
  protected readonly email = signal('');
  protected readonly submitted = signal(false);
  protected readonly errors = computed(() => (this.submitted() ? validateCorporate(this.draft()) : {}));
  protected readonly emailError = computed(() => (this.submitted() && !EMAIL.test(this.email().trim()) ? 'Düzgün email yazın.' : null));

  constructor() {
    void this.store.load();
  }

  protected create(): void {
    this.open({ kind: 'create' }, { name: '', voen: '', contactEmail: '', brandColor: '' });
  }

  protected edit(corporate: CorporateDto): void {
    this.open({ kind: 'edit', corporate }, {
      name: corporate.name,
      voen: corporate.voen,
      contactEmail: corporate.contactEmail,
      brandColor: corporate.brandColor ?? '',
    });
  }

  protected assign(corporate: CorporateDto): void {
    this.email.set('');
    this.open({ kind: 'assign', corporate }, this.draft());
  }

  protected close(): void {
    this.mode.set(null);
  }

  protected set<K extends keyof CorporateDraft>(key: K, value: string): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const mode = this.mode();
    if (!mode || mode.kind === 'assign' || Object.keys(validateCorporate(this.draft())).length) return;
    const d = this.draft();
    const ok = await this.store.save(mode.kind === 'edit' ? mode.corporate.id : null, {
      name: d.name.trim(),
      voen: d.voen.trim(),
      contactEmail: d.contactEmail.trim(),
      brandColor: d.brandColor || null,
      logoFileId: mode.kind === 'edit' ? (mode.corporate.logoFileId ?? null) : null,
    });
    if (ok) this.mode.set(null);
  }

  protected async saveAssign(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    const mode = this.mode();
    if (mode?.kind !== 'assign' || this.emailError()) return;
    if (await this.store.assignUser(mode.corporate, this.email().trim().toLowerCase())) this.mode.set(null);
  }

  private open(mode: Mode, draft: CorporateDraft): void {
    this.mode.set(mode);
    this.draft.set(draft);
    this.submitted.set(false);
    this.store.clearFormError();
  }
}
