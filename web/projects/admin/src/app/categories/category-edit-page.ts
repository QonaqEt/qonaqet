import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ValidityType, VerificationFieldType } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { CategoryEditStore } from './categories.store';
import { type CategoryDraft, type FieldDraft, type SubtypeDraft, emptyDraft, toDraft, toRequest, validateDraft } from './category-form';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];

/** Yeni kateqoriyanın susmaya görə rəngi: design token-dən (kodda hex yoxdur). */
function defaultColor(): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue('--qn-color-brand-mint').trim();
}

/**
 * Kateqoriya redaktəsi (E18-T02): əsas sahələr, limitlər və təsdiq konfiqurasiyası — dinamik sahə konstruktoru
 * (Text/Select/Date, məcburilik, variantlar), alt növlər və etibarlılıq qaydası (FixedDate / Months / None). Kod dəyişikliyi tələb olunmur.
 */
@Component({
  selector: 'qn-category-edit-page',
  imports: [Button, RouterLink],
  providers: [CategoryEditStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './category-edit-page.html',
  styleUrls: ['../page.css', './category-edit-page.css'],
})
export class CategoryEditPage {
  /** Route parametri; `new` route-unda yoxdur. */
  readonly id = input<string | undefined>();

  protected readonly store = inject(CategoryEditStore);
  private readonly router = inject(Router);
  protected readonly months = MONTHS;
  protected readonly fieldTypes: { value: VerificationFieldType; label: string }[] = [
    { value: 'Text', label: 'Mətn' },
    { value: 'Select', label: 'Seçim' },
    { value: 'Date', label: 'Tarix' },
  ];
  protected readonly validityTypes: { value: ValidityType; label: string; hint: string }[] = [
    { value: 'None', label: 'Müddətsiz', hint: 'Təsdiq vaxtı bitmir.' },
    { value: 'FixedDate', label: 'Sabit tarixə qədər', hint: 'Hər il eyni gün bitir, məsələn 30 sentyabr (tələbə ili).' },
    { value: 'Months', label: 'Ay sayı', hint: 'Təsdiqdən sonra N ay etibarlıdır.' },
  ];

  protected readonly draft = signal<CategoryDraft>(emptyDraft(defaultColor()));
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly isNew = computed(() => !this.id());

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    await this.store.load(id);
    const category = this.store.category();
    if (category) this.draft.set(toDraft(category));
  }

  protected set<K extends keyof CategoryDraft>(key: K, value: CategoryDraft[K]): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
    if (this.submitted()) this.errors.set(validateDraft(this.draft()));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected blur(): void {
    if (this.submitted()) return;
    // Bluda yalnız artıq toxunulmuş sahələrin xətası göstərilir: boş forma qışqırmır.
    const all = validateDraft(this.draft());
    const d = this.draft() as unknown as Record<string, unknown>;
    this.errors.set(Object.fromEntries(Object.entries(all).filter(([key]) => key.includes('-') || (d[key] !== '' && d[key] !== undefined))));
  }

  // ---------- alt növlər
  protected addSubtype(): void {
    this.set('subtypes', [...this.draft().subtypes, { code: '', name: '' }]);
  }

  protected updateSubtype(index: number, patch: Partial<SubtypeDraft>): void {
    this.set('subtypes', this.draft().subtypes.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  protected removeSubtype(index: number): void {
    this.set('subtypes', this.draft().subtypes.filter((_, i) => i !== index));
  }

  // ---------- sahə konstruktoru
  protected addField(): void {
    this.set('fields', [...this.draft().fields, { key: '', label: '', type: 'Text', required: true, options: '' }]);
  }

  protected updateField(index: number, patch: Partial<FieldDraft>): void {
    this.set('fields', this.draft().fields.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  protected removeField(index: number): void {
    this.set('fields', this.draft().fields.filter((_, i) => i !== index));
  }

  protected moveField(index: number, delta: -1 | 1): void {
    const fields = [...this.draft().fields];
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    [fields[index], fields[target]] = [fields[target], fields[index]];
    this.set('fields', fields);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    this.formError.set(null);
    const errors = validateDraft(this.draft());
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      this.formError.set('Formada səhvlər var: qırmızı ilə göstərilən sahələri düzəldin.');
      return;
    }
    const result = await this.store.save(this.id() ?? null, toRequest(this.draft(), this.store.category()?.iconFileId ?? null));
    if (!result.ok) {
      this.formError.set(result.error);
      return;
    }
    await this.router.navigate(['/categories'], { state: { notice: `Saxlanıldı: ${result.category.name}` } });
  }
}
