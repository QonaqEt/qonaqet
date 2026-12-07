import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Demo kodu: hər simvol öz gecikməsi ilə "yazılır". */
export const DEMO_CODE = 'K7QM-2XRB';

/**
 * Kassada təhvilin animasiyalı nümayişi (dekorativ, ekran oxuyucudan gizli): telefonda QR → kassa ekranında kod yazılır →
 * "1 × Latte" seçilir → "Təhvil verildi". Yalnız transform/opacity; `prefers-reduced-motion` olduqda son vəziyyət statik göstərilir.
 */
@Component({
  selector: 'qn-redeem-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="demo" aria-hidden="true">
      <div class="phone">
        <svg viewBox="0 0 21 21" class="qr">
          <path
            d="M0 0h7v7H0zM2 2v3h3V2zM14 0h7v7h-7zM16 2v3h3V2zM0 14h7v7H0zM2 16v3h3v-3zM9 0h2v2H9zM9 4h3v2H9zM8 8h2v3H8zM12 9h3v2h-3zM17 9h4v2h-4zM9 13h2v2H9zM13 13h3v3h-3zM18 14h3v2h-3zM9 17h3v4H9zM14 18h2v3h-2zM18 18h3v3h-3z"
          />
        </svg>
        <span class="scan"></span>
      </div>
      <div class="till">
        <span class="label">Kod</span>
        <span class="code">
          @for (ch of chars; track $index) {
            <span class="ch" [style.--i]="$index">{{ ch }}</span>
          }
        </span>
        <span class="line">1 × Latte</span>
        <span class="done"><span class="tick">✓</span> Təhvil verildi</span>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .demo {
      --loop: 6s;
      display: flex;
      gap: var(--qn-space-5);
      align-items: center;
      justify-content: center;
      padding: var(--qn-space-6) var(--qn-space-4);
      border-radius: var(--qn-radius-lg);
      background: var(--qn-color-brand-blush);
    }
    .phone {
      position: relative;
      width: 6.5rem;
      aspect-ratio: 9 / 16;
      display: grid;
      place-items: center;
      border: 4px solid var(--qn-color-brand-plum);
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-surface-raised);
      overflow: hidden;
    }
    .qr {
      width: 70%;
      fill: var(--qn-color-brand-plum);
    }
    .scan {
      position: absolute;
      inset: 30% 8% auto;
      height: 2px;
      background: var(--qn-color-brand-nar);
      opacity: 0;
    }
    .till {
      display: grid;
      gap: var(--qn-space-2);
      min-width: 12rem;
      padding: var(--qn-space-4);
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-1);
    }
    .label {
      font-size: var(--qn-font-size-caption);
      color: var(--qn-color-text-muted);
    }
    .code {
      min-height: 2rem;
      font-size: 1.5rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.06em;
    }
    .line {
      font-weight: 600;
    }
    .done {
      display: inline-flex;
      align-items: center;
      gap: var(--qn-space-2);
      font-weight: 700;
      transform-origin: left center;
    }
    .tick {
      display: inline-grid;
      place-items: center;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: var(--qn-radius-pill);
      background: var(--qn-color-brand-mint);
      color: var(--qn-color-brand-plum);
    }
    .ch,
    .line {
      display: inline-block;
      transform-origin: left center;
    }
    @media (prefers-reduced-motion: no-preference) {
      .scan {
        animation: scan var(--loop) var(--qn-motion-ease-enter) infinite;
      }
      .ch {
        animation: type var(--loop) linear infinite;
        animation-delay: calc(var(--i) * 0.08s);
      }
      .line {
        animation: appear var(--loop) var(--qn-motion-ease-enter) infinite;
      }
      .done {
        animation: done var(--loop) var(--qn-motion-ease-enter) infinite;
      }
    }
    @keyframes scan {
      0%,
      5% {
        opacity: 0;
        transform: translateY(0);
      }
      10% {
        opacity: 1;
      }
      25% {
        opacity: 1;
        transform: translateY(5rem);
      }
      30%,
      100% {
        opacity: 0;
        transform: translateY(5rem);
      }
    }
    /* Mətn opacity ilə deyil, scale ilə gizlənir: yarımşəffaf (aşağı kontrastlı) mətn heç vaxt görünmür. */
    @keyframes type {
      0%,
      28% {
        transform: scale(0);
      }
      30%,
      92% {
        transform: none;
      }
      100% {
        transform: scale(0);
      }
    }
    @keyframes appear {
      0%,
      45% {
        transform: scale(0);
      }
      50%,
      92% {
        transform: none;
      }
      100% {
        transform: scale(0);
      }
    }
    @keyframes done {
      0%,
      60% {
        transform: scale(0);
      }
      66%,
      92% {
        transform: none;
      }
      100% {
        transform: scale(0);
      }
    }
  `,
})
export class RedeemDemo {
  protected readonly chars = [...DEMO_CODE];
}
