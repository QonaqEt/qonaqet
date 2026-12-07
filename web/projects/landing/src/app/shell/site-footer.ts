import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Saytın altlığı: əsas keçidlər və hüquqi məlumat. */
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
        </div>
        <nav aria-label="Altlıq keçidləri" i18n-aria-label>
          <ul>
            <li><a routerLink="/" fragment="nece-isleyir" i18n>Necə işləyir</a></li>
            <li><a routerLink="/reytinq" i18n>Reytinq</a></li>
            <li><a routerLink="/developers" i18n>Developers</a></li>
            <li><a routerLink="/" fragment="faq" i18n>Suallar</a></li>
          </ul>
        </nav>
        <p class="legal"><span i18n>© {{ year }} QONAQET. Bütün hüquqlar qorunur.</span></p>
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
      gap: var(--qn-space-5);
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--qn-space-7) var(--qn-space-4);
    }
    .logo {
      font-family: var(--qn-font-family-display), var(--qn-font-family-ui), system-ui, sans-serif;
      font-weight: 800;
      font-size: 1.25rem;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: var(--qn-space-2) var(--qn-space-5);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      color: var(--qn-color-text-on-plum);
    }
    .legal {
      margin: 0;
      font-size: var(--qn-font-size-caption);
    }
  `,
})
export class SiteFooter {
  protected readonly year = new Date().getFullYear();
}
