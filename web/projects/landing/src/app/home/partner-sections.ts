import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InquiryForm } from './inquiry-form';
import { RedeemDemo } from './redeem-demo';

export const BUSINESS_BENEFITS = [
  { title: 'Yeni qonaqlar', text: 'Hədiyyə alan insan çox vaxt dostu ilə gəlir — və yenidən qayıdır.' },
  { title: 'Bir kliklə təhvil', text: 'QR-ı skan edin və ya kodu yazın: kamera, USB skaner və ya klaviatura.' },
  { title: 'Şəffaf balans', text: 'Hər təhvil hesabatda; komissiya yalnız onlayn ödənişlərdən, ödənişlər bank köçürməsi ilə.' },
  { title: 'Yardımlaşmada iştirak', text: 'Günün təklifi və askıda məhsullar — komissiyasız, reytinqdə xal qazandırır.' },
] as const;

export const CORPORATE_BENEFITS = [
  { title: 'Hədiyyə və bonuslar', text: 'CSV ilə yüzlərlə işçiyə bir şablon: məhsul, vauçer və ya şəbəkə vauçeri, öz brendinizlə.' },
  { title: 'Kart və ya köçürmə', text: 'Kartla dərhal və ya bank köçürməsi ilə — təsdiqdən sonra göndərilir.' },
  { title: 'CSR kampaniyaları', text: 'Tələbələrə, qazi ailələrinə və ehtiyacı olanlara kampaniya açın; şəxsi məlumatsız PDF/CSV hesabat.' },
  { title: 'İstifadə olunmasa — bağış', text: 'Vaxtı keçən dəyər ehtiyacı olanların hovuzuna keçə bilər.' },
] as const;

/** "Bizneslər üçün": faydalar, kassada təhvil demosu və "Partnyor ol" forması. */
@Component({
  selector: 'qn-business-section',
  imports: [InquiryForm, RedeemDemo, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="band" id="biznesler" aria-labelledby="business-title">
      <div class="inner">
        <h2 id="business-title" i18n>Bizneslər üçün</h2>
        <p class="lead" i18n>Kafeniz, çörəkxananız və ya mağazanız QONAQET-də — qonaqlar sizə hədiyyə ilə gəlsin.</p>
        <div class="split">
          <ul class="benefits">
            @for (b of business; track b.title) {
              <li>
                <h3>{{ b.title }}</h3>
                <p>{{ b.text }}</p>
              </li>
            }
          </ul>
          <qn-redeem-demo />
        </div>
        <p class="aside">
          <span i18n>POS sisteminiz var?</span>
          <a routerLink="/developers" i18n>Partner API ilə inteqrasiya</a>
        </p>
        <div class="form-card">
          <h3 i18n>Partnyor ol</h3>
          <p class="muted" i18n>Müraciəti göndərin, komandamız sizinlə əlaqə saxlasın. Qoşulmaq pulsuzdur.</p>
          <qn-inquiry-form kind="partner" />
        </div>
      </div>
    </section>
  `,
  styleUrl: './partner-sections.css',
})
export class BusinessSection {
  protected readonly business = BUSINESS_BENEFITS;
}

/** "Şirkətlər üçün": korporativ hədiyyələr, CSR və "Əlaqə" forması. */
@Component({
  selector: 'qn-corporate-section',
  imports: [InquiryForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="band soft" id="sirketler" aria-labelledby="corporate-title">
      <div class="inner">
        <h2 id="corporate-title" i18n>Şirkətlər üçün</h2>
        <p class="lead" i18n>İşçilərinizə və müştərilərinizə hədiyyə göndərin, cəmiyyətə dəstək kampaniyaları açın.</p>
        <ul class="benefits four">
          @for (b of corporate; track b.title) {
            <li>
              <h3>{{ b.title }}</h3>
              <p>{{ b.text }}</p>
            </li>
          }
        </ul>
        <div class="form-card">
          <h3 i18n>Əlaqə</h3>
          <p class="muted" i18n>Ehtiyacınızı yazın — təklif və demo ilə qayıdaq.</p>
          <qn-inquiry-form kind="corporate" />
        </div>
      </div>
    </section>
  `,
  styleUrl: './partner-sections.css',
})
export class CorporateSection {
  protected readonly corporate = CORPORATE_BENEFITS;
}

/** "Developers üçün" teaser-i → /developers. */
@Component({
  selector: 'qn-developers-teaser',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="band dev" id="developers" aria-labelledby="developers-title">
      <div class="inner">
        <h2 id="developers-title" i18n>Developers üçün</h2>
        <p class="lead" i18n>
          POS, restoran, çatdırılma və bank sistemləri QONAQET-ə bir gündə qoşulur: kodları yoxlayın və təhvil verin, menyunu
          sinxronlaşdırın, hədiyyə buraxın, webhook-larla xəbər alın.
        </p>
        <pre class="snippet"><code>POST /partner/v1/redemptions
Idempotency-Key: 7f3c…
&#123; "code": "K7QM-2XRB", "amount": 500 &#125;</code></pre>
        <p><a class="cta" routerLink="/developers" i18n>Partner API ilə tanış olun</a></p>
      </div>
    </section>
  `,
  styleUrl: './partner-sections.css',
})
export class DevelopersTeaser {}
