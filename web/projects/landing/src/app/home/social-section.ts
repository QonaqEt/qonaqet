import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatBakuDay, formatQepik } from '@qonaqet/util';
import { HomeStore } from './home.store';

/** Kampaniyanın tərəqqisi 0–1 arasında (göstəriş üçün; 100%-dən çox yığılsa da zolaq dolu qalır). */
export function progressFraction(percent: number): number {
  return Math.min(Math.max(percent, 0), 100) / 100;
}

/**
 * Yardımlaşma (sosial ısmarla): askıda hekayəsi, aktiv kampaniyalar (animasiyalı tərəqqi) və kateqoriyalar (API-dən).
 * Ləyaqət: alıcılar heç vaxt göstərilmir, saylar yalnız ümumidir; kateqoriya adları/izahları admin-in yazdığı kimidir,
 * həssas kateqoriyalar üçün yalnız hörmətli ümumi qeyd əlavə olunur.
 */
@Component({
  selector: 'qn-social-section',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social-section.html',
  styleUrl: './social-section.css',
})
export class SocialSection {
  private readonly store = inject(HomeStore);
  protected readonly campaigns = this.store.campaigns;
  protected readonly categories = this.store.categories;
  protected readonly campaignList = computed(() => {
    const campaigns = this.campaigns();
    return campaigns.state === 'content' ? campaigns.value : [];
  });
  protected readonly categoryList = computed(() => {
    const categories = this.categories();
    return categories.state === 'content' ? categories.value : [];
  });
  protected readonly hasSensitive = computed(() => this.categoryList().some((c) => c.privacyLevel === 'Sensitive'));
  protected readonly money = formatQepik;
  protected readonly day = formatBakuDay;
  protected readonly fraction = progressFraction;
}
