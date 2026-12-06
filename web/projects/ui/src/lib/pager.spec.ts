import { TestBed } from '@angular/core/testing';
import { Pager } from './pager';

describe('Pager', () => {
  it('bir səhifədə gizlidir, çox səhifədə sərhədlərdə düymələri bağlayır', async () => {
    const fixture = TestBed.createComponent(Pager);
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('pageSize', 20);
    fixture.componentRef.setInput('total', 20);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('button').length).toBe(0);

    const pages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => pages.push(p));
    fixture.componentRef.setInput('total', 45);
    await fixture.whenStable();
    const [prev, next] = [...root.querySelectorAll('button')];
    expect(root.textContent).toContain('Səhifə 1 / 3');
    expect(prev.disabled).toBe(true);
    next.click();
    expect(pages).toEqual([2]);
  });
});
