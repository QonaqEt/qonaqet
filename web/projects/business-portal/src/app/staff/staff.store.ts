import { Injectable, inject, signal } from '@angular/core';
import { BusinessPanelApi, type StaffMemberDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

/** İşçilər: siyahı, email ilə dəvət, çıxarma (rol bağlantısının soft delete-i). Yalnız sahib. */
@Injectable()
export class StaffStore {
  private readonly api = inject(BusinessPanelApi);
  private readonly context = inject(BusinessContext);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly members = signal<StaffMemberDto[]>([]);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly notice = signal<string | null>(null);

  async load(): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.state.set('loading');
    this.error.set(null);
    try {
      this.members.set(sortMembers(await firstValueFrom(this.api.listStaff({ businessId }))));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Dəvət: hesab artıq olmalıdır. Uğurda true; xəta mətni qaytarılır ki, sahənin altında göstərilsin. */
  async invite(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    this.saving.set(true);
    try {
      const member = await firstValueFrom(this.api.addStaff({ businessId: this.context.businessId()! }, { email }));
      this.members.update((list) => sortMembers([...list, member]));
      this.notice.set(`Əlavə olundu: ${member.email}`);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    } finally {
      this.saving.set(false);
    }
  }

  async remove(member: StaffMemberDto): Promise<void> {
    this.error.set(null);
    try {
      await firstValueFrom(this.api.removeStaff({ businessId: this.context.businessId()!, userId: member.userId }));
      this.members.update((list) => list.filter((m) => m.userId !== member.userId));
      this.notice.set(`Çıxarıldı: ${member.email}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}

/** Sahib əvvəldə, sonra qoşulma tarixinə görə. */
function sortMembers(list: StaffMemberDto[]): StaffMemberDto[] {
  return [...list].sort((a, b) => (a.role === b.role ? a.addedAt.localeCompare(b.addedAt) : a.role === 'Owner' ? -1 : 1));
}
