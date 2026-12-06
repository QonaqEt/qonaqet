import { Injectable, inject, signal } from '@angular/core';
import { AdminCorporatesApi, type CorporateDto, type CorporateRequest } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';

/** Şirkətlər: siyahı, yaratma/redaktə və mövcud istifadəçinin şirkətə bağlanması. */
@Injectable()
export class CorporatesStore {
  private readonly api = inject(AdminCorporatesApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly corporates = signal<CorporateDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly saving = signal(false);

  async load(): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.corporates.set(await firstValueFrom(this.api.list()));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  save(id: string | null, body: CorporateRequest): Promise<boolean> {
    return this.run(async () => {
      const saved = await firstValueFrom(id ? this.api.update({ corporateId: id }, body) : this.api.create(body));
      this.corporates.update((list) => (id ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]));
      return `Saxlanıldı: ${saved.name}`;
    });
  }

  assignUser(corporate: CorporateDto, email: string): Promise<boolean> {
    return this.run(async () => {
      await firstValueFrom(this.api.assignUser({ corporateId: corporate.id }, { email }));
      return `${email} ${corporate.name} şirkətinə bağlandı.`;
    });
  }

  clearFormError(): void {
    this.formError.set(null);
  }

  private async run(call: () => Promise<string>): Promise<boolean> {
    this.saving.set(true);
    this.formError.set(null);
    this.notice.set(null);
    try {
      this.notice.set(await call());
      return true;
    } catch (error) {
      this.formError.set(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
