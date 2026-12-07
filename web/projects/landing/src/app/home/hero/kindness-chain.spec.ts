import { TestBed } from '@angular/core/testing';
import { APP_LINKS, storeFor } from '../../core/app-links';
import { KindnessChain, PEOPLE, prefersReducedMotion } from './kindness-chain';

describe('KindnessChain', () => {
  it('səhnə statik SVG kimi render olunur: xətt, insanlar, stəkan və ad', () => {
    const fixture = TestBed.createComponent(KindnessChain);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('svg')?.getAttribute('role')).toBe('img');
    expect(el.querySelector('title')?.textContent).toContain('xeyirxahlıq zənciri');
    expect(el.querySelectorAll('.person').length).toBe(PEOPLE.length);
    expect(el.querySelector('.chain')?.getAttribute('pathLength')).toBe('1');
    expect(el.querySelector('.glass .cup')).not.toBeNull();
  });

  it('prefers-reduced-motion oxunur', () => {
    const win = (matches: boolean) => ({ matchMedia: () => ({ matches }) }) as unknown as Window;
    expect(prefersReducedMotion(win(true))).toBe(true);
    expect(prefersReducedMotion(win(false))).toBe(false);
    expect(prefersReducedMotion(null)).toBe(false);
  });
});

describe('storeFor', () => {
  it('cihaza görə mağaza seçir', () => {
    expect(storeFor('Mozilla/5.0 (Linux; Android 14)')).toBe(APP_LINKS.googlePlay);
    expect(storeFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).toBe(APP_LINKS.appStore);
    expect(storeFor('Mozilla/5.0 (Windows NT 10.0)')).toBeNull();
  });
});
