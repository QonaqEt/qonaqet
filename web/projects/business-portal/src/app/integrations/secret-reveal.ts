import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, signal } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { Button } from '@qonaqet/ui';
import type { RevealedSecret } from './integrations.store';

/** Bir dəfə göstərilən secret: kopyalama düyməsi və xəbərdarlıq. "Saxladım" basılana qədər qalır. */
@Component({
  selector: 'qn-secret-reveal',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'region', 'aria-labelledby': 'secret-title', tabindex: '-1' },
  template: `
    <h2 id="secret-title">{{ value().title }}</h2>
    <p class="warning">Secret yalnız indi göstərilir. Kopyalayıb təhlükəsiz yerdə saxlayın: bağlandıqdan sonra bir daha görünməyəcək.</p>
    <dl>
      @if (value().clientId) {
        <dt>client_id</dt>
        <dd><code>{{ value().clientId }}</code></dd>
      }
      <dt>Secret</dt>
      <dd>
        <code>{{ value().secret }}</code>
        <button qnButton variant="secondary" type="button" (click)="copy()">{{ copied() ? 'Kopyalandı' : 'Kopyala' }}</button>
      </dd>
    </dl>
    <div class="actions">
      <button qnButton variant="primary" type="button" (click)="dismiss.emit()">Saxladım</button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--qn-space-3);
      padding: var(--qn-space-5);
      border: 2px solid var(--qn-color-status-warning);
      border-radius: var(--qn-radius-lg);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-1);
    }
    :host:focus-visible {
      outline: 2px solid var(--qn-color-focus-ring);
      outline-offset: 2px;
    }
    h2,
    p,
    dl {
      margin: 0;
    }
    h2 {
      font-size: var(--qn-font-size-lead);
    }
    dl {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--qn-space-2) var(--qn-space-4);
      align-items: center;
    }
    dt {
      color: var(--qn-color-text-muted);
      font-size: var(--qn-font-size-caption);
    }
    dd {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--qn-space-3);
      margin: 0;
      min-width: 0;
    }
    code {
      overflow-wrap: anywhere;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
  `,
})
export class SecretReveal {
  private readonly clipboard = inject(Clipboard);
  readonly value = input.required<RevealedSecret>();
  readonly dismiss = output<void>();
  protected readonly copied = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => host.nativeElement.focus());
  }

  protected copy(): void {
    this.copied.set(this.clipboard.copy(this.value().secret));
  }
}
