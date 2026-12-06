import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button } from './button';

@Component({
  imports: [Button],
  template: `<button qnButton [variant]="variant()" [loading]="loading()" type="button">Təhvil ver</button>`,
})
class Host {
  readonly variant = signal<'primary' | 'danger'>('primary');
  readonly loading = signal(false);
}

describe('Button', () => {
  it('variant sinfini qoyur, loading düyməni bağlayır', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.classList).toContain('qn-button--primary');
    expect(button.disabled).toBe(false);

    fixture.componentInstance.loading.set(true);
    fixture.componentInstance.variant.set('danger');
    await fixture.whenStable();
    expect(button.classList).toContain('qn-button--danger');
    expect(button.classList).toContain('qn-button--loading');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent).toContain('Təhvil ver');
  });
});
