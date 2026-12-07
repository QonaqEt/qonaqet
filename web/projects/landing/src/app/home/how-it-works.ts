import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';

export const STEPS = [
  { title: 'Seç', text: 'Kafedən kofe, şirniyyat, yemək və ya istənilən məbləğdə vauçer seç — bir biznesdə və ya bütün şəbəkədə keçərli.' },
  { title: 'Göndər', text: 'Email ilə və ya linki özün WhatsApp/Telegram-da göndər. Mesaj yaz, təbrik temasını seç, adınla və ya anonim.' },
  { title: 'Kafedə dadını çıxar', text: 'Qonağın kassada QR və ya qısa kodu göstərir, hədiyyəsini götürür. İstəsə hissə-hissə istifadə edir.' },
] as const;

/**
 * "Necə işləyir": 3 addım. Geniş ekranda sol tərəfdə yapışqan (sticky) telefon səhnəsi addımlar sürüşdükcə dəyişir
 * (adlandırılmış `view-timeline`-lar — yalnız CSS). Dəstək və ya hərəkət icazəsi yoxdursa hər addımın öz şəkli görünür.
 */
@Component({
  selector: 'qn-how-it-works',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="how" id="nece-isleyir" aria-labelledby="how-title">
      <h2 id="how-title" i18n>Necə işləyir</h2>
      <div class="layout">
        <div class="stage" aria-hidden="true">
          <div class="phone">
            <div class="screen s1"><ng-container *ngTemplateOutlet="pick" /></div>
            <div class="screen s2"><ng-container *ngTemplateOutlet="send" /></div>
            <div class="screen s3"><ng-container *ngTemplateOutlet="enjoy" /></div>
          </div>
        </div>
        <ol class="steps">
          @for (step of steps; track step.title; let i = $index) {
            <li class="step" [class]="'step step-' + (i + 1)">
              <span class="number">{{ i + 1 }}</span>
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
              <div class="inline-art" aria-hidden="true">
                @switch (i) {
                  @case (0) { <ng-container *ngTemplateOutlet="pick" /> }
                  @case (1) { <ng-container *ngTemplateOutlet="send" /> }
                  @default { <ng-container *ngTemplateOutlet="enjoy" /> }
                }
              </div>
            </li>
          }
        </ol>
      </div>
    </section>

    <ng-template #pick>
      <svg viewBox="0 0 120 120" class="art">
        <rect x="18" y="22" width="84" height="22" rx="8" class="card" />
        <rect x="18" y="50" width="84" height="22" rx="8" class="card active" />
        <rect x="18" y="78" width="84" height="22" rx="8" class="card" />
        <circle cx="90" cy="61" r="6" class="dot" />
      </svg>
    </ng-template>
    <ng-template #send>
      <svg viewBox="0 0 120 120" class="art">
        <rect x="22" y="34" width="76" height="52" rx="8" class="card active" />
        <path d="M22 40 L60 66 L98 40" class="line" />
        <path d="M84 22 l12 -8 M90 30 l14 -2" class="line spark" />
      </svg>
    </ng-template>
    <ng-template #enjoy>
      <svg viewBox="0 0 120 120" class="art">
        <path d="M44 40 C44 52 52 54 48 66 C44 78 48 90 60 92 C72 90 76 78 72 66 C68 54 76 52 76 40 Z" class="cup" />
        <path d="M48 70 C46 80 50 88 60 89 C70 88 74 80 72 70 Z" class="tea" />
        <ellipse cx="60" cy="96" rx="26" ry="5" class="saucer" />
        <path d="M54 32 q4 -6 0 -12 M66 32 q4 -6 0 -12" class="line" />
      </svg>
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
  styleUrl: './how-it-works.css',
})
export class HowItWorks {
  protected readonly steps = STEPS;
}
