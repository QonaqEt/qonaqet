import { TestBed } from '@angular/core/testing';
import { type GiftBusinessDto } from '@qonaqet/api-client';
import { BusinessMap, osmEmbedUrl, osmLink } from './business-map';

const business = (id: string, latitude: number, longitude: number): GiftBusinessDto => ({
  id,
  name: `Biznes ${id}`,
  slug: id,
  address: 'Bakı',
  latitude,
  longitude,
});

describe('osmEmbedUrl', () => {
  it('biznes yoxdursa xəritə yoxdur', () => {
    expect(osmEmbedUrl([])).toBeNull();
  });

  it('tək biznesdə marker qoyur', () => {
    const url = osmEmbedUrl([business('a', 40.377, 49.847)])!;
    expect(url.startsWith('https://www.openstreetmap.org/export/embed.html?bbox=49.83700,40.36700,49.85700,40.38700')).toBe(true);
    expect(url).toContain('&marker=40.37700,49.84700');
  });

  it('bir neçə biznesdə hamısını əhatə edir, marker qoymur', () => {
    const url = osmEmbedUrl([business('a', 40.3, 49.8), business('b', 40.4, 49.9)])!;
    expect(url).toContain('bbox=49.79000,40.29000,49.91000,40.41000');
    expect(url).not.toContain('marker');
  });
});

describe('BusinessMap', () => {
  it('siyahı və "Xəritədə aç" linkləri; iframe referrer ötürmür', () => {
    const fixture = TestBed.createComponent(BusinessMap);
    fixture.componentRef.setInput('businesses', [business('a', 40.377, 49.847)]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li strong')?.textContent).toBe('Biznes a');
    expect(el.querySelector('a')?.getAttribute('href')).toBe(osmLink(business('a', 40.377, 49.847)));
    expect(el.querySelector('a')?.getAttribute('rel')).toContain('noreferrer');
    expect(el.querySelector('iframe')?.getAttribute('referrerpolicy')).toBe('no-referrer');
  });
});
