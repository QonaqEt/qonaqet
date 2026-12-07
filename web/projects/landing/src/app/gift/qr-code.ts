import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type QrMatrix } from '@qonaqet/api-client';

/** QR standartının tələb etdiyi boş kənar (modul sayı). */
export const QUIET_ZONE = 4;

/** Server matrisindən (`'1'` = tünd modul) SVG path-i: hər sətirdə ardıcıl tünd modullar bir düzbucaqlıdır. */
export function qrPath(matrix: QrMatrix): string {
  const parts: string[] = [];
  matrix.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== '1') {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x] === '1') x++;
      parts.push(`M${start + QUIET_ZONE} ${y + QUIET_ZONE}h${x - start}v1h-${x - start}z`);
    }
  });
  return parts.join('');
}

/** Serverin verdiyi QR matrisini çəkir (kitabxanasız, CLAUDE.md → QR). */
@Component({
  selector: 'qn-qr-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="viewBox()" role="img" [attr.aria-label]="label()" shape-rendering="crispEdges">
      <rect [attr.width]="extent()" [attr.height]="extent()" class="bg" />
      <path [attr.d]="path()" class="fg" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 16rem;
      aspect-ratio: 1;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .bg {
      fill: var(--qn-color-brand-cream);
    }
    .fg {
      fill: var(--qn-color-brand-plum);
    }
  `,
})
export class QrCode {
  readonly matrix = input.required<QrMatrix>();
  readonly label = input('QR kod');

  protected readonly extent = computed(() => this.matrix().size + QUIET_ZONE * 2);
  protected readonly viewBox = computed(() => `0 0 ${this.extent()} ${this.extent()}`);
  protected readonly path = computed(() => qrPath(this.matrix()));
}
