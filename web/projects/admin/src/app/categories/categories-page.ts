import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CategoryDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog, Pager } from '@qonaqet/ui';
import { CategoriesStore, PAGE_SIZE } from './categories.store';

/** Kateqoriyalar (E18-T02): siyahı, silinmişləri göstər, soft delete (səbəblə) və bərpa. Qalıcı silmə yoxdur. */
@Component({
  selector: 'qn-categories-page',
  imports: [Button, Pager, RouterLink],
  providers: [CategoriesStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categories-page.html',
  styleUrls: ['../page.css'],
})
export class CategoriesPage {
  protected readonly store = inject(CategoriesStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly pageSize = PAGE_SIZE;

  constructor() {
    // Redaktədən qayıdanda "Saxlanıldı" bildirişi (router state).
    const notice = typeof history !== 'undefined' ? (history.state as { notice?: string } | null)?.notice : undefined;
    if (notice) this.store.notice.set(notice);
    void this.store.load(1);
  }

  protected status(category: CategoryDto): string {
    if (category.isDeleted) return 'Silinib';
    return category.isActive ? 'Aktiv' : 'Deaktiv';
  }

  protected async remove(category: CategoryDto): Promise<void> {
    const reason = await this.confirm.prompt({
      title: 'Kateqoriya silinsin?',
      message: `"${category.name}" siyahılardan çıxacaq; lazım olsa bərpa etmək olar. İstifadədə olan kateqoriyanı silmək olmaz, onu deaktiv edin.`,
      confirmLabel: 'Sil',
      danger: true,
      reasonLabel: 'Səbəb',
      reasonHint: 'Audit log-a yazılır.',
    });
    if (reason) await this.store.remove(category, reason);
  }
}
