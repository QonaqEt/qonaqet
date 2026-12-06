import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

/** Bir seriyalı qrafikin nöqtəsi: kateqoriya (x) və dəyər (y). */
export interface ChartPoint {
  label: string;
  value: number;
}

type EChartsInstance = {
  setOption(option: unknown, notMerge?: boolean): void;
  resize(): void;
  dispose(): void;
};

/** echarts yalnız lazım olanda yüklənir (tree-shaken: bar/line, grid, tooltip, SVG renderer). */
async function loadECharts(): Promise<{ init(el: HTMLElement, theme?: null, opts?: { renderer: 'svg' }): EChartsInstance }> {
  const [core, charts, components, renderers] = await Promise.all([
    import('echarts/core'),
    import('echarts/charts'),
    import('echarts/components'),
    import('echarts/renderers'),
  ]);
  core.use([charts.BarChart, charts.LineChart, components.GridComponent, components.TooltipComponent, renderers.SVGRenderer]);
  return core as unknown as { init(el: HTMLElement, theme?: null, opts?: { renderer: 'svg' }): EChartsInstance };
}

/** CSS dəyişənini oxuyur (rənglər yalnız design token-lərdən). */
function token(el: HTMLElement, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

/**
 * `qn-chart`: echarts üzərində nazik wrapper (UI guidelines → Component library). Bir seriya, bir ox; rəng design token-dən,
 * tooltip hover/fokusda dəyəri göstərir. Qrafik dəyəri yalnız rənglə vermir: `summary` ekran oxuyucusu üçün, cədvəl görünüşü səhifədədir.
 */
@Component({
  selector: 'qn-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'summary()' },
  template: `<div #canvas class="canvas" [style.height.px]="height()"></div>
    @if (empty()) {
      <p class="empty">{{ emptyText() }}</p>
    }`,
  styles: `
    :host {
      position: relative;
      display: block;
    }
    .canvas {
      width: 100%;
    }
    .empty {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      margin: 0;
      color: var(--qn-color-text-muted);
    }
  `,
})
export class Chart {
  readonly type = input<'bar' | 'line'>('bar');
  readonly points = input.required<readonly ChartPoint[]>();
  /** Ekran oxuyucusu üçün qısa xülasə ("30 gündə təhvil dəyəri, cəmi 120 ₼"). */
  readonly summary = input.required<string>();
  readonly height = input(240);
  readonly valueFormatter = input<(value: number) => string>((value) => String(value));
  readonly emptyText = input('Bu dövr üçün məlumat yoxdur.');

  protected readonly empty = computed(() => this.points().every((p) => p.value === 0));
  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly instance = signal<EChartsInstance | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    let disposed = false;
    afterNextRender(async () => {
      const echarts = await loadECharts();
      if (disposed) return;
      const chart = echarts.init(this.canvas().nativeElement, null, { renderer: 'svg' });
      this.instance.set(chart);
      const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => chart.resize());
      observer?.observe(this.host.nativeElement);
      destroyRef.onDestroy(() => observer?.disconnect());
    });
    destroyRef.onDestroy(() => {
      disposed = true;
      this.instance()?.dispose();
    });

    effect(() => {
      const chart = this.instance();
      if (chart) chart.setOption(this.option(), true);
    });
  }

  private option(): unknown {
    const el = this.host.nativeElement;
    const series = token(el, '--qn-color-brand-nar');
    const ink = token(el, '--qn-color-text-default');
    const muted = token(el, '--qn-color-text-muted');
    const grid = token(el, '--qn-color-border-subtle');
    const surface = token(el, '--qn-color-surface-raised');
    const font = `${token(el, '--qn-font-family-ui')}, system-ui, sans-serif`;
    const format = this.valueFormatter();
    const points = this.points();
    return {
      animation: !matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      textStyle: { fontFamily: font, color: muted },
      grid: { left: 8, right: 8, top: 16, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: this.type() === 'line' ? 'line' : 'shadow' },
        backgroundColor: surface,
        borderColor: grid,
        textStyle: { color: ink, fontFamily: font },
        valueFormatter: (value: number) => format(value),
      },
      xAxis: {
        type: 'category',
        data: points.map((p) => p.label),
        axisLine: { lineStyle: { color: grid } },
        axisTick: { show: false },
        axisLabel: { color: muted, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: grid } },
        axisLabel: { color: muted, formatter: (value: number) => format(value) },
      },
      series: [
        this.type() === 'line'
          ? { type: 'line', data: points.map((p) => p.value), lineStyle: { width: 2, color: series }, itemStyle: { color: series }, symbolSize: 8 }
          : { type: 'bar', data: points.map((p) => p.value), itemStyle: { color: series, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 24 },
      ],
    };
  }
}
