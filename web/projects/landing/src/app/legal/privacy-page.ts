import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../core/seo';
import { LEGAL_UPDATED, PRIVACY_EMAIL } from './legal';

/** Bölmələr (id → başlıq): məzmun cədvəli və spec eyni siyahını istifadə edir. */
export const PRIVACY_SECTIONS = [
  { id: 'toplanan', title: 'Hansı məlumatları toplayırıq' },
  { id: 'meqsed', title: 'Məlumatları nə üçün istifadə edirik' },
  { id: 'paylasma', title: 'Kim nəyi görür' },
  { id: 'saxlama', title: 'Saxlama müddəti və silmə siyasəti' },
  { id: 'hesab-silme', title: 'Hesabın silinməsi' },
  { id: 'huquqlar', title: 'Hüquqlarınız' },
  { id: 'tehlukesizlik', title: 'Təhlükəsizlik' },
  { id: 'elaqe', title: 'Əlaqə və dəyişikliklər' },
] as const;

/** `/mexfilik`: məxfilik siyasəti (prerender). */
@Component({
  selector: 'qn-privacy-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './privacy-page.html',
  styleUrls: ['../page.css', './legal-page.css'],
})
export class PrivacyPage {
  protected readonly sections = PRIVACY_SECTIONS;
  protected readonly updated = LEGAL_UPDATED;
  protected readonly email = PRIVACY_EMAIL;

  constructor() {
    inject(Seo).set({
      title: 'Məxfilik siyasəti',
      description: 'QONAQET hansı məlumatları toplayır, nə qədər saxlayır, kim nəyi görür və hesabınızı necə silə bilərsiniz.',
      path: '/mexfilik',
    });
  }
}
