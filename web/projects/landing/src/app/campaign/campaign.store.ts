import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { PublicSiteApi, type PublicCampaignDto } from '@qonaqet/api-client';

export type CampaignViewState = 'loading' | 'content' | 'not-found' | 'error';

/**
 * Kampaniya səhifəsinin vəziyyəti (SSR-də yüklənir, transfer cache ilə brauzerə ötürülür). `subscribe` sinxron işləyir:
 * hidrasiya zamanı keşlənmiş cavab ilk render-dən əvvəl yazılır, "yüklənir" vəziyyəti görünmür (CLS = 0).
 */
@Injectable()
export class CampaignStore {
  private readonly api = inject(PublicSiteApi);

  readonly campaign = signal<PublicCampaignDto | null>(null);
  readonly state = signal<CampaignViewState>('loading');

  load(slug: string): void {
    this.state.set('loading');
    this.api.campaign({ slug }).subscribe({
      next: (campaign) => {
        this.campaign.set(campaign);
        this.state.set('content');
      },
      error: (error: unknown) => this.state.set(error instanceof HttpErrorResponse && error.status === 404 ? 'not-found' : 'error'),
    });
  }
}

/** Banner faylı (ictimai) API-nin fayl endpoint-indən; landing origin-i `/api`-ni backend-ə ötürür. */
export function bannerUrl(fileId: string | null | undefined): string | null {
  return fileId ? `/api/v1/files/${encodeURIComponent(fileId)}` : null;
}

export const CAMPAIGN_OG_IMAGE = '/og/campaign.png';
