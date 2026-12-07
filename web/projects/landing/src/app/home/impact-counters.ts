import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { type PublicStatsDto } from '@qonaqet/api-client';
import { HomeStore } from './home.store';
import { prefersReducedMotion } from './hero/kindness-chain';

/** Count-up müddəti (ms). */
export const COUNT_UP_MS = 1200;

/** Sayı min qrupları boşluqla yazır (server və brauzerdə eyni nəticə — hydration uyğunsuzluğu olmur). */
export function formatCount(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Ease-out: əvvəl sürətli, sonda yavaş. */
export function easeOut(progress: number): number {
  const p = Math.min(Math.max(progress, 0), 1);
  return 1 - (1 - p) ** 3;
}

interface Counter {
  key: keyof PublicStatsDto;
  label: string;
}

export const COUNTERS: readonly Counter[] = [
  { key: 'treatsToday', label: 'bu gün qonaq edildi' },
  { key: 'peopleTreated', label: 'insan qonaq olunub' },
  { key: 'partnerBusinesses', label: 'partnyor biznes' },
];

/**
 * Canlı təsir sayğacları (`GET public/stats` — `HomeStore`, backend-də 60 s keş). SSR son rəqəmləri yazır (JS olmadan da oxunur);
 * brauzerdə bölmə görünəndə 0-dan count-up olur. Rəqəmlərin yeri əvvəlcədən ayrılıb: layout shift yoxdur.
 */
@Component({
  selector: 'qn-impact-counters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="counters" aria-labelledby="impact-title">
      <h2 id="impact-title" class="visually-hidden" i18n>Canlı təsir</h2>
      <ul>
        @for (counter of counters; track counter.key) {
          <li>
            <span class="value" [attr.aria-hidden]="animating() ? 'true' : null">{{ shown()[counter.key] }}</span>
            @if (animating()) {
              <span class="visually-hidden">{{ final()[counter.key] }}</span>
            }
            <span class="label">{{ counter.label }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styleUrl: './impact-counters.css',
})
export class ImpactCounters {
  private readonly store = inject(HomeStore);
  protected readonly counters = COUNTERS;
  private readonly stats = computed(() => {
    const stats = this.store.stats();
    return stats.state === 'content' ? stats.value : null;
  });
  /** Ekranda görünən dəyərlər (count-up zamanı dəyişir). */
  protected readonly shown = signal<Record<keyof PublicStatsDto, string>>(this.texts(null));
  /** Ekran oxuyucusu üçün son dəyərlər. */
  protected readonly final = signal<Record<keyof PublicStatsDto, string>>(this.texts(null));
  protected readonly animating = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const destroyRef = inject(DestroyRef);
    // Xətada yer tutucu "—" qalır.
    effect(() => {
      const stats = this.stats();
      this.final.set(this.texts(stats));
      if (!this.animating()) this.shown.set(this.texts(stats));
    });

    afterNextRender(() => {
      const win = host.nativeElement.ownerDocument.defaultView;
      if (prefersReducedMotion(win) || !win || !('IntersectionObserver' in win)) return;
      let frame = 0;
      const observer = new IntersectionObserver(
        (entries) => {
          const stats = this.stats();
          if (!stats || !entries.some((e) => e.isIntersecting)) return;
          observer.disconnect();
          const start = win.performance.now();
          this.animating.set(true);
          const step = (now: number) => {
            const k = easeOut((now - start) / COUNT_UP_MS);
            this.shown.set(this.texts(stats, k));
            if (k < 1) frame = win.requestAnimationFrame(step);
            else this.animating.set(false);
          };
          frame = win.requestAnimationFrame(step);
        },
        { threshold: 0.4 },
      );
      observer.observe(host.nativeElement);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        win.cancelAnimationFrame(frame);
      });
    });
  }

  private texts(stats: PublicStatsDto | null, factor = 1): Record<keyof PublicStatsDto, string> {
    const text = (key: keyof PublicStatsDto) => (stats ? formatCount(stats[key] * factor) : '—');
    return { treatsToday: text('treatsToday'), peopleTreated: text('peopleTreated'), partnerBusinesses: text('partnerBusinesses') };
  }
}
