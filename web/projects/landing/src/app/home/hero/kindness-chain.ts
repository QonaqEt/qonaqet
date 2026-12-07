import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';

/** Zəncirin xətti: həm SVG xətti, həm stəkanın CSS `offset-path`-i bunu istifadə edir. */
export const CHAIN_PATH = 'M40 330 C140 330 160 230 260 230 S400 130 560 110';

/** Xəttin üstündəki insanlar ("əllər"): xəttin seqment uc və orta nöqtələri. */
export const PEOPLE = [
  { x: 40, y: 330, tone: 'nar' },
  { x: 150, y: 280, tone: 'saffron' },
  { x: 260, y: 230, tone: 'mint' },
  { x: 387.5, y: 177.5, tone: 'nar' },
  { x: 560, y: 110, tone: 'saffron' },
] as const;

/** Hərəkəti azalt istəyən istifadəçi üçün animasiya yüklənmir. */
export function prefersReducedMotion(win: Window | null | undefined): boolean {
  return !!win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** İlk istifadəçi hərəkəti və ya səhifə yükləndikdən sonra `STEAM_DELAY_MS` boş vaxt — hansı əvvəl olsa. */
export const STEAM_DELAY_MS = 10_000;

export function whenIdle(win: Window, run: () => void): () => void {
  const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let done = false;
  const fire = () => {
    if (done) return;
    done = true;
    cancel();
    run();
  };
  const cancel = () => {
    if (timer !== undefined) win.clearTimeout(timer);
    for (const name of events) win.removeEventListener(name, fire);
  };
  for (const name of events) win.addEventListener(name, fire, { once: true, passive: true });
  const schedule = () => {
    timer = win.setTimeout(() => {
      if ('requestIdleCallback' in win) win.requestIdleCallback(fire, { timeout: 2000 });
      else fire();
    }, STEAM_DELAY_MS);
  };
  if (win.document.readyState === 'complete') schedule();
  else win.addEventListener('load', schedule, { once: true });
  return () => {
    done = true;
    cancel();
  };
}

/**
 * "Xeyirxahlıq zənciri": buğlanan armudu stəkan əldən-ələ keçir, xətt scroll ilə çəkilir.
 * Səhnə SSR-də statik SVG kimi gəlir (layout shift yoxdur); scroll animasiyası yalnız CSS-dir
 * (`animation-timeline: scroll()`), buğ isə lottie-web ilə yalnız brauzerdə, görünəndə lazy yüklənir.
 */
@Component({
  selector: 'qn-kindness-chain',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="scene" viewBox="0 0 600 420" role="img" aria-labelledby="chain-title">
      <title id="chain-title" i18n>Bir stəkan çay əldən-ələ keçir: xeyirxahlıq zənciri</title>
      <path class="track" [attr.d]="path" pathLength="1" />
      <path class="chain" [attr.d]="path" pathLength="1" />
      @for (person of people; track $index) {
        <g [class]="'person tone-' + person.tone" [style.--i]="$index">
          <circle [attr.cx]="person.x" [attr.cy]="person.y - 52" r="14" />
          <path [attr.d]="torso(person.x, person.y)" />
          <circle class="hand" [attr.cx]="person.x" [attr.cy]="person.y" r="7" />
        </g>
      }
      <g class="glass">
        <g class="steam" [class.live]="steamReady()">
          <path d="M-8 -62 q4 -6 0 -12 q-4 -6 0 -12" />
          <path d="M0 -66 q4 -6 0 -12 q-4 -6 0 -12" />
          <path d="M8 -62 q4 -6 0 -12 q-4 -6 0 -12" />
        </g>
        <foreignObject x="-20" y="-108" width="40" height="56" aria-hidden="true">
          <div #steam class="lottie"></div>
        </foreignObject>
        <ellipse class="saucer" cx="0" cy="-6" rx="22" ry="5" />
        <path class="cup" d="M-12 -52 C-12 -42 -5 -38 -8 -28 C-12 -18 -10 -9 0 -8 C10 -9 12 -18 8 -28 C5 -38 12 -42 12 -52 Z" />
        <path class="tea" d="M-9 -36 C-12 -24 -10 -11 0 -10 C10 -11 12 -24 9 -36 Z" />
      </g>
    </svg>
  `,
  styleUrl: './kindness-chain.css',
})
export class KindnessChain {
  protected readonly path = CHAIN_PATH;
  protected readonly people = PEOPLE;
  protected readonly steamReady = signal(false);
  private readonly steam = viewChild.required<ElementRef<HTMLElement>>('steam');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const win = host.nativeElement.ownerDocument.defaultView;
      if (prefersReducedMotion(win) || !win || !('IntersectionObserver' in win)) return;
      let stop: (() => void) | undefined;
      let cancelIdle: (() => void) | undefined;
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        // Buğ dekorativdir: lottie yalnız səhifə boşalanda (və ya ilk toxunuşda) yüklənir — ilk render və TBT-yə təsir etmir.
        cancelIdle = whenIdle(win, () => void this.startSteam().then((destroy) => (stop = destroy)));
      });
      observer.observe(host.nativeElement);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        cancelIdle?.();
        stop?.();
      });
    });
  }

  /** lottie-web yalnız indi yüklənir (ayrı chunk); uğursuz olsa statik buğ qalır. */
  private async startSteam(): Promise<() => void> {
    try {
      const { default: lottie } = await import('lottie-web/build/player/esm/lottie_light.min.js');
      const animation = lottie.loadAnimation({
        container: this.steam().nativeElement,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        path: '/lottie/steam.json',
      });
      this.steamReady.set(true);
      return () => animation.destroy();
    } catch {
      return () => undefined;
    }
  }

  protected torso(x: number, y: number): string {
    return `M${x - 22} ${y + 4} Q${x - 22} ${y - 34} ${x} ${y - 34} Q${x + 22} ${y - 34} ${x + 22} ${y + 4} Z`;
  }
}
