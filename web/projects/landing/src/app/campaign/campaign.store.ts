import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { PublicSiteApi, type PublicCampaignDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';

export type CampaignViewState = 'loading' | 'content' | 'not-found' | 'error';

/** Kampaniya səhifəsinin vəziyyəti (SSR-də yüklənir, transfer cache ilə brauzerə ötürülür). */
@Injectable()
export class CampaignStore {
  private readonly api = inject(PublicSiteApi);

  readonly campaign = signal<PublicCampaignDto | null>(null);
  readonly state = signal<CampaignViewState>('loading');

  async load(slug: string): Promise<void> {
    this.state.set('loading');
    try {
      this.campaign.set(await firstValueFrom(this.api.campaign({ slug })));
      this.state.set('content');
    } catch (error) {
      this.state.set(error instanceof HttpErrorResponse && error.status === 404 ? 'not-found' : 'error');
    }
  }
}

/** Banner faylı (ictimai) API-nin fayl endpoint-indən; landing origin-i `/api`-ni backend-ə ötürür. */
export function bannerUrl(fileId: string | null | undefined): string | null {
  return fileId ? `/api/v1/files/${encodeURIComponent(fileId)}` : null;
}

export const CAMPAIGN_OG_IMAGE = '/og/campaign.png';
