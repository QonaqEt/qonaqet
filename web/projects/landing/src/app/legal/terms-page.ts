import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../core/seo';
import { LEGAL_UPDATED, PRIVACY_EMAIL } from './legal';

export const TERMS_SECTIONS = [
  { id: 'xidmet', title: 'Xidmət' },
  { id: 'hesab', title: 'Hesab' },
  { id: 'hediyyeler', title: 'Hədiyyələr' },
  { id: 'ismarla', title: 'Sosial ısmarlama' },
  { id: 'odenis', title: 'Ödəniş və geri qaytarma' },
  { id: 'biznesler', title: 'Bizneslər və tərəfdaşlar' },
  { id: 'qadagan', title: 'Qadağan olunan istifadə' },
  { id: 'mesuliyyet', title: 'Məsuliyyət' },
  { id: 'deyisiklik', title: 'Dəyişikliklər və əlaqə' },
] as const;

/** `/istifade-sertleri`: istifadə şərtləri (prerender). */
@Component({
  selector: 'qn-terms-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './terms-page.html',
  styleUrls: ['../page.css', './legal-page.css'],
})
export class TermsPage {
  protected readonly sections = TERMS_SECTIONS;
  protected readonly updated = LEGAL_UPDATED;
  protected readonly email = PRIVACY_EMAIL;

  constructor() {
    inject(Seo).set({
      title: 'İstifadə şərtləri',
      description: 'QONAQET hədiyyə, sosial ısmarlama və biznes xidmətlərindən istifadə qaydaları.',
      path: '/istifade-sertleri',
    });
  }
}
