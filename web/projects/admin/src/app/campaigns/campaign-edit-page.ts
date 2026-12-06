import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Button } from '@qonaqet/ui';
import { type CampaignDraft, emptyCampaign, slugify, toCampaignDraft, toCampaignInput, validateCampaign } from './campaign-form';
import { CampaignEditStore, CampaignLookups } from './campaigns.store';

/** Kampaniya yaratma/redaktə (E18-T04). Şirkət (CSR) yalnız yaradılanda seçilir; aktiv kampaniyanın kateqoriyası dəyişmir. */
@Component({
  selector: 'qn-campaign-edit-page',
  imports: [Button, RouterLink],
  providers: [CampaignEditStore, CampaignLookups],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaign-edit-page.html',
  styleUrls: ['../page.css'],
})
export class CampaignEditPage {
  /** Route parametri; `new` route-unda yoxdur. */
  readonly id = input<string | undefined>();

  protected readonly store = inject(CampaignEditStore);
  private readonly router = inject(Router);
  protected readonly draft = signal<CampaignDraft>(emptyCampaign());
  protected readonly touched = signal(false);
  protected readonly errors = computed(() => (this.touched() ? validateCampaign(this.draft()) : {}));
  protected readonly isNew = computed(() => !this.id());
  protected readonly isActive = computed(() => this.store.campaign()?.status === 'Active');
  /** Slug əl ilə dəyişdirilməyibsə başlıqdan törəyir (yalnız yeni kampaniyada). */
  private slugEdited = false;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(async () => {
        await this.store.load(id);
        const campaign = this.store.campaign();
        if (campaign) this.draft.set(toCampaignDraft(campaign));
      });
    });
  }

  protected set<K extends keyof CampaignDraft>(key: K, value: CampaignDraft[K]): void {
    this.draft.update((d) => {
      const next = { ...d, [key]: value };
      if (key === 'slug') this.slugEdited = true;
      if (key === 'title' && this.isNew() && !this.slugEdited) next.slug = slugify(value);
      return next;
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected blur(): void {
    if (this.draft().title || this.draft().slug) this.touched.set(true);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.touched.set(true);
    if (Object.keys(validateCampaign(this.draft())).length) return;
    const saved = await this.store.save(toCampaignInput(this.draft()));
    if (saved) await this.router.navigate(['/campaigns']);
  }
}
