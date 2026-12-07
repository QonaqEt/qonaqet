import { ChangeDetectionStrategy, Component, RESPONSE_INIT, computed, effect, inject, input, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatBakuDay, formatQepik } from '@qonaqet/util';
import { APP_LINKS } from '../core/app-links';
import { Seo } from '../core/seo';
import { CAMPAIGN_OG_IMAGE, CampaignStore, bannerUrl } from './campaign.store';

/**
 * Kampaniya səhifəsi `/kampaniya/:slug` (SSR): məqsəd tərəqqisi, müddət, sponsor; bitmiş kampaniya arxiv kimi (ianə düyməsi yox,
 * qalığın ümumi hovuza keçdiyi izah olunur). Open Graph şəkli banner varsa banner, yoxdursa ümumi kampaniya şəkli.
 */
@Component({
  selector: 'qn-campaign-page',
  imports: [RouterLink],
  providers: [CampaignStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campaign-page.html',
  styleUrls: ['../page.css', './campaign-page.css'],
})
export class CampaignPage implements OnInit {
  protected readonly store = inject(CampaignStore);
  private readonly seo = inject(Seo);
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  readonly slug = input.required<string>();

  protected readonly campaign = this.store.campaign;
  protected readonly banner = computed(() => bannerUrl(this.campaign()?.bannerFileId));
  protected readonly fraction = computed(() => Math.min(100, Math.max(0, this.campaign()?.progressPercent ?? 0)) / 100);
  protected readonly links = APP_LINKS;
  protected readonly money = formatQepik;
  protected readonly day = formatBakuDay;

  constructor() {
    effect(() => {
      const slug = this.slug();
      const campaign = this.campaign();
      if (!campaign) {
        this.seo.set({ title: 'Kampaniya', description: 'QONAQET yardımlaşma kampaniyası', path: `/kampaniya/${slug}` });
        return;
      }
      this.seo.set({
        title: campaign.title,
        description: campaign.description.length > 160 ? `${campaign.description.slice(0, 157)}…` : campaign.description,
        path: `/kampaniya/${campaign.slug}`,
        image: bannerUrl(campaign.bannerFileId) ?? CAMPAIGN_OG_IMAGE,
      });
    });
    effect(() => {
      if (this.store.state() === 'not-found' && this.response) this.response.status = 404;
    });
  }

  ngOnInit(): void {
    void this.store.load(this.slug());
  }

  protected retry(): void {
    void this.store.load(this.slug());
  }
}
