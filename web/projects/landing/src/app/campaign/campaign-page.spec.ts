import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL, type PublicCampaignDto } from '@qonaqet/api-client';
import { CampaignPage } from './campaign-page';
import { bannerUrl } from './campaign.store';

const campaign = (patch: Partial<PublicCampaignDto> = {}): PublicCampaignDto => ({
  id: 'c1', title: 'Ramazan süfrəsi', slug: 'ramazan', description: 'İftar', bannerFileId: null, categoryName: 'Hamı', sponsorName: null,
  startsAt: '2027-02-20T00:00:00Z', endsAt: '2027-03-20T20:00:00Z', goalQepik: 500000, raisedQepik: 325000, progressPercent: 65, isEnded: false,
  ...patch,
});

describe('CampaignPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '' }],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function render(slug: string, respond: (req: ReturnType<HttpTestingController['expectOne']>) => void) {
    const fixture = TestBed.createComponent(CampaignPage);
    fixture.componentRef.setInput('slug', slug);
    fixture.detectChanges();
    respond(http.expectOne(`/api/v1/public/campaigns/${slug}`));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('aktiv: tərəqqi, məbləğlər, ianə üçün tətbiq linkləri; OG şəkli ümumi kampaniya şəkli', async () => {
    const root = await render('ramazan', (r) => r.flush(campaign()));
    expect(root.querySelector('h1')!.textContent).toBe('Ramazan süfrəsi');
    expect(root.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow')).toBe('65');
    expect(root.querySelector('.stores a')).not.toBeNull();
    expect(document.head.querySelector('meta[property="og:image"]')!.getAttribute('content')).toContain('/og/campaign.png');
  });

  it('bitmiş: arxiv nişanı, ianə yoxdur, banner OG şəkli olur, 100%-dən çox tərəqqi kəsilir', async () => {
    const root = await render('novruz', (r) => r.flush(campaign({ slug: 'novruz', isEnded: true, bannerFileId: 'f1', progressPercent: 114 })));
    expect(root.querySelector('.badge')!.textContent).toContain('Arxiv');
    expect(root.querySelector('.stores')).toBeNull();
    expect(root.querySelector('img.banner')!.getAttribute('src')).toBe('/api/v1/files/f1');
    expect((root.querySelector('.fill') as HTMLElement).style.getPropertyValue('--progress')).toBe('1');
    expect(document.head.querySelector('meta[property="og:image"]')!.getAttribute('content')).toContain('/api/v1/files/f1');
  });

  it('404 → "tapılmadı", digər xəta → yenidən cəhd', async () => {
    let root = await render('yox', (r) => r.flush({ code: 'campaign_not_found' }, { status: 404, statusText: 'Not Found' }));
    expect(root.querySelector('h1')!.textContent).toContain('tapılmadı');
    root = await render('xeta', (r) => r.flush({}, { status: 500, statusText: 'Error' }));
    expect(root.querySelector('button.retry')).not.toBeNull();
  });

  it('kateqoriya adı yoxdursa (həssas) göstərilmir', async () => {
    const root = await render('qazi', (r) => r.flush(campaign({ slug: 'qazi', categoryName: null })));
    expect(root.textContent).not.toContain('Kimlər üçün');
  });

  it('bannerUrl', () => {
    expect(bannerUrl(null)).toBeNull();
    expect(bannerUrl('a b')).toBe('/api/v1/files/a%20b');
  });
});
