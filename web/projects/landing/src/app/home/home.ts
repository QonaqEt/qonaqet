import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../core/seo';
import { Hero } from './hero/hero';
import { Faq } from './faq';
import { HomeStore } from './home.store';
import { HowItWorks } from './how-it-works';
import { ImpactCounters } from './impact-counters';
import { LeaderboardTeaser } from './leaderboard-teaser';
import { BusinessSection, CorporateSection, DevelopersTeaser } from './partner-sections';
import { SocialSection } from './social-section';
import { UseCases } from './use-cases';

/** Ana səhifə: bölmələr (hero, sayğaclar, necə işləyir, ssenarilər, yardımlaşma, reytinq, bizneslər, şirkətlər, developers, FAQ). */
@Component({
  selector: 'qn-home',
  imports: [BusinessSection, CorporateSection, DevelopersTeaser, Faq, Hero, HowItWorks, ImpactCounters, LeaderboardTeaser, SocialSection, UseCases],
  providers: [HomeStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrls: ['../page.css'],
})
export class Home {
  constructor() {
    inject(HomeStore).load();
    inject(Seo).set({
      title: 'QONAQET',
      description: 'Dostuna kofe al, ailənə yemək göndər, tələbəyə ısmarla. Qonaq et, xoşbəxt et — Bakının yardımlaşma platforması.',
      path: '/',
    });
  }
}
