import { Injectable, inject, signal } from '@angular/core';
import { AdminUsersApi, type AdminUserDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList } from '../shared/paged-list';

/** İstifadəçilər: email/ID axtarışı, silinmişlər, bloklama/açma və silinmiş hesabın bərpası. */
@Injectable()
export class UsersStore {
  private readonly api = inject(AdminUsersApi);

  readonly query = signal('');
  readonly includeDeleted = signal(false);
  readonly list = new PagedList<AdminUserDto>((page, pageSize) =>
    this.api.list({ query: this.query().trim() || undefined, includeDeleted: this.includeDeleted(), page, pageSize }),
  );
  readonly notice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);

  block(user: AdminUserDto, reason: string): Promise<void> {
    return this.run(user, () => firstValueFrom(this.api.block({ id: user.id }, { reason })), 'Bloklandı');
  }

  unblock(user: AdminUserDto): Promise<void> {
    return this.run(user, () => firstValueFrom(this.api.unblock({ id: user.id })), 'Blokdan çıxarıldı');
  }

  async restore(user: AdminUserDto): Promise<void> {
    this.busyId.set(user.id);
    this.actionError.set(null);
    try {
      const restored = await firstValueFrom(this.api.restore({ id: user.id }));
      this.list.replace((u) => u.id === user.id, restored);
      this.notice.set(`Bərpa olundu: ${user.email}`);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }

  /** Blok/açma 204 qaytarır: təzə vəziyyət üçün hesab yenidən oxunur. */
  private async run(user: AdminUserDto, call: () => Promise<unknown>, notice: string): Promise<void> {
    this.busyId.set(user.id);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      await call();
      this.list.replace((u) => u.id === user.id, await firstValueFrom(this.api.get({ id: user.id })));
      this.notice.set(`${notice}: ${user.email}`);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }
}
