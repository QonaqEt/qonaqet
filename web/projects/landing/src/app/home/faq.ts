import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Tez-tez verilən suallar (sabit mətn; qaydalar CLAUDE.md "Core business rules" ilə uyğun). */
export const FAQ = [
  {
    q: 'QONAQET nədir?',
    a: 'Qonaq etmək platformasıdır: dostuna, ailənə və ya komandana kafedə istifadə olunan hədiyyə göndərirsən, ya da tələbəyə, qazi ailəsinə, ehtiyacı olana tanımadan ısmarlayırsan.',
  },
  {
    q: 'Hədiyyəni necə istifadə edirəm? Tətbiq lazımdır?',
    a: 'Xeyr. Hədiyyə linkini açın, kassada QR kodu göstərin və ya qısa kodu deyin. İstəsəniz "Hesabıma əlavə et" ilə hədiyyə tətbiqdə də görünür.',
  },
  {
    q: 'Vauçeri hissə-hissə istifadə edə bilərəmmi?',
    a: 'Bəli. Pul vauçerindən istədiyiniz məbləği istifadə edirsiniz, qalığı növbəti dəfəyə qalır. Şəbəkə vauçeri iştirak edən istənilən biznesdə keçərlidir.',
  },
  {
    q: 'Hədiyyənin müddəti nə qədərdir?',
    a: 'Çatdırılandan 60 gün. Bitməsinə 7 gün qalmış xatırladırıq. İstifadə olunmayan dəyər göndərənə qaytarılır və ya göndərən belə seçibsə, ehtiyacı olanların hovuzuna bağışlanır.',
  },
  {
    q: 'Anonim göndərə bilərəm?',
    a: 'Bəli. Hədiyyədə və ısmarlamada adınızın görünüb-görünməməsini özünüz seçirsiniz. Anonim hədiyyədə alıcı "Anonim dost" görür.',
  },
  {
    q: 'Yardımlaşmada kim qonaq olur?',
    a: 'Kateqoriyalar üzrə: hamı, tələbələr, qazi və şəhid ailələri, ehtiyacı olanlar. Statuslar sənədlə yoxlanılır. Donorlar alıcıları görmür, bizneslər də kimin qonaq olduğunu bilmir.',
  },
  {
    q: 'Ödəniş təhlükəsizdirmi?',
    a: 'Ödəniş Payriff-in təhlükəsiz səhifəsində kartla edilir; kart məlumatları QONAQET-də saxlanılmır. Hovuz və kampaniya ianələri geri qaytarılmır.',
  },
  {
    q: 'Biznesim necə qoşula bilər?',
    a: '"Bizneslər üçün" bölməsindəki "Partnyor ol" formasını doldurun. Qoşulmaq pulsuzdur; komissiya yalnız onlayn ödənilmiş qonaqlıqların təhvilindən tutulur (7%). Günün təklifi və askıda məhsullar komissiyasızdır.',
  },
  {
    q: 'Reytinq xalları necə hesablanır?',
    a: 'Xal yalnız real qonaqlığa verilir: hədiyyə və ya ısmarlama istifadə olunanda. Lövhədə yalnız razılıq verənlər, ləqəb və ya ad + inisialla görünür.',
  },
] as const;

/** FAQ: native `details`/`summary` (JS-siz işləyir, klaviatura və ekran oxuyucu üçün hazır). */
@Component({
  selector: 'qn-faq',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="faq" id="faq" aria-labelledby="faq-title">
      <div class="inner">
        <h2 id="faq-title" i18n>Tez-tez verilən suallar</h2>
        <div class="list">
          @for (item of items; track item.q) {
            <details>
              <summary>{{ item.q }}</summary>
              <p>{{ item.a }}</p>
            </details>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .faq {
      padding: var(--qn-space-8) 0 0;
    }
    .inner {
      max-width: 840px;
      margin: 0 auto;
      padding: 0 var(--qn-space-4);
    }
    h2 {
      margin: 0 0 var(--qn-space-5);
      font-size: clamp(1.75rem, 4vw, 2.5rem);
    }
    .list {
      display: grid;
      gap: var(--qn-space-3);
    }
    details {
      border-radius: var(--qn-radius-md);
      background: var(--qn-color-surface-raised);
      box-shadow: var(--qn-shadow-1);
    }
    summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--qn-space-3);
      min-height: 3rem;
      padding: var(--qn-space-3) var(--qn-space-5);
      font-weight: 700;
      font-size: 1.125rem;
      cursor: pointer;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary::after {
      content: '+';
      flex: none;
      font-size: 1.5rem;
      color: var(--qn-color-brand-nar);
      transition: transform var(--qn-motion-enter) var(--qn-motion-ease-enter);
    }
    details[open] summary::after {
      transform: rotate(45deg);
    }
    summary:focus-visible {
      outline: 2px solid var(--qn-color-focus-ring);
      outline-offset: 2px;
      border-radius: var(--qn-radius-md);
    }
    p {
      margin: 0;
      padding: 0 var(--qn-space-5) var(--qn-space-5);
      color: var(--qn-color-text-muted);
    }
  `,
})
export class Faq {
  protected readonly items = FAQ;
}
