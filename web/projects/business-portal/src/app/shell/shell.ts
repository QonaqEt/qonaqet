import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@qonaqet/auth';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessContext } from '../business/business-context';
import { SECTIONS } from '../navigation';

/**
 * Portal karkası (UI guidelines → Layout grid): üst panel (56px) + yan naviqasiya (lg+ 240px, aşağıda açılan siyirmə) + məzmun.
 * Hesab bir neçə biznesə bağlıdırsa (şəbəkə) üst paneldə biznes seçimi görünür.
 */
@Component({
  selector: 'qn-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bar">
      <button type="button" class="menu" aria-controls="portal-nav" [attr.aria-expanded]="navOpen()" (click)="navOpen.set(!navOpen())">
        Menyu
      </button>
      <strong>QONAQET Biznes</strong>
      @if (context.businesses().length > 1) {
        <label class="switcher">
          <span class="qn-visually-hidden">Biznes</span>
          <select [value]="context.businessId()" (change)="context.select($any($event.target).value)">
            @for (business of context.businesses(); track business.businessId) {
              <option [value]="business.businessId">{{ business.name }}</option>
            }
          </select>
        </label>
      } @else if (context.selected(); as business) {
        <span class="business">{{ business.name }}</span>
      }
      <span class="user">{{ userName() }}</span>
      <button type="button" class="logout" (click)="logout()">Çıxış</button>
    </header>
    <div class="layout">
      <nav id="portal-nav" aria-label="Portal bölmələri" [class.open]="navOpen()">
        <ul>
          @for (section of sections(); track section.path) {
            <li>
              <a [routerLink]="['/', section.path]" routerLinkActive="active" ariaCurrentWhenActive="page">{{ section.title }}</a>
            </li>
          }
        </ul>
      </nav>
      <main>
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }
    .bar {
      display: flex;
      gap: var(--qn-space-4);
      align-items: center;
      height: var(--qn-topbar-height);
      padding: 0 var(--qn-space-5);
      background: var(--qn-color-brand-plum);
      color: var(--qn-color-text-on-plum);
    }
    .bar button,
    .bar select {
      min-height: 2.5rem;
      padding: 0 var(--qn-space-3);
      border: 1px solid currentColor;
      border-radius: var(--qn-radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .bar select option {
      color: var(--qn-color-text-default);
    }
    .user {
      margin-inline-start: auto;
    }
    .layout {
      display: grid;
      grid-template-columns: var(--qn-sidenav-width) 1fr;
      min-height: calc(100vh - var(--qn-topbar-height));
    }
    nav {
      border-inline-end: 1px solid var(--qn-color-border-subtle);
      background: var(--qn-color-surface-raised);
    }
    nav ul {
      list-style: none;
      margin: 0;
      padding: var(--qn-space-4) var(--qn-space-3);
      display: grid;
      gap: var(--qn-space-1);
    }
    nav a {
      display: block;
      padding: var(--qn-space-2) var(--qn-space-3);
      border-radius: var(--qn-radius-sm);
      color: var(--qn-color-text-default);
      text-decoration: none;
    }
    nav a:hover {
      background: var(--qn-color-surface-soft);
    }
    nav a.active {
      background: var(--qn-color-brand-blush);
      font-weight: 700;
    }
    main {
      width: 100%;
      max-width: var(--qn-content-max-width);
      box-sizing: border-box;
      padding: var(--qn-space-5);
    }
    .menu {
      display: none;
    }
    @media (max-width: 1023px) {
      .menu {
        display: inline-block;
      }
      .layout {
        grid-template-columns: 1fr;
      }
      nav {
        display: none;
        border-inline-end: none;
        border-bottom: 1px solid var(--qn-color-border-subtle);
      }
      nav.open {
        display: block;
      }
    }
    @media (max-width: 599px) {
      main {
        padding: var(--qn-space-4);
      }
      .user,
      .business {
        display: none;
      }
    }
    @media print {
      .bar,
      nav {
        display: none;
      }
    }
  `,
})
export class Shell {
  private readonly auth = inject(AuthService);
  protected readonly context = inject(BusinessContext);

  protected readonly navOpen = signal(false);
  protected readonly sections = computed(() => SECTIONS.filter((s) => this.auth.hasAnyRole(s.roles)));
  protected readonly userName = computed(() => this.auth.user()?.firstName ?? this.auth.user()?.email ?? '');

  constructor() {
    // Biznes bölmələri üçün kontekst; brend istifadəçisinin biznesi olmaya bilər.
    if (this.auth.hasAnyRole(['BusinessOwner', 'BusinessStaff'])) void this.context.load();
    // Kiçik ekranda keçiddən sonra siyirmə bağlanır.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.navOpen.set(false));
  }

  protected logout(): Promise<void> {
    this.context.reset();
    return this.auth.logout();
  }
}
