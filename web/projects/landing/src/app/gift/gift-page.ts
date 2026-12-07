import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  RESPONSE_INIT,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { type GiftStatus } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { formatBakuDay, formatQepik } from '@qonaqet/util';
import { Seo } from '../core/seo';
import { BusinessMap } from './business-map';
import { ClaimToAccount } from './claim-to-account';
import { themeOgImage, themeView } from './gift-themes';
import { GiftStore } from './gift.store';
import { QrCode } from './qr-code';

/** İstifadə oluna bilməyən hədiyyənin izahı. */
const CLOSED_STATUS: Partial<Record<GiftStatus, string>> = {
  Redeemed: 'Bu hədiyyə tam istifadə olunub. Nuş olsun!',
  Expired: 'Bu hədiyyənin istifadə müddəti bitib.',
  Refunded: 'Bu hədiyyənin müddəti bitib və dəyəri qaytarılıb.',
  Cancelled: 'Bu hədiyyə ləğv olunub.',
};

/**
 * Public hədiyyə səhifəsi `/g/:token` (login tələb etmir, SSR). Link daşıyıcı açardır:
 * axtarışa düşmür, referrer ötürülmür, token heç yerdə loglanmır (server.ts yalnız xətanın növünü yazır).
 */
@Component({
  selector: 'qn-gift-page',
  imports: [BusinessMap, Button, ClaimToAccount, QrCode],
  providers: [GiftStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gift-page.html',
  styleUrls: ['../page.css', './gift-page.css'],
})
export class GiftPage implements OnInit {
  protected readonly store = inject(GiftStore);
  private readonly seo = inject(Seo);
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  readonly token = input.required<string>();

  protected readonly theme = computed(() => themeView(this.store.preview()?.theme));
  protected readonly gift = this.store.gift;
  protected readonly closedText = computed(() => {
    const gift = this.gift();
    return gift && !gift.isRedeemable ? (CLOSED_STATUS[gift.status] ?? 'Bu hədiyyə hazırda istifadə oluna bilməz.') : null;
  });
  protected readonly isVoucher = computed(() => this.gift()?.kind === 'Voucher');
  /** Bu səhifədə indicə əlavə olundu: OTP paneli təsdiq mesajı ilə qalır. */
  protected readonly claimedHere = signal(false);
  protected readonly canClaim = computed(() => {
    const gift = this.gift();
    return !!gift && gift.isRedeemable && (!gift.isClaimedToAccount || this.claimedHere());
  });
  protected readonly money = formatQepik;
  protected readonly day = formatBakuDay;

  constructor() {
    this.seo.set({ title: 'Sizə hədiyyə var', description: 'Sizə QONAQET hədiyyəsi göndərilib.', path: '/g', noindex: true });
    effect(() => {
      const preview = this.store.preview();
      if (!preview) return;
      this.seo.set({
        title: 'Sizə hədiyyə var',
        description: `${preview.senderName} sizə QONAQET hədiyyəsi göndərdi.`,
        path: '/g',
        image: themeOgImage(preview.theme),
        noindex: true,
      });
    });
    effect(() => {
      if (this.store.state() === 'not-found' && this.response) this.response.status = 404;
    });
    // Tam hədiyyə yalnız brauzerdə yüklənir: link önizləməsi (bot) hədiyyəni "açılmış" etmir.
    afterNextRender(() => void this.store.load(this.token()));
  }

  ngOnInit(): void {
    void this.store.loadPreview(this.token());
  }

  protected onClaimed(): void {
    this.claimedHere.set(true);
    this.store.markClaimed();
  }

  protected retry(): void {
    void this.store.load(this.token());
  }
}
