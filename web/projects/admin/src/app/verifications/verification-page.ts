import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { bakuDate, bakuEndOfDay, formatBakuDateTime, formatBakuDay } from '@qonaqet/util';
import { STATUS_LABELS } from './labels';
import { VerificationReviewStore } from './verifications.store';

/**
 * Təsdiq sorğusu (E18-T02): sahələr, sənədlərə baxış, təsdiq (müddət kateqoriya qaydası ilə və ya əl ilə),
 * rədd (səbəblə) və təsdiqlənmiş sorğunun `validUntil` düzəlişi. Bu məlumat (həssas kateqoriyalar daxil) yalnız adminə görünür.
 */
@Component({
  selector: 'qn-verification-page',
  imports: [Button, RouterLink],
  providers: [VerificationReviewStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verification-page.html',
  styleUrls: ['../page.css'],
})
export class VerificationPage {
  readonly id = input.required<string>();

  protected readonly store = inject(VerificationReviewStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly labels = STATUS_LABELS;
  protected readonly formatTime = formatBakuDateTime;
  protected readonly formatDay = formatBakuDay;

  /** Admin müddəti əl ilə yazırsa (`YYYY-MM-DD`, Bakı); boşdursa kateqoriya qaydası və ya müddətsiz. */
  protected readonly validUntil = signal('');
  protected readonly validUntilError = signal<string | null>(null);
  protected readonly today = bakuDate(new Date());

  /** Sahə açarları kateqoriya konfiqurasiyasındakı etiketlərlə göstərilir. */
  protected readonly fields = computed(() => {
    const item = this.store.item();
    if (!item) return [];
    const config = this.store.category()?.verification.fields ?? [];
    return Object.entries(item.request.fields).map(([key, value]) => ({ key, label: config.find((f) => f.key === key)?.label ?? key, value }));
  });

  protected readonly subtypeName = computed(() => {
    const item = this.store.item();
    const code = item?.request.subtype;
    if (!code) return null;
    return this.store.category()?.verification.subtypes?.find((s) => s.code === code)?.name ?? code;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    await this.store.load(id);
    const current = this.store.item()?.request.validUntil;
    this.validUntil.set(current ? bakuDate(new Date(current)) : '');
  }

  protected openFile(fileId: string): void {
    // Pəncərə klik anında açılır (popup bloklanmasın), məzmun yükləndikdən sonra ora yazılır.
    const target = window.open('', '_blank');
    void this.store.openFile(fileId, target);
  }

  private parseValidUntil(): { ok: true; value: string | null } | { ok: false } {
    const value = this.validUntil().trim();
    if (!value) return { ok: true, value: null };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < this.today) {
      this.validUntilError.set('Bu gündən sonrakı tarix seçin.');
      return { ok: false };
    }
    this.validUntilError.set(null);
    return { ok: true, value: bakuEndOfDay(value) };
  }

  protected async approve(): Promise<void> {
    const parsed = this.parseValidUntil();
    if (!parsed.ok) return;
    const item = this.store.item()!;
    const ok = await this.confirm.confirm({
      title: 'Sorğu təsdiqlənsin?',
      message: `${item.userEmail ?? 'İstifadəçi'} "${item.request.categoryName ?? ''}" kateqoriyasında təsdiqlənəcək${
        parsed.value ? ` (${this.formatDay(parsed.value)} tarixinə qədər)` : ''
      }.`,
      confirmLabel: 'Təsdiqlə',
    });
    if (ok) await this.store.approve(parsed.value);
  }

  protected async reject(): Promise<void> {
    const reason = await this.confirm.prompt({
      title: 'Sorğu rədd edilsin?',
      message: 'Səbəb istifadəçiyə göstərilir: nəyi düzəldib yenidən göndərə biləcəyini yazın.',
      confirmLabel: 'Rədd et',
      danger: true,
      reasonLabel: 'Rədd səbəbi',
    });
    if (reason) await this.store.reject(reason);
  }

  protected async changeValidUntil(): Promise<void> {
    const parsed = this.parseValidUntil();
    if (!parsed.ok) return;
    await this.store.changeValidUntil(parsed.value);
  }
}
