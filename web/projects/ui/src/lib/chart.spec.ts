import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Chart, type ChartPoint } from './chart';

@Component({
  imports: [Chart],
  template: `<qn-chart [points]="points()" summary="Günlük təhvil dəyəri" />`,
})
class Host {
  readonly points = signal<ChartPoint[]>([
    { label: '01.12', value: 0 },
    { label: '02.12', value: 0 },
  ]);
}

describe('Chart', () => {
  it('xülasəni ekran oxuyucusuna verir və boş dövrü bildirir', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const chart = (fixture.nativeElement as HTMLElement).querySelector('qn-chart')!;
    expect(chart.getAttribute('role')).toBe('img');
    expect(chart.getAttribute('aria-label')).toBe('Günlük təhvil dəyəri');
    expect(chart.textContent).toContain('Bu dövr üçün məlumat yoxdur.');

    fixture.componentInstance.points.set([{ label: '01.12', value: 500 }]);
    await fixture.whenStable();
    expect(chart.textContent).not.toContain('Bu dövr üçün məlumat yoxdur.');
  });
});
