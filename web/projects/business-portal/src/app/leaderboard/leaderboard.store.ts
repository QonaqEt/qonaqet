import { Injectable, inject, signal } from '@angular/core';
import { BusinessLeaderboardApi, type BusinessCertificateDto, type BusinessStandingDto } from '@qonaqet/api-client';
import { firstValueFrom } from 'rxjs';
import { BusinessContext } from '../business/business-context';
import { errorMessage } from '../errors';

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];

/** `2026-11` → "Noyabr 2026". */
export function monthName(periodKey: string): string {
  const [year, month] = periodKey.split('-').map(Number);
  return `${MONTHS[month - 1] ?? periodKey} ${year}`;
}

/** Biznesin reytinqdəki yeri və "Ayın ən qonaqpərvər biznesi" sertifikatı (PDF serverdə, Worker-də hazırlanır). Yalnız sahib. */
@Injectable()
export class LeaderboardStore {
  private readonly api = inject(BusinessLeaderboardApi);
  private readonly context = inject(BusinessContext);

  /** Sertifikat hazır olana qədər yoxlama aralığı və cəhd sayı (testdə dəyişdirilir). */
  pollDelayMs = 2000;
  pollAttempts = 30;

  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly standing = signal<BusinessStandingDto | null>(null);
  readonly error = signal<string | null>(null);
  /** Hazırlanan sertifikatın ayı. */
  readonly preparing = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  async load(): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    this.state.set('loading');
    this.error.set(null);
    try {
      this.standing.set(await firstValueFrom(this.api.standing({ businessId })));
      this.state.set('ready');
    } catch (error) {
      this.error.set(errorMessage(error));
      this.state.set('error');
    }
  }

  /** Sertifikatı istəyir, hazır olmasını gözləyir və endirir. */
  async requestCertificate(periodKey: string): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId || this.preparing()) return;
    this.preparing.set(periodKey);
    this.error.set(null);
    this.notice.set(null);
    try {
      let certificate = await firstValueFrom(this.api.requestCertificate({ businessId }, { periodKey }));
      this.remember(certificate);
      for (let attempt = 0; certificate.status === 'Pending' && attempt < this.pollAttempts; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, this.pollDelayMs));
        certificate = await firstValueFrom(this.api.certificate({ businessId, certificateId: certificate.id }));
      }
      this.remember(certificate);
      if (certificate.status === 'Ready') await this.download(certificate);
      else if (certificate.status === 'Failed') this.error.set('Sertifikat hazırlanmadı. Bir az sonra yenidən cəhd edin.');
      else this.notice.set('Sertifikat hələ hazırlanır. Bir neçə dəqiqədən sonra aşağıdakı siyahıdan endirin.');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.preparing.set(null);
    }
  }

  async download(certificate: BusinessCertificateDto): Promise<void> {
    const businessId = this.context.businessId();
    if (!businessId) return;
    try {
      const blob = await firstValueFrom(this.api.certificateFile({ businessId, certificateId: certificate.id }));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `qonaqet-sertifikat-${certificate.periodKey}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      this.notice.set(`Sertifikat endirildi: ${monthName(certificate.periodKey)}`);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  private remember(certificate: BusinessCertificateDto): void {
    this.standing.update((s) =>
      s ? { ...s, certificates: [certificate, ...s.certificates.filter((c) => c.id !== certificate.id)] } : s,
    );
  }
}
