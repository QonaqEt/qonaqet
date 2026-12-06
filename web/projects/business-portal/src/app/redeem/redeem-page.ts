import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { BusinessRedemptionItemDto, GiftRedeemableItemDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatBakuDateTime, formatBakuTime, formatQepik, parseAznToQepik } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { CodeScanner } from './code-scanner';
import { SOURCE_LABELS, statusLabel } from './labels';
import { RedeemStore, type RedeemSelection } from './redeem.store';

const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Kod yoxla / Təhvil ver (E17-T04): tək məqsədli piştaxta ekranı. Kod sahəsi həmişə görünür; USB skaner (keyboard-wedge) kodu
 * yazıb Enter basır, webcam isə `BarcodeDetector` ilə oxuyur. Önizləmə → seçim → təhvil → çap olunan qəbz. İşçi alıcını/göndərəni görmür.
 */
@Component({
  selector: 'qn-redeem-page',
  imports: [Button, CodeScanner],
  providers: [RedeemStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'captureWedge($event)' },
  templateUrl: './redeem-page.html',
  styleUrl: './redeem-page.css',
})
export class RedeemPage {
  protected readonly store = inject(RedeemStore);
  protected readonly context = inject(BusinessContext);
  private readonly confirm = inject(ConfirmDialog);

  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly formatQepik = formatQepik;
  protected readonly formatBakuTime = formatBakuTime;
  protected readonly formatBakuDateTime = formatBakuDateTime;
  protected readonly statusLabel = statusLabel;
  protected readonly sourceLabel = (item: BusinessRedemptionItemDto) => SOURCE_LABELS[item.source];

  /** Hədiyyə sətirlərinin seçilmiş miqdarı (catalogItemId → qty). */
  protected readonly quantities = signal<Record<string, number>>({});
  protected readonly amountText = signal('');
  protected readonly selectionError = signal<string | null>(null);
  protected readonly now = signal(Date.now());

  protected readonly gift = computed(() => this.store.preview()?.gift ?? null);
  protected readonly isItemsGift = computed(() => this.gift()?.kind === 'Items');
  protected readonly isVoucher = computed(() => this.gift()?.kind === 'Voucher');
  protected readonly selectedValue = computed(() => {
    const gift = this.gift();
    if (!gift) return this.store.preview()?.amountQepik ?? null;
    if (gift.kind === 'Voucher') return parseAznToQepik(this.amountText());
    const qty = this.quantities();
    return gift.items.reduce((sum, item) => sum + (qty[item.catalogItemId] ?? 0) * item.unitPriceQepik, 0);
  });

  constructor() {
    void this.context.load();

    // Biznes seçiləndə (və ya dəyişəndə) bugünkü təhvillər yüklənir və ekran təmizlənir.
    effect(() => {
      if (this.context.businessId()) {
        untracked(() => {
          this.store.reset();
          void this.store.loadRecent();
        });
      }
    });

    // Yeni önizləmədə seçim default olaraq qalan hər şeydir (məhsul) və ya boşdur (vauçer); fokus seçimə keçir.
    effect(() => {
      const preview = this.store.preview();
      const gift = preview?.gift;
      this.quantities.set(Object.fromEntries((gift?.items ?? []).map((i) => [i.catalogItemId, i.remainingQty])));
      this.amountText.set('');
      this.selectionError.set(null);
      if (preview) untracked(() => this.afterRender(() => this.focusSelection()));
    });

    // Kod daxil etmə mərhələsində kod sahəsi fokusdadır (skaner üçün).
    effect(() => {
      if (this.store.phase() === 'enter' && this.context.businessId()) untracked(() => this.afterRender(() => this.focusCode()));
    });

    // "Geri al" düymələrinin 15 dəqiqəlik pəncərəsi üçün saat.
    const clock = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
  }

  protected submitCode(event: Event, value: string): void {
    event.preventDefault();
    void this.store.check(value);
  }

  protected onScanned(code: string): void {
    const input = this.codeInput()?.nativeElement;
    if (input) input.value = code;
    this.store.reset();
    void this.store.check(code);
  }

  protected setQty(item: GiftRedeemableItemDto, value: string): void {
    const qty = Math.max(0, Math.min(item.remainingQty, Math.trunc(Number(value) || 0)));
    this.quantities.update((q) => ({ ...q, [item.catalogItemId]: qty }));
  }

  protected async redeem(): Promise<void> {
    const selection = this.selection();
    if (!selection) return;
    await this.store.redeem(selection);
  }

  protected newCode(): void {
    const input = this.codeInput()?.nativeElement;
    if (input) input.value = '';
    this.store.reset();
  }

  protected print(): void {
    window.print();
  }

  protected canReverse(item: BusinessRedemptionItemDto): boolean {
    return this.store.canReverse(item, this.now());
  }

  protected async reverse(item: BusinessRedemptionItemDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Təhvili geri al?',
      message: `${item.title} — ${formatQepik(item.valueQepik)}. Qalıq koda geri qayıdacaq.`,
      confirmLabel: 'Geri al',
      danger: true,
    });
    if (ok) await this.store.reverse(item);
  }

  /** USB skaner (keyboard-wedge) fokus başqa yerdə olanda da işləsin: çap olunan simvol kod sahəsinə yönəlir. */
  protected captureWedge(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || !this.context.businessId()) return;
    if (target && (EDITABLE.has(target.tagName) || target.isContentEditable)) return;
    if (document.querySelector('.cdk-overlay-container [role="alertdialog"]')) return;
    if (this.store.phase() === 'done') this.newCode();
    if (this.store.phase() === 'enter') this.focusCode();
  }

  private selection(): RedeemSelection | null {
    const gift = this.gift();
    this.selectionError.set(null);
    if (!gift) return {};
    if (gift.kind === 'Voucher') {
      const amount = parseAznToQepik(this.amountText());
      if (amount === null || amount <= 0) {
        this.selectionError.set('Məbləği AZN ilə yazın, məsələn 12,50.');
        return null;
      }
      if (amount > gift.remainingQepik) {
        this.selectionError.set(`Məbləğ qalıqdan (${formatQepik(gift.remainingQepik)}) çox ola bilməz.`);
        return null;
      }
      return { amountQepik: amount };
    }
    const lines = Object.entries(this.quantities())
      .filter(([, qty]) => qty > 0)
      .map(([catalogItemId, qty]) => ({ catalogItemId, qty }));
    if (lines.length === 0) {
      this.selectionError.set('Ən azı bir məhsul seçin.');
      return null;
    }
    return { lines };
  }

  /** Önizləmədə ilk seçim sahəsi, yoxdursa "Təhvil ver" (və ya xəta mətni) fokus alır. */
  private focusSelection(): void {
    const root = this.host.nativeElement;
    (root.querySelector<HTMLElement>('.preview input') ?? root.querySelector<HTMLElement>('.preview [data-focus]'))?.focus();
  }

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }

  private focusCode(): void {
    this.codeInput()?.nativeElement.focus();
  }
}
