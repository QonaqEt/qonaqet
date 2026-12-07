import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_LINKS } from '../core/app-links';
import { LEGAL_PAGES } from '../legal/legal';

export interface FooterLink {
  label: string;
  path: string;
  fragment?: string;
}

/** Altlıq sütunları: hər keçid saytın öz səhifəsinə və ya ana səhifənin bölməsinə aparır. */
export const FOOTER_COLUMNS: readonly { title: string; links: readonly FooterLink[] }[] = [
  {
    title: 'Platforma',
    links: [
      { label: 'Necə işləyir', path: '/', fragment: 'nece-isleyir' },
      { label: 'Yardımlaşma', path: '/', fragment: 'yardimlasma' },
      { label: 'Reytinq', path: '/reytinq' },
    ],
  },
  {
    title: 'Tərəfdaşlar',
    links: [
      { label: 'Bizneslər üçün', path: '/', fragment: 'biznesler' },
      { label: 'Şirkətlər üçün', path: '/', fragment: 'sirketler' },
      { label: 'Developers', path: '/developers' },
    ],
  },
  {
    title: 'Kömək',
    links: [
      { label: 'Tez-tez verilən suallar', path: '/', fragment: 'faq' },
      { label: 'Bizimlə əlaqə', path: '/', fragment: 'sirketler' },
    ],
  },
];

/** Saytın altlığı: brend, keçid sütunları, tətbiq mağazaları və hüquqi məlumat. */
@Component({
  selector: 'qn-site-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="foot">
      <div class="inner">
        <div class="brand">
          <span class="logo">QONAQET</span>
          <p i18n>Qonaq et, xoşbəxt et. Bakıda yardımlaşma və qonaqpərvərlik platforması.</p>
          <ul class="stores" aria-label="Tətbiqi yüklə" i18n-aria-label>
            <li><a [href]="links.googlePlay" rel="noopener" i18n>Google Play</a></li>
            <li><a [href]="links.appStore" rel="noopener" i18n>App Store</a></li>
          </ul>
        </div>
        @for (column of columns; track column.title) {
          <nav [attr.aria-label]="column.title">
            <h2>{{ column.title }}</h2>
            <ul>
              @for (link of column.links; track link.label) {
                <li><a [routerLink]="link.path" [fragment]="link.fragment">{{ link.label }}</a></li>
              }
            </ul>
          </nav>
        }
        <p class="legal"><span i18n>© {{ year }} QONAQET. Bütün hüquqlar qorunur.</span> <span i18n>Bakı, Azərbaycan.</span>
          @for (page of legal; track page.path) {
            <a [routerLink]="page.path">{{ page.label }}</a>
          }
        </p>
      </div>
    </footer>
  `,
  styles: `
    .foot {
      margin-top: var(--qn-space-8);
      background: var(--qn-color-brand-plum);
      color: var(--qn-color-text-on-plum);
    }
    .inner {
      display: grid;
      gap: var(--qn-space-6);
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--qn-space-7) var(--qn-space-4);
    }
    @media (min-width: 600px) {
      .inner {
        grid-template-columns: repeat(3, 1fr);
      }
      .brand,
      .legal {
        grid-column: 1 / -1;
      }
    }
    @media (min-width: 1024px) {
      .inner {
        grid-template-columns: 2fr repeat(3, 1fr);
      }
      .brand {
        grid-column: auto;
      }
    }
    .logo {
      font-family: var(--qn-font-family-display), var(--qn-font-family-ui), system-ui, sans-serif;
      font-weight: 800;
      font-size: 1.25rem;
    }
    h2 {
      margin: 0 0 var(--qn-space-2);
      font-size: 1rem;
      opacity: 0.85;
    }
    ul {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .stores {
      display: flex;
      flex-wrap: wrap;
      gap: var(--qn-space-4);
    }
    a {
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      color: var(--qn-color-text-on-plum);
    }
    a:focus-visible {
      outline: 2px solid var(--qn-color-focus-ring);
      outline-offset: 2px;
    }
    .legal {
      display: flex;
      flex-wrap: wrap;
      gap: var(--qn-space-2) var(--qn-space-4);
      margin: 0;
      font-size: var(--qn-font-size-caption);
    }
  `,
})
export class SiteFooter {
  protected readonly columns = FOOTER_COLUMNS;
  protected readonly links = APP_LINKS;
  protected readonly legal = LEGAL_PAGES;
  protected readonly year = new Date().getFullYear();
}
