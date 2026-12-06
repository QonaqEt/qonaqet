import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteFooter } from './shell/site-footer';
import { SiteHeader } from './shell/site-header';

@Component({
  selector: 'qn-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip" href="#main" i18n>Əsas məzmuna keç</a>
    <qn-site-header />
    <main id="main" tabindex="-1">
      <router-outlet />
    </main>
    <qn-site-footer />
  `,
  styles: `
    .skip {
      position: absolute;
      left: var(--qn-space-4);
      top: -100px;
      z-index: 100;
      padding: var(--qn-space-3) var(--qn-space-4);
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-brand-plum);
      color: var(--qn-color-text-on-plum);
    }
    .skip:focus {
      top: var(--qn-space-2);
    }
    main:focus {
      outline: none;
    }
  `,
})
export class App {}
