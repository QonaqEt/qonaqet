import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Hələ dizaynı olmayan səhifələr üçün yer tutucu: başlıq və "hazırlanır" mətni.
 * Son ekranlar UI qaydalarından sonra gəlir; bu komponent yalnız skeletdir.
 */
@Component({
  selector: 'qn-page-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="skeleton" [attr.aria-labelledby]="headingId">
      <h1 [id]="headingId">{{ title() }}</h1>
      @if (description()) {
        <p>{{ description() }}</p>
      }
      <p class="pending">Bu bölmə hazırlanır.</p>
      <ng-content />
    </section>
  `,
  styles: `
    .skeleton {
      padding: 1.5rem;
    }
    .pending {
      color: var(--qn-color-text-default);
      opacity: 0.7;
    }
  `,
})
export class PageSkeleton {
  readonly title = input.required<string>();
  readonly description = input<string>();
  protected readonly headingId = `qn-page-${nextId++}`;
}

let nextId = 0;
