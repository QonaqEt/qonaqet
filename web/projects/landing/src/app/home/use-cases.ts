import { ChangeDetectionStrategy, Component } from '@angular/core';

export interface UseCase {
  title: string;
  text: string;
  tone: 'nar' | 'saffron' | 'mint' | 'plum';
  /** İkonun SVG path-i (24 px grid, `currentColor` xətt). */
  icon: string;
}

export const USE_CASES: readonly UseCase[] = [
  { title: 'Dostuna kofe', text: 'İmtahandan çıxdı, işdə çətin gün keçirdi — bir fincan kofe ilə yanında olduğunu göstər.', tone: 'saffron',
    icon: 'M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 4v3M11 3v4M14 4v3' },
  { title: 'Sevdiyinə sürpriz', text: 'Gözləmədiyi anda sevdiyi şirniyyat. Göndərmə vaxtını seç, mesajını yaz.', tone: 'nar',
    icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  { title: 'Ailənə yemək', text: 'Uzaqdasan? Ananla atana sevdikləri restorandan nahar göndər — tətbiqləri olmasa da link kifayətdir.', tone: 'mint',
    icon: 'M4 12h16M6 12a6 6 0 0 1 12 0M12 6V4M5 16h14l-1 3H6z' },
  { title: 'Tələbəyə ısmarla', text: 'Tanımadığın bir tələbəyə çay və ya nahar ısmarla. Kim olduğunu bilmirsən — o da səni, istəməsən.', tone: 'saffron',
    icon: 'M3 9l9-5 9 5-9 5zM7 11v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4M21 9v5' },
  { title: 'Şirkət hədiyyələri', text: 'Komandana və müştərilərinə bayram hədiyyəsi, bonus və ya təşəkkür — bir CSV ilə yüzlərlə insana.', tone: 'plum',
    icon: 'M4 9h16v11H4zM4 9l2-4h12l2 4M12 9v11M9 13h6' },
];

/** İstifadə ssenariləri: hover/fokus/toxunuşda yüngül mikro-animasiya (yalnız transform). */
@Component({
  selector: 'qn-use-cases',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cases" id="ssenarilar" aria-labelledby="cases-title">
      <h2 id="cases-title" i18n>Kimi qonaq edəcəksən?</h2>
      <ul>
        @for (useCase of cases; track useCase.title) {
          <li>
            <article class="case" [class]="'case tone-' + useCase.tone" tabindex="0">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="useCase.icon" /></svg>
              <h3>{{ useCase.title }}</h3>
              <p>{{ useCase.text }}</p>
            </article>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .cases {
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--qn-space-8) var(--qn-space-4);
    }
    h2 {
      margin: 0 0 var(--qn-space-6);
      font-size: clamp(1.75rem, 4vw, 2.5rem);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      gap: var(--qn-space-5);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .case {
      height: 100%;
      box-sizing: border-box;
      padding: var(--qn-space-5);
      border-radius: var(--qn-radius-lg);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-1);
      transition:
        transform var(--qn-motion-micro) var(--qn-motion-ease-enter),
        box-shadow var(--qn-motion-micro) var(--qn-motion-ease-enter);
    }
    .case:hover,
    .case:focus-visible {
      transform: translateY(-4px);
      box-shadow: var(--qn-shadow-2);
    }
    .case:active {
      transform: scale(0.98);
    }
    .case:focus-visible {
      outline: 2px solid var(--qn-color-focus-ring);
      outline-offset: 2px;
    }
    .icon {
      width: 3rem;
      height: 3rem;
      padding: var(--qn-space-2);
      border-radius: var(--qn-radius-md);
      background: var(--tone-soft);
      color: var(--tone);
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: transform var(--qn-motion-enter) var(--qn-motion-ease-enter);
    }
    .case:hover .icon,
    .case:focus-visible .icon {
      transform: rotate(-8deg) scale(1.08);
    }
    h3 {
      margin: var(--qn-space-4) 0 var(--qn-space-2);
      font-size: 1.25rem;
    }
    p {
      margin: 0;
      color: var(--qn-color-text-muted);
    }
    .tone-nar {
      --tone: var(--qn-color-brand-nar);
      --tone-soft: var(--qn-color-brand-blush);
    }
    .tone-saffron {
      --tone: var(--qn-color-brand-plum);
      --tone-soft: var(--qn-color-brand-saffron);
    }
    .tone-mint {
      --tone: var(--qn-color-brand-cream);
      --tone-soft: var(--qn-color-brand-mint);
    }
    .tone-plum {
      --tone: var(--qn-color-brand-cream);
      --tone-soft: var(--qn-color-brand-plum);
    }
  `,
})
export class UseCases {
  protected readonly cases = USE_CASES;
}
