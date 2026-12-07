import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { PublicSiteApi } from '@qonaqet/api-client';
import { Button } from '@qonaqet/ui';
import { firstValueFrom } from 'rxjs';

export type InquiryKind = 'partner' | 'corporate';

type Field = 'contactName' | 'organization' | 'email' | 'phone' | 'topic' | 'message';
type Values = Record<Field, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()-]{7,30}$/;

export const TOPICS: Record<InquiryKind, readonly { value: string; label: string }[]> = {
  partner: [
    { value: 'Cafe', label: 'Kafe' },
    { value: 'Restaurant', label: 'Restoran' },
    { value: 'Bakery', label: 'Çörək / şirniyyat' },
    { value: 'Market', label: 'Market' },
    { value: 'Other', label: 'Digər' },
  ],
  corporate: [
    { value: 'Gifts', label: 'İşçilərə / müştərilərə hədiyyə' },
    { value: 'Csr', label: 'CSR kampaniyası' },
    { value: 'Both', label: 'Hər ikisi' },
  ],
};

/** Sahə qaydaları (backend-dəki ilə eyni). Boş sətir = xəta yoxdur. */
export function validateInquiry(values: Values): Record<Field, string> {
  const length = (v: string, min: number, max: number) => v.trim().length >= min && v.trim().length <= max;
  return {
    contactName: length(values.contactName, 2, 100) ? '' : 'Adınızı yazın (2–100 simvol).',
    organization: length(values.organization, 2, 150) ? '' : 'Adı yazın (2–150 simvol).',
    email: EMAIL.test(values.email.trim()) && values.email.trim().length <= 254 ? '' : 'Düzgün email yazın.',
    phone: !values.phone.trim() || PHONE.test(values.phone.trim()) ? '' : 'Telefon nömrəsi düzgün deyil.',
    topic: '',
    message: values.message.trim().length <= 1000 ? '' : 'Mesaj 1000 simvoldan uzun ola bilməz.',
  };
}

/** ProblemDetails → mətn; sahə xətaları backend-dən gəlirsə sahəyə bağlanır. */
function problemFields(error: unknown): Partial<Record<Field, string>> {
  if (!(error instanceof HttpErrorResponse)) return {};
  const errors = (error.error as { errors?: { field: string; message: string }[] } | null)?.errors ?? [];
  return Object.fromEntries(errors.map((e) => [e.field, e.message])) as Partial<Record<Field, string>>;
}

/**
 * "Partnyor ol" və "Əlaqə" formaları (anonim). Spam qoruması: gizli honeypot sahəsi (insan görmür, bot doldurur),
 * backend-də IP limiti və email başına gündəlik limit. Validasiya blur və göndərişdə; xətalar `aria-describedby` ilə.
 */
@Component({
  selector: 'qn-inquiry-form',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inquiry-form.html',
  styleUrl: './inquiry-form.css',
})
export class InquiryForm {
  private readonly api = inject(PublicSiteApi);

  readonly kind = input.required<InquiryKind>();

  protected readonly values = signal<Values>({ contactName: '', organization: '', email: '', phone: '', topic: '', message: '' });
  protected readonly touched = signal<Partial<Record<Field, boolean>>>({});
  protected readonly serverErrors = signal<Partial<Record<Field, string>>>({});
  protected readonly honeypot = signal('');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly formError = signal('');

  protected readonly topics = computed(() => TOPICS[this.kind()]);
  protected readonly id = (field: string) => `${this.kind()}-${field}`;
  private readonly errors = computed(() => validateInquiry(this.values()));

  protected error(field: Field): string {
    return this.serverErrors()[field] || (this.touched()[field] ? this.errors()[field] : '');
  }

  protected set(field: Field, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.values.update((v) => ({ ...v, [field]: value }));
    this.serverErrors.update((e) => ({ ...e, [field]: '' }));
  }

  protected blur(field: Field): void {
    this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected setHoneypot(event: Event): void {
    this.honeypot.set((event.target as HTMLInputElement).value);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.touched.set({ contactName: true, organization: true, email: true, phone: true, topic: true, message: true });
    this.formError.set('');
    if (Object.values(this.errors()).some(Boolean)) {
      this.formError.set('Sahələri yoxlayın.');
      return;
    }
    const v = this.values();
    const body = {
      contactName: v.contactName.trim(),
      organization: v.organization.trim(),
      email: v.email.trim(),
      phone: v.phone.trim() || null,
      topic: v.topic || null,
      message: v.message.trim() || null,
      website: this.honeypot() || null,
    };
    this.busy.set(true);
    try {
      await firstValueFrom(this.kind() === 'partner' ? this.api.partnerApplication(body) : this.api.corporateInquiry(body));
      this.sent.set(true);
    } catch (error) {
      this.serverErrors.set(problemFields(error));
      this.formError.set(
        error instanceof HttpErrorResponse && error.status === 429
          ? 'Çox sayda müraciət göndərildi. Bir az sonra yenidən cəhd edin.'
          : error instanceof HttpErrorResponse && error.status === 400
            ? 'Sahələri yoxlayın.'
            : 'Göndərmək alınmadı. Yenidən cəhd edin.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
