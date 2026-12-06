import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '@qonaqet/auth';
import { PageSkeleton } from '@qonaqet/ui';

@Component({
  selector: 'qn-forbidden',
  imports: [PageSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <qn-page-skeleton title="Giriş icazəsi yoxdur"
      description="Bu portal biznes sahibləri, işçilər və brend istifadəçiləri üçündür.">
      <button type="button" (click)="logout()">Başqa hesabla daxil ol</button>
    </qn-page-skeleton>
  `,
})
export class Forbidden {
  private readonly auth = inject(AuthService);

  protected logout(): Promise<void> {
    return this.auth.logout();
  }
}
