import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { AdminUserDto, Role } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { formatBakuDay } from '@qonaqet/util';
import { ROLE_LABELS } from '../shared/roles';
import { UsersStore } from './users.store';

/** İstifadəçilər (E18-T03): axtarış, bloklama/açma, silinmişləri göstər və bərpa. */
@Component({
  selector: 'qn-users-page',
  imports: [Button, Pager],
  providers: [UsersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './users-page.html',
  styleUrls: ['../page.css'],
})
export class UsersPage {
  protected readonly store = inject(UsersStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly formatDay = formatBakuDay;

  constructor() {
    void this.store.list.load(1);
  }

  protected roles(roles: Role[]): string {
    return roles.filter((r) => r !== 'User').map((r) => ROLE_LABELS[r]).join(', ') || ROLE_LABELS.User;
  }

  protected name(user: AdminUserDto): string {
    return [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';
  }

  protected status(user: AdminUserDto): string {
    return user.isDeleted ? 'Silinib' : user.isBlocked ? 'Bloklanıb' : 'Aktiv';
  }

  protected search(event: Event): void {
    event.preventDefault();
    void this.store.list.load(1);
  }

  protected setIncludeDeleted(value: boolean): void {
    this.store.includeDeleted.set(value);
    void this.store.list.load(1);
  }

  protected async block(user: AdminUserDto): Promise<void> {
    const reason = await this.confirm.prompt({
      title: 'Hesab bloklansın?',
      message: `${user.email} daxil ola, hədiyyə göndərə və ısmarla ala bilməyəcək; aktiv claim-ləri ləğv olunur.`,
      confirmLabel: 'Blokla',
      danger: true,
      reasonLabel: 'Səbəb',
      reasonHint: 'Audit log-a yazılır.',
    });
    if (reason) await this.store.block(user, reason);
  }
}
