import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { Alert, OperationalSnapshot } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { formatBakuDateTime } from '@qonaqet/util';
import { MonitoringStore } from './monitoring.store';

/** Xəbərdarlıq qaydasının admin üçün adı (kod: AlertRules, backend). */
export const ALERT_RULES: Record<string, string> = {
  payment_failure_rate: 'Ödəniş uğursuzluğu',
  outbox_lag: 'Outbox geriliyi',
  webhook_failures: 'Webhook uğursuzluqları',
  ledger_mismatch: 'Ledger uyğunsuzluğu',
  reconciliation_missing: 'Uzlaşdırma işləmir',
  job_failures: 'Fon işi uğursuzluğu',
  backup_failed: 'Backup uğursuz',
  backup_stale: 'Backup köhnədir',
  disk_low: 'Disk dolur',
};

interface Tile {
  label: string;
  value: string;
  hint: string;
  rules: string[];
}

const minutes = (seconds: number | null | undefined) => (seconds == null ? '0' : `${Math.round(seconds / 60)} dəq`);
const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** Əməliyyat göstəriciləri: hər kafel öz qaydasına bağlıdır; qayda aktivdirsə kafel vurğulanır. */
@Component({
  selector: 'qn-monitoring-page',
  imports: [Button],
  providers: [MonitoringStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './monitoring-page.html',
  styleUrls: ['../page.css', './monitoring-page.css'],
})
export class MonitoringPage {
  protected readonly store = inject(MonitoringStore);
  protected readonly formatDateTime = formatBakuDateTime;
  protected readonly alerts = computed<Alert[]>(() => this.store.status()?.alerts ?? []);
  protected readonly tiles = computed(() => {
    const s = this.store.status()?.snapshot;
    return s ? tilesFor(s) : [];
  });
  private readonly active = computed(() => new Set(this.alerts().map((a) => a.rule)));

  constructor() {
    void this.store.load();
  }

  protected ruleLabel(rule: string): string {
    return ALERT_RULES[rule] ?? rule;
  }

  protected firing(tile: Tile): boolean {
    return tile.rules.some((r) => this.active().has(r));
  }
}

function tilesFor(s: OperationalSnapshot): Tile[] {
  const paymentSample = s.paymentsPaidLastHour + s.paymentsFailedLastHour;
  return [
    {
      label: 'Ödənişlər (1 saat)',
      value: `${s.paymentsFailedLastHour} / ${paymentSample}`,
      hint: `uğursuz / cəmi · ${percent(paymentSample ? s.paymentsFailedLastHour / paymentSample : 0)}`,
      rules: ['payment_failure_rate'],
    },
    {
      label: 'Outbox (Postgres)',
      value: String(s.postgresOutboxPending),
      hint: `gözləyir · ən köhnəsi ${minutes(s.postgresOutboxOldestSeconds)}`,
      rules: ['outbox_lag'],
    },
    {
      label: 'Outbox (Mongo)',
      value: String(s.mongoOutboxPending),
      hint: `gözləyir · ən köhnəsi ${minutes(s.mongoOutboxOldestSeconds)}`,
      rules: ['outbox_lag'],
    },
    { label: 'Webhook (1 saat)', value: String(s.webhookDeliveriesFailedLastHour), hint: 'uğursuz çatdırılma', rules: ['webhook_failures'] },
    {
      label: 'Ledger uzlaşdırması',
      value: String(s.lastReconciliationMismatches ?? '—'),
      hint: s.lastReconciliationAt ? `fərq · ${formatBakuDateTime(s.lastReconciliationAt)}` : 'hələ işləməyib',
      rules: ['ledger_mismatch', 'reconciliation_missing'],
    },
    {
      label: 'Fon işləri (1 saat)',
      value: String(s.failedJobsLastHour.length),
      hint: s.failedJobsLastHour.length ? s.failedJobsLastHour.join(', ') : 'uğursuz iş yoxdur',
      rules: ['job_failures'],
    },
    {
      label: 'Backup',
      value: s.backupMonitored ? (s.backupLastSuccessAt ? formatBakuDateTime(s.backupLastSuccessAt) : 'yoxdur') : 'izlənmir',
      hint: s.backupLastFailureAt ? `son uğursuz: ${formatBakuDateTime(s.backupLastFailureAt)}` : 'son uğurlu backup',
      rules: ['backup_failed', 'backup_stale'],
    },
    ...s.disks.map((d) => ({
      label: `Disk ${d.path}`,
      value: percent(d.freeRatio),
      hint: `boş · ${(d.freeBytes / 1e9).toFixed(1)} GB`,
      rules: ['disk_low'],
    })),
  ];
}
