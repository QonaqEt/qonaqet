import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import type { StaffMemberDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDay } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { StaffStore } from './staff.store';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** İşçilər (E17-T07): siyahı, email ilə dəvət, çıxarma (təsdiqlə). Yalnız sahib. */
@Component({
  selector: 'qn-staff-page',
  imports: [Button],
  providers: [StaffStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-page.html',
  styleUrls: ['../page.css', './staff-page.css'],
})
export class StaffPage {
  protected readonly store = inject(StaffStore);
  private readonly context = inject(BusinessContext);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly formatDay = formatBakuDay;

  protected readonly email = signal('');
  protected readonly emailError = signal<string | null>(null);

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => void this.store.load());
    });
  }

  protected name(member: StaffMemberDto): string {
    return [member.firstName, member.lastName].filter(Boolean).join(' ') || '—';
  }

  protected validateEmail(): boolean {
    const value = this.email().trim();
    this.emailError.set(!value ? 'Email yazın.' : !EMAIL.test(value) ? 'Email düzgün deyil, məsələn ad@mail.az.' : null);
    return !this.emailError();
  }

  protected async invite(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.validateEmail()) return;
    const result = await this.store.invite(this.email().trim().toLowerCase());
    if (result.ok) this.email.set('');
    else this.emailError.set(result.error);
  }

  protected async remove(member: StaffMemberDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'İşçi çıxarılsın?',
      message: `${member.email} bu biznesdə kod yoxlaya və askıda əlavə edə bilməyəcək. Hesabı silinmir; lazım olsa yenidən dəvət edə bilərsiniz.`,
      confirmLabel: 'Çıxar',
      danger: true,
    });
    if (ok) await this.store.remove(member);
  }
}
