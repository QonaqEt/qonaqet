import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Göstərici plitəsi: ad, böyük dəyər və istəyə bağlı izah (dashboard, hesabatlar). */
@Component({
  selector: 'qn-stat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="label">{{ label() }}</p>
    <p class="value">{{ value() }}</p>
    @if (hint()) {
      <p class="hint">{{ hint() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: var(--qn-space-4);
      border: 1px solid var(--qn-color-border-subtle);
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-1);
    }
    p {
      margin: 0;
    }
    .label {
      color: var(--qn-color-text-muted);
      font-size: var(--qn-font-size-caption);
    }
    .value {
      margin-top: var(--qn-space-1);
      font-size: var(--qn-font-size-h3);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .hint {
      margin-top: var(--qn-space-1);
      color: var(--qn-color-text-muted);
      font-size: var(--qn-font-size-caption);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Stat {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string>();
}
