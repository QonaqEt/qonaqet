import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import type { LeaderboardPeriodType, ScoreSubjectType } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, parseAznToQepik, qepikToAznInput } from '@qonaqet/util';
import { LeaderboardStore } from './leaderboard.store';
import { currentPeriodKey, isValidPeriodKey } from './period-key';

type PointField = 'giftItemUnit' | 'giftVoucherStep' | 'donorClaim' | 'businessClaim' | 'corporateGift' | 'corporateClaim';

export const POINT_FIELDS: { key: PointField; label: string; hint: string }[] = [
  { key: 'giftItemUnit', label: 'Hədiyyə: hər məhsul', hint: 'Göndərənə, istifadə olunan hər məhsul vahidi üçün.' },
  { key: 'giftVoucherStep', label: 'Hədiyyə: vauçer addımı', hint: 'Göndərənə, istifadə olunan vauçerin hər başlanmış addımı üçün.' },
  { key: 'donorClaim', label: 'Donor: hər claim', hint: 'Remote, hovuz və kampaniya ısmarlaları.' },
  { key: 'businessClaim', label: 'Biznes: hər claim', hint: 'Gündəlik və askıda təkliflər.' },
  { key: 'corporateGift', label: 'Şirkət: hər hədiyyə', hint: 'İstifadə olunan korporativ hədiyyə.' },
  { key: 'corporateClaim', label: 'Şirkət: hər claim', hint: 'Şirkətin kampaniyası ilə maliyyələşən claim.' },
];

const SUBJECTS: Record<ScoreSubjectType, string> = { User: 'İnsanlar', Business: 'Bizneslər', Corporate: 'Şirkətlər' };
const PERIODS: Record<LeaderboardPeriodType, string> = { Week: 'Həftə', Month: 'Ay', AllTime: 'Bütün zamanlar' };

/** Reytinq moderasiyası (E18-T05): xal dəyərləri və lövhənin score_events-dən yenidən hesablanması. */
@Component({
  selector: 'qn-leaderboard-page',
  imports: [Button],
  providers: [LeaderboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leaderboard-page.html',
  styleUrls: ['../page.css'],
})
export class LeaderboardPage {
  protected readonly store = inject(LeaderboardStore);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly fields = POINT_FIELDS;
  protected readonly subjectLabels = SUBJECTS;
  protected readonly subjects = Object.keys(SUBJECTS) as ScoreSubjectType[];
  protected readonly periodLabels = PERIODS;
  protected readonly periods = Object.keys(PERIODS) as LeaderboardPeriodType[];
  protected readonly formatDateTime = formatBakuDateTime;

  protected readonly draft = signal<Record<PointField | 'step', string>>({
    giftItemUnit: '', giftVoucherStep: '', donorClaim: '', businessClaim: '', corporateGift: '', corporateClaim: '', step: '',
  });
  protected readonly submitted = signal(false);
  protected readonly errors = computed(() => {
    if (!this.submitted()) return {} as Partial<Record<PointField | 'step', string>>;
    const d = this.draft();
    const e: Partial<Record<PointField | 'step', string>> = {};
    for (const f of POINT_FIELDS) {
      const n = Number(d[f.key]);
      if (!/^\d+$/.test(d[f.key].trim()) || n > 100) e[f.key] = 'Xal 0 ilə 100 arasında tam ədəd olmalıdır.';
    }
    const step = parseAznToQepik(d.step);
    if (step === null || step < 100 || step > 10_000) e.step = 'Addım 1 ilə 100 AZN arasında olmalıdır.';
    return e;
  });

  protected readonly subject = signal<ScoreSubjectType>('User');
  protected readonly period = signal<LeaderboardPeriodType>('Month');
  protected readonly periodKey = signal(currentPeriodKey('Month', new Date()));
  protected readonly periodKeyError = computed(() =>
    isValidPeriodKey(this.period(), this.periodKey().trim()) ? null : 'Format: həftə 2026-W49, ay 2026-12, bütün zamanlar all.',
  );

  constructor() {
    void this.store.load();
    effect(() => {
      const p = this.store.points();
      if (!p) return;
      this.draft.set({
        giftItemUnit: String(p.giftItemUnit), giftVoucherStep: String(p.giftVoucherStep), donorClaim: String(p.donorClaim),
        businessClaim: String(p.businessClaim), corporateGift: String(p.corporateGift), corporateClaim: String(p.corporateClaim),
        step: qepikToAznInput(p.giftVoucherStepQepik),
      });
    });
  }

  protected set(key: PointField | 'step', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected setPeriod(value: string): void {
    const type = value as LeaderboardPeriodType;
    this.period.set(type);
    this.periodKey.set(currentPeriodKey(type, new Date()));
  }

  protected async savePoints(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (Object.keys(this.errors()).length) return;
    const d = this.draft();
    const ok = await this.confirm.confirm({
      title: 'Xal dəyərləri dəyişsin?',
      message: 'Yeni dəyərlər bundan sonrakı təhvillərə tətbiq olunur; köhnə xallar dəyişmir.',
      confirmLabel: 'Saxla',
    });
    if (!ok) return;
    const saved = await this.store.savePoints({
      giftItemUnit: Number(d.giftItemUnit), giftVoucherStep: Number(d.giftVoucherStep), donorClaim: Number(d.donorClaim),
      businessClaim: Number(d.businessClaim), corporateGift: Number(d.corporateGift), corporateClaim: Number(d.corporateClaim),
      giftVoucherStepQepik: parseAznToQepik(d.step) ?? 0,
    });
    if (saved) this.submitted.set(false);
  }

  protected async recompute(event: Event): Promise<void> {
    event.preventDefault();
    if (this.periodKeyError()) return;
    await this.store.recompute({ subjectType: this.subject(), periodType: this.period(), periodKey: this.periodKey().trim() });
  }
}
