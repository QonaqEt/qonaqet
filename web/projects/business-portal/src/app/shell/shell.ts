import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@qonaqet/auth';
import { SECTIONS } from '../navigation';

/** Portal karkası: rola görə naviqasiya + məzmun. Son layout UI qaydalarından sonra. */
@Component({
  selector: 'qn-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bar">
      <strong>QONAQET Biznes</strong>
      <span class="user">{{ userName() }}</span>
      <button type="button" (click)="logout()">Çıxış</button>
    </header>
    <div class="layout">
      <nav aria-label="Portal bölmələri">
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
    .bar {
      display: flex;
      gap: 1rem;
      align-items: center;
      padding: 0.75rem 1.5rem;
      background: var(--qn-color-brand-plum);
      color: var(--qn-color-text-on-plum);
    }
    .user {
      margin-inline-start: auto;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(12rem, 16rem) 1fr;
    }
    nav ul {
      list-style: none;
      margin: 0;
      padding: 1rem;
      display: grid;
      gap: 0.5rem;
    }
    nav a {
      color: var(--qn-color-text-default);
    }
    nav a.active {
      font-weight: 700;
    }
  `,
})
export class Shell {
  private readonly auth = inject(AuthService);

  protected readonly sections = computed(() => SECTIONS.filter((s) => this.auth.hasAnyRole(s.roles)));
  protected readonly userName = computed(() => this.auth.user()?.firstName ?? this.auth.user()?.email ?? '');

  protected logout(): Promise<void> {
    return this.auth.logout();
  }
}
