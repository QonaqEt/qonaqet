import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import type { LedgerEntryType } from '@qonaqet/api-client';
import { Button, Pager, Stat } from '@qonaqet/ui';
import { formatBakuDateTime, formatQepik } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { LEDGER_PAGE_SIZE, LedgerStore } from './ledger.store';

/** Ledger yazı növlərinin biznes üçün adları. */
export const LEDGER_TYPE_LABELS: Record<LedgerEntryType, string> = {
  RedemptionCredit: 'Təhvil gəliri',
  Commission: 'Komissiya',
  Payout: 'Ödəniş (bank köçürməsi)',
  Refund: 'Geri qaytarma',
  PoolDeposit: 'Hovuza köçürmə',
  PoolReserve: 'Hovuz rezervi',
  PoolRelease: 'Hovuz rezervinin azad olunması',
  CampaignRollover: 'Kampaniya qalığı',
  GiftExpiryDonation: 'Vaxtı bitmiş hədiyyənin bağışı',
  PartnerTopUp: 'Partnyor balansının artırılması',
  PartnerIssue: 'Partnyor hədiyyəsi',
};

/** Balans və ödənişlər (E17-T07): cari balans, ledger yazıları, admin-in qeyd etdiyi ödənişlər. Yalnız sahib. */
@Component({
  selector: 'qn-ledger-page',
  imports: [Button, Pager, Stat],
  providers: [LedgerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ledger-page.html',
  styleUrls: ['../page.css', './ledger-page.css'],
})
export class LedgerPage {
  protected readonly store = inject(LedgerStore);
  private readonly context = inject(BusinessContext);
  protected readonly pageSize = LEDGER_PAGE_SIZE;
  protected readonly formatQepik = formatQepik;
  protected readonly formatTime = formatBakuDateTime;
  protected readonly typeLabel = (type: LedgerEntryType) => LEDGER_TYPE_LABELS[type] ?? type;
  protected readonly balance = computed(() => {
    const value = this.store.balanceQepik();
    return value === null ? '—' : formatQepik(value);
  });

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId())
        untracked(() => {
          void this.store.loadLedger();
          void this.store.loadPayouts();
        });
    });
  }

  /** Mənfi məbləğ (komissiya, ödəniş) mənfi işarə ilə. */
  protected signed(amount: number): string {
    return amount < 0 ? `−${formatQepik(-amount)}` : formatQepik(amount);
  }
}
