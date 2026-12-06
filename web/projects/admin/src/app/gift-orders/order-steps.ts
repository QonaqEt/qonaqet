import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export const ORDER_STEPS = ['Şablon', 'Alıcılar', 'Ödəniş', 'Tərəqqi'] as const;

/** Sifariş sihirbazının addımları (cari addım `aria-current="step"`). */
@Component({
  selector: 'qn-order-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="steps" aria-label="Sifariş addımları">
      @for (step of steps; track step; let i = $index) {
        <li [class.done]="i < current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span class="n" aria-hidden="true">{{ i + 1 }}</span> {{ step }}
        </li>
      }
    </ol>
  `,
  styles: `
    .steps {
      display: flex;
      flex-wrap: wrap;
      gap: var(--qn-space-2) var(--qn-space-5);
      margin: 0 0 var(--qn-space-5);
      padding: 0;
      list-style: none;
      color: var(--qn-color-text-muted);
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--qn-space-2);
    }
    li[aria-current='step'] {
      color: var(--qn-color-text-default);
      font-weight: 700;
    }
    .n {
      display: inline-grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      border: 1px solid var(--qn-color-border-strong);
      border-radius: var(--qn-radius-pill);
      font-variant-numeric: tabular-nums;
    }
    li.done .n,
    li[aria-current='step'] .n {
      border-color: var(--qn-color-text-default);
    }
  `,
})
export class OrderSteps {
  readonly current = input.required<number>();
  protected readonly steps = ORDER_STEPS;
}
