import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../core/seo';
import { Hero } from './hero/hero';
import { ImpactCounters } from './impact-counters';

/** Ana səhifə: bölmələr (hero, sayğaclar, necə işləyir, ssenarilər, yardımlaşma, reytinq, bizneslər, şirkətlər, developers, FAQ). */
@Component({
  selector: 'qn-home',
  imports: [Hero, ImpactCounters],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrls: ['../page.css'],
})
export class Home {
  constructor() {
    inject(Seo).set({
      title: 'QONAQET',
      description: 'Dostuna kofe al, ailənə yemək göndər, tələbəyə ısmarla. Qonaq et, xoşbəxt et — Bakının yardımlaşma platforması.',
      path: '/',
    });
  }
}
