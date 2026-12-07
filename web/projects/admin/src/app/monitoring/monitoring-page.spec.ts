import { render } from '../testing/render';
import { MonitoringPage } from './monitoring-page';

const snapshot = {
  at: '2026-12-07T08:00:00Z',
  paymentsPaidLastHour: 30,
  paymentsFailedLastHour: 10,
  postgresOutboxPending: 120,
  postgresOutboxOldestSeconds: 1200,
  mongoOutboxPending: 0,
  mongoOutboxOldestSeconds: null,
  webhookDeliveriesFailedLastHour: 0,
  lastReconciliationAt: '2026-12-07T03:00:00Z',
  lastReconciliationMismatches: 0,
  failedJobsLastHour: [],
  backupMonitored: true,
  backupLastSuccessAt: '2026-12-07T03:15:00Z',
  backupLastFailureAt: null,
  disks: [{ path: '/tmp', freeRatio: 0.42, freeBytes: 42_000_000_000 }],
};

describe('MonitoringPage', () => {
  it('aktiv xəbərdarlıqları və onlara bağlı kafelləri göstərir', async () => {
    const { http, root, stable } = await render(MonitoringPage);
    http.expectOne('/api/v1/admin/monitoring').flush({
      measuredAt: '2026-12-07T08:00:00Z',
      snapshot,
      alerts: [
        { rule: 'outbox_lag', severity: 'Critical', message: 'Postgres outbox geridədir' },
        { rule: 'payment_failure_rate', severity: 'Critical', message: '25%' },
      ],
    });
    await stable();
    const alerts = [...root.querySelectorAll('.alerts li')].map((li) => [...li.children].map((c) => c.textContent!.trim()).join(' '));
    expect(alerts).toEqual(['Kritik Outbox geriliyi Postgres outbox geridədir', 'Kritik Ödəniş uğursuzluğu 25%']);
    const firing = [...root.querySelectorAll('.tile.alert .label')].map((l) => l.textContent!.trim());
    expect(firing).toEqual(['Ödənişlər (1 saat)', 'Outbox (Postgres)', 'Outbox (Mongo)']);
    expect(root.textContent).toContain('Disk /tmp');
    expect(root.textContent).toContain('42%');
  });

  it('Worker ölçməyibsə bunu açıq deyir', async () => {
    const { http, root, stable } = await render(MonitoringPage);
    http.expectOne('/api/v1/admin/monitoring').flush({ measuredAt: null, snapshot: null, alerts: [] });
    await stable();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Worker işləmir');
  });

  it('xəta halında yenidən cəhd düyməsi var', async () => {
    const { http, root, stable } = await render(MonitoringPage);
    http.expectOne('/api/v1/admin/monitoring').flush({ code: 'x' }, { status: 500, statusText: 'Error' });
    await stable();
    expect(root.querySelector('[role="alert"] button')?.textContent).toContain('Yenidən cəhd et');
  });
});
