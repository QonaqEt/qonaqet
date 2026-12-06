import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * Düymə (UI guidelines → Buttons): `<button qnButton variant="primary">`. Görünüşdə bir primary.
 * `loading` düyməni bağlayır və enini saxlayır (mətn görünməz olur, yerində qalır).
 */
@Component({
  selector: 'button[qnButton], a[qnButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.disabled]': 'isDisabled() ? "" : null',
    '[attr.aria-busy]': 'loading() ? "true" : null',
  },
  template: `<span class="label"><ng-content /></span>
    @if (loading()) {
      <span class="spinner" aria-hidden="true"></span>
    }`,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--qn-space-2);
      min-height: 2.75rem;
      padding: var(--qn-space-2) var(--qn-space-5);
      border: 1px solid transparent;
      border-radius: var(--qn-radius-md);
      font: inherit;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
      transition: transform var(--qn-motion-micro) var(--qn-motion-ease-enter);
    }
    :host(:active:not([disabled])) {
      transform: scale(0.98);
    }
    :host([disabled]) {
      cursor: not-allowed;
      opacity: 0.6;
    }
    /* cream-on-nar yalnız AA-large: primary həmişə ≥ 18.66px bold. */
    :host(.qn-button--primary) {
      font-size: 1.25rem;
      background: var(--qn-color-brand-nar);
      color: var(--qn-color-text-on-nar);
    }
    :host(.qn-button--secondary) {
      background: var(--qn-color-surface-raised);
      color: var(--qn-color-text-default);
      border-color: var(--qn-color-border-strong);
    }
    :host(.qn-button--ghost) {
      background: transparent;
      color: var(--qn-color-text-default);
    }
    :host(.qn-button--danger) {
      background: var(--qn-color-status-danger);
      color: var(--qn-color-text-on-plum);
    }
    :host(.qn-button--large) {
      min-height: var(--qn-touch-target);
      padding-inline: var(--qn-space-6);
      font-size: 1.5rem;
    }
    :host(.qn-button--loading) .label {
      visibility: hidden;
    }
    .spinner {
      position: absolute;
      width: 1.25rem;
      height: 1.25rem;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: qn-spin 0.8s linear infinite;
    }
    @keyframes qn-spin {
      to {
        transform: rotate(1turn);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: none;
      }
    }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('secondary');
  readonly size = input<'normal' | 'large'>('normal');
  readonly loading = input(false);
  readonly disabled = input(false);

  protected readonly classes = computed(() =>
    ['qn-button', `qn-button--${this.variant()}`, this.size() === 'large' ? 'qn-button--large' : '', this.loading() ? 'qn-button--loading' : '']
      .filter(Boolean)
      .join(' '),
  );
  protected readonly isDisabled = computed(() => this.disabled() || this.loading());
}
