import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import type { BusinessCertificateStatus, BusinessPlaceDto } from '@qonaqet/api-client';
import { Button, Stat } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { LeaderboardStore, monthName } from './leaderboard.store';

const CERTIFICATE_STATUS: Record<BusinessCertificateStatus, string> = { Pending: 'Hazırlanır', Ready: 'Hazırdır', Failed: 'Alınmadı' };

/** Reytinq (E17-T09): biznesin yeri (həftə, ay, keçən ay, bütün zamanlar) və "Ayın ən qonaqpərvər biznesi" sertifikatı. Yalnız sahib. */
@Component({
  selector: 'qn-leaderboard-page',
  imports: [Button, Stat],
  providers: [LeaderboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leaderboard-page.html',
  styleUrls: ['../page.css', './leaderboard-page.css'],
})
export class LeaderboardPage {
  protected readonly store = inject(LeaderboardStore);
  private readonly context = inject(BusinessContext);
  protected readonly monthName = monthName;
  protected readonly formatTime = formatBakuDateTime;
  protected readonly statusLabel = (status: BusinessCertificateStatus) => CERTIFICATE_STATUS[status];

  protected readonly places = computed(() => {
    let months = 0;
    return (this.store.standing()?.places ?? []).map((place) => ({ ...place, label: this.label(place, place.periodType === 'Month' ? months++ : 0) }));
  });
  /** Bu ay #1-dirsə: "Bu ayın ən qonaqpərvər biznesi" nişanı. */
  protected readonly isMonthWinner = computed(() => this.places().find((p) => p.periodType === 'Month')?.rank === 1);

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => void this.store.load());
    });
  }

  protected rank(place: BusinessPlaceDto): string {
    return place.rank ? `#${place.rank}` : 'Hələ xal yoxdur';
  }

  protected points(place: BusinessPlaceDto): string {
    return place.points ? `${place.points} xal` : 'Askıda və gündəlik təkliflər xal gətirir';
  }

  private label(place: BusinessPlaceDto, monthIndex: number): string {
    switch (place.periodType) {
      case 'Week':
        return 'Bu həftə';
      case 'Month':
        return monthIndex === 0 ? `Bu ay · ${monthName(place.periodKey)}` : `Keçən ay · ${monthName(place.periodKey)}`;
      default:
        return 'Bütün zamanlar';
    }
  }
}
