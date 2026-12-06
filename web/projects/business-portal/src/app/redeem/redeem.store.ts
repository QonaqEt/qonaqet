import { Injectable, computed, inject, signal } from '@angular/core';
import {
  BusinessPanelApi,
  BusinessRedeemApi,
  type BusinessRedemptionItemDto,
  type BusinessRedemptionsDayDto,
  type CodeRequest,
  type RedemptionPreviewDto,
} from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

/** Geri alma pəncərəsi (backend: 15 dəqiqə). */
export const REVERSE_WINDOW_MS = 15 * 60_000;

export type RedeemPhase = 'enter' | 'checking' | 'preview' | 'redeeming' | 'done';

/** Hədiyyədə seçim: məhsul sətirlərinin miqdarı və ya vauçer məbləği (qəpik). */
export interface RedeemSelection {
  lines?: { catalogItemId: string; qty: number }[];
  amountQepik?: number;
}

/**
 * "Kod yoxla / Təhvil ver" axını: kod → önizləmə → seçim → təhvil → qəbz; üstəlik bugünkü təhvillər və 15 dəqiqəlik geri alma.
 * Yalnız generasiya olunmuş API servislərini çağırır.
 */
@Injectable()
export class RedeemStore {
  private readonly redeemApi = inject(BusinessRedeemApi);
  private readonly panelApi = inject(BusinessPanelApi);
  private readonly context = inject(BusinessContext);

  readonly phase = signal<RedeemPhase>('enter');
  readonly code = signal('');
  readonly preview = signal<RedemptionPreviewDto | null>(null);
  readonly receipt = signal<RedemptionPreviewDto | null>(null);
  readonly error = signal<string | null>(null);

  readonly recent = signal<BusinessRedemptionsDayDto | null>(null);
  readonly recentState = signal<'loading' | 'ready' | 'error'>('loading');
  readonly reversing = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  /** Geri alınmış təhvillərin id-ləri (geri alma yazılarından). */
  private readonly reversedIds = computed(
    () => new Set((this.recent()?.items ?? []).map((i) => i.reversesId).filter((id): id is string => !!id)),
  );

  private businessId(): string {
    const id = this.context.businessId();
    if (!id) throw new Error('Biznes seçilməyib.');
    return id;
  }

  async check(rawCode: string): Promise<void> {
    const code = rawCode.trim();
    if (!code || this.phase() === 'checking') return;
    this.code.set(code);
    this.phase.set('checking');
    this.error.set(null);
    this.receipt.set(null);
    try {
      this.preview.set(await firstValueFrom(this.redeemApi.preview({ businessId: this.businessId() }, { code })));
      this.phase.set('preview');
    } catch (error) {
      this.preview.set(null);
      this.error.set(errorMessage(error));
      this.phase.set('enter');
    }
  }

  async redeem(selection: RedeemSelection = {}): Promise<void> {
    if (this.phase() !== 'preview') return;
    this.phase.set('redeeming');
    this.error.set(null);
    const body: CodeRequest = { code: this.code(), lines: selection.lines ?? null, amountQepik: selection.amountQepik ?? null };
    try {
      this.receipt.set(await firstValueFrom(this.redeemApi.redeem({ businessId: this.businessId() }, body)));
      this.preview.set(null);
      this.phase.set('done');
      void this.loadRecent();
    } catch (error) {
      this.error.set(errorMessage(error));
      this.phase.set('preview');
    }
  }

  /** Yeni kod üçün ekranı təmizləyir. */
  reset(): void {
    this.phase.set('enter');
    this.code.set('');
    this.preview.set(null);
    this.receipt.set(null);
    this.error.set(null);
  }

  async loadRecent(): Promise<void> {
    if (!this.context.businessId()) return;
    if (!this.recent()) this.recentState.set('loading');
    try {
      this.recent.set(await firstValueFrom(this.panelApi.redemptions({ businessId: this.businessId() })));
      this.recentState.set('ready');
    } catch {
      this.recentState.set('error');
    }
  }

  /** "Geri al" yalnız öz təhvilində, geri alınmamışsa və 15 dəqiqə keçməyibsə. */
  canReverse(item: BusinessRedemptionItemDto, now: number = Date.now()): boolean {
    return item.byMe && !item.isReversal && !this.reversedIds().has(item.id) && now - new Date(item.at).getTime() < REVERSE_WINDOW_MS;
  }

  async reverse(item: BusinessRedemptionItemDto): Promise<boolean> {
    this.reversing.set(item.id);
    this.notice.set(null);
    try {
      await firstValueFrom(this.redeemApi.reverse({ businessId: this.businessId(), redemptionId: item.id }));
      this.notice.set(`Geri alındı: ${item.title}`);
      await this.loadRecent();
      return true;
    } catch (error) {
      this.notice.set(errorMessage(error));
      await this.loadRecent();
      return false;
    } finally {
      this.reversing.set(null);
    }
  }
}
