import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, untracked, viewChild } from '@angular/core';
import type { CatalogItemDto } from '@qonaqet/api-client';
import { Button, ConfirmDialog } from '@qonaqet/ui';
import { formatQepik, parseAznToQepik, qepikToAznInput } from '@qonaqet/util';
import { BusinessContext } from '../business/business-context';
import { CatalogStore } from './catalog.store';

/** Formanın sahələri (mətn kimi; göndərəndə çevrilir). */
interface CatalogForm {
  title: string;
  group: string;
  price: string;
  description: string;
  imageFileId: string | null;
  isGiftable: boolean;
  isActive: boolean;
}

type FieldErrors = Partial<Record<'title' | 'price' | 'description' | 'image', string>>;

const EMPTY: CatalogForm = { title: '', group: '', price: '', description: '', imageFileId: null, isGiftable: true, isActive: true };

/** Kataloq (E17-T06): qruplar, qiymətlər, şəkillər, `isGiftable`; silmə soft delete-dir. Yalnız sahib. */
@Component({
  selector: 'qn-catalog-page',
  imports: [Button],
  providers: [CatalogStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  protected readonly store = inject(CatalogStore);
  private readonly context = inject(BusinessContext);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly formatQepik = formatQepik;

  /** null: forma bağlıdır; '' yeni məhsul; id: redaktə. */
  protected readonly editing = signal<string | null>(null);
  protected readonly form = signal<CatalogForm>(EMPTY);
  protected readonly errors = signal<FieldErrors>({});
  protected readonly uploading = signal(false);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  constructor() {
    void this.context.load();
    effect(() => {
      if (this.context.businessId()) untracked(() => void this.store.load());
    });
  }

  protected imageUrl(fileId: string): string {
    return `/api/v1/files/${encodeURIComponent(fileId)}`;
  }

  protected startCreate(): void {
    this.open('', EMPTY);
  }

  protected startEdit(item: CatalogItemDto): void {
    this.open(item.id, {
      title: item.title,
      group: item.group ?? '',
      price: qepikToAznInput(item.priceQepik),
      description: item.description ?? '',
      imageFileId: item.imageFileId ?? null,
      isGiftable: item.isGiftable,
      isActive: item.isActive,
    });
  }

  protected cancel(): void {
    this.editing.set(null);
  }

  protected set<K extends keyof CatalogForm>(key: K, value: CatalogForm[K]): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  /** Blur-da yalnız həmin sahə yoxlanılır. */
  protected validateField(field: keyof FieldErrors): void {
    const all = this.validate();
    this.errors.update((e) => ({ ...e, [field]: all[field] }));
  }

  protected async pickImage(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    this.uploading.set(true);
    const result = await this.store.uploadImage(file);
    this.uploading.set(false);
    input.value = '';
    if ('error' in result) {
      this.errors.update((e) => ({ ...e, image: result.error }));
      return;
    }
    this.errors.update((e) => ({ ...e, image: undefined }));
    this.set('imageFileId', result.fileId);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.values(errors).some(Boolean)) return;
    const f = this.form();
    const ok = await this.store.save(
      {
        title: f.title.trim(),
        group: f.group.trim() || null,
        priceQepik: parseAznToQepik(f.price)!,
        description: f.description.trim() || null,
        imageFileId: f.imageFileId,
        isGiftable: f.isGiftable,
        isActive: f.isActive,
      },
      this.editing() || undefined,
    );
    if (ok) this.editing.set(null);
  }

  protected async remove(item: CatalogItemDto): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Məhsul silinsin?',
      message: `"${item.title}" kataloqdan çıxacaq; yeni hədiyyə və təkliflərdə görünməyəcək. Satılmış hədiyyələr qüvvədə qalır. Lazım olsa, admin bərpa edə bilər.`,
      confirmLabel: 'Sil',
      danger: true,
    });
    if (ok) await this.store.remove(item);
  }

  private open(id: string, form: CatalogForm): void {
    this.form.set(form);
    this.errors.set({});
    this.editing.set(id);
    setTimeout(() => this.titleInput()?.nativeElement.focus());
  }

  private validate(): FieldErrors {
    const f = this.form();
    const price = parseAznToQepik(f.price);
    return {
      title: !f.title.trim() ? 'Adı yazın.' : f.title.trim().length > 120 ? 'Ad ən çox 120 simvol ola bilər.' : undefined,
      price:
        price === null || price <= 0
          ? 'Qiyməti AZN ilə yazın, məsələn 3,50.'
          : price > 1_000_000
            ? 'Qiymət ən çox 10 000 AZN ola bilər.'
            : undefined,
      description: f.description.length > 1000 ? 'Təsvir ən çox 1000 simvol ola bilər.' : undefined,
      image: this.errors().image,
    };
  }
}
