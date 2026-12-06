import { TestBed } from '@angular/core/testing';
import { PageSkeleton } from './page-skeleton';

describe('PageSkeleton', () => {
  it('başlığı və təsviri göstərir', async () => {
    const fixture = TestBed.createComponent(PageSkeleton);
    fixture.componentRef.setInput('title', 'Kataloq');
    fixture.componentRef.setInput('description', 'Məhsullar');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toBe('Kataloq');
    expect(el.textContent).toContain('Məhsullar');
    expect(el.textContent).toContain('Bu bölmə hazırlanır.');
  });
});
