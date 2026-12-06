import { Injectable, inject, signal } from '@angular/core';
import { AdminGiftsApi, type AdminGiftDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../errors';
import { PagedList, newIdempotencyKey } from '../shared/paged-list';

/** Hədiyyə axtarışı: ID və ya email (alıcı və ya göndərən), silinmişlər daxil. */
@Injectable()
export class GiftsStore {
  private readonly api = inject(AdminGiftsApi);

  readonly query = signal('');
  readonly includeDeleted = signal(false);
  readonly list = new PagedList<AdminGiftDto>((page, pageSize) =>
    this.api.search({ query: this.query().trim() || undefined, includeDeleted: this.includeDeleted(), page, pageSize }),
  );
}

/** Bir hədiyyə: emailin yenidən göndərilməsi (yeni link) və qalığın refundu. */
@Injectable()
export class GiftStore {
  private readonly api = inject(AdminGiftsApi);

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly gift = signal<AdminGiftDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly busy = signal<'resend' | 'refund' | null>(null);
  /** Uğursuz refund təkrar cəhddə eyni açarla gedir (ikiqat refund olmur). */
  private refundKey: string | null = null;

  async load(id: string): Promise<void> {
    this.state.set('loading');
    this.error.set(null);
    try {
      this.gift.set(await firstValueFrom(this.api.get({ id })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  resendEmail(): Promise<void> {
    const id = this.gift()!.id;
    return this.run('resend', () => firstValueFrom(this.api.resendEmail({ id })), 'Email yenidən göndərildi. Köhnə link artıq işləmir.');
  }

  refund(reason: string): Promise<void> {
    const id = this.gift()!.id;
    this.refundKey ??= newIdempotencyKey();
    const key = this.refundKey;
    return this.run('refund', async () => {
      const gift = await firstValueFrom(this.api.refund({ id }, { reason }, { idempotencyKey: key }));
      this.refundKey = null;
      return gift;
    }, 'Refund edildi.');
  }

  private async run(kind: 'resend' | 'refund', call: () => Promise<AdminGiftDto>, notice: string): Promise<void> {
    this.busy.set(kind);
    this.actionError.set(null);
    this.notice.set(null);
    try {
      this.gift.set(await call());
      this.notice.set(notice);
    } catch (error) {
      this.actionError.set(errorMessage(error));
    } finally {
      this.busy.set(null);
    }
  }
}
