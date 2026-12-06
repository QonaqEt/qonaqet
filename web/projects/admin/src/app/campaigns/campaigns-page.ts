import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CampaignDto, CampaignStatus } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDay, formatQepik } from '@qonaqet/util';
import { CampaignLookups, CampaignsStore } from './campaigns.store';

export const CAMPAIGN_STATUS: Record<CampaignStatus, string> = { Draft: 'Qaralama', Active: 'Aktiv', Ended: 'Bitib' };

/** Kampaniyalar (E18-T04): siyahı, yaratma/redaktə və aktivləşdirmə. Bitmə və qalığın əsas hovuza köçməsi fon işindədir. */
@Component({
  selector: 'qn-campaigns-page',
  imports: [Button, RouterLink],
  providers: [CampaignsStore, CampaignLookups],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaigns-page.html',
  styleUrls: ['../page.css'],
})
export class CampaignsPage {
  protected readonly store = inject(CampaignsStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly statusLabels = CAMPAIGN_STATUS;
  protected readonly statuses = Object.keys(CAMPAIGN_STATUS) as CampaignStatus[];
  protected readonly money = formatQepik;
  protected readonly formatDay = formatBakuDay;

  constructor() {
    void this.store.load();
  }

  protected setStatus(value: string): void {
    this.store.status.set(value as CampaignStatus | '');
    void this.store.load();
  }

  /** endsAt eksklüzivdir: son gün göstərilir. */
  protected lastDay(campaign: CampaignDto): string {
    return formatBakuDay(new Date(campaign.endsAt).getTime() - 1);
  }

  protected async activate(campaign: CampaignDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Kampaniya aktivləşdirilsin?',
      message: `"${campaign.title}" ana səhifədə görünəcək və ianə qəbul edəcək; öz hovuzu yaranır. Aktiv kampaniyanın kateqoriyası dəyişmir.`,
      confirmLabel: 'Aktivləşdir',
    });
    if (ok) await this.store.activate(campaign);
  }
}
