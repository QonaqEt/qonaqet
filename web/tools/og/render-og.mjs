#!/usr/bin/env node
// Open Graph şəkillərini (1200×630 PNG) yaradır: ümumi şəkil, hər hədiyyə teması üçün bir şəkil və kampaniya şəkli.
// Rənglər və şriftlər yalnız design token-lərdən (tokens.css) və mobile/assets/fonts-dandır.
// İstifadə (web/ qovluğundan): node tools/og/render-og.mjs  → projects/landing/public/og/*.png
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const tokens = pathToFileURL(resolve(web, 'projects/design-tokens/src/lib/generated/tokens.css')).href;
const fonts = pathToFileURL(resolve(web, '../mobile/assets/fonts')).href;
const out = resolve(web, 'projects/landing/public/og');

/** slug → [başlıq, vurğu rəngi dəyişəni]. `gift-page` gift-themes.ts ilə eyni slug-ları istifadə edir. */
const CARDS = {
  default: ['Qonaq et, xoşbəxt et', '--qn-color-brand-nar'],
  'gift-birthday': ['Ad günün mübarək!', '--qn-color-theme-birthday'],
  'gift-love': ['Sevgiylə', '--qn-color-theme-love'],
  'gift-thanks': ['Təşəkkür edirəm!', '--qn-color-theme-thanks'],
  'gift-family': ['Ailəmə', '--qn-color-theme-family'],
  'gift-congrats': ['Təbriklər!', '--qn-color-theme-congrats'],
  'gift-just-because': ['Sadəcə belə', '--qn-color-theme-just-because'],
  'gift-corporate': ['Komandamızdan', '--qn-color-theme-corporate'],
  // Banneri olmayan kampaniyaların ümumi şəkli (campaign.store.ts → CAMPAIGN_OG_IMAGE).
  campaign: ['Birlikdə daha çox insanı qonaq edək', '--qn-color-brand-mint'],
};

const SUBTITLE = { gift: 'Sizə hədiyyə var', campaign: 'Yardımlaşma kampaniyası', default: 'Bakının yardımlaşma platforması' };

function html(title, accent, subtitle) {
  return `<!doctype html><html lang="az"><head><meta charset="utf-8">
<link rel="stylesheet" href="${tokens}">
<style>
  @font-face { font-family: 'Unbounded'; src: url('${fonts}/Unbounded-Variable.ttf'); font-weight: 200 900; }
  @font-face { font-family: 'Manrope'; src: url('${fonts}/Manrope-Variable.ttf'); font-weight: 200 800; }
  html, body { margin: 0; width: 1200px; height: 630px; }
  body {
    display: grid; grid-template-rows: auto 1fr auto; padding: 72px 88px; box-sizing: border-box;
    background: linear-gradient(135deg, var(--qn-color-gradient-sunrise-start), var(--qn-color-gradient-sunrise-end));
    font-family: var(--qn-font-family-ui), sans-serif; color: var(--qn-color-brand-plum);
  }
  .card {
    position: absolute; inset: 40px; border-radius: 40px; background: var(--qn-color-brand-cream);
    border-top: 24px solid var(${accent});
  }
  .content { position: relative; display: contents; }
  .brand { position: relative; font-family: var(--qn-font-family-display); font-weight: 800; font-size: 40px; letter-spacing: .06em; }
  .title { position: relative; align-self: center; font-family: var(--qn-font-family-display); font-weight: 700; font-size: 84px; line-height: 1.1; }
  .sub { position: relative; font-size: 34px; font-weight: 600; color: var(--qn-color-text-muted); }
  .nar { position: absolute; right: 100px; top: 100px; width: 150px; height: 150px; border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, var(--qn-color-brand-blush), var(${accent}) 60%); opacity: .9; }
</style></head><body>
<div class="card"></div><div class="nar"></div>
<div class="brand">QONAQET</div>
<div class="title">${title}</div>
<div class="sub">${subtitle}</div>
</body></html>`;
}

mkdirSync(out, { recursive: true });
const work = mkdtempSync(resolve(tmpdir(), 'qn-og-'));
// PW_CHROMIUM_PATH: CI/dev mühitində əvvəlcədən quraşdırılmış Chromium (playwright.config.ts ilə eyni).
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, [title, accent]] of Object.entries(CARDS)) {
  // file:// səhifə: token CSS-i və şriftlər yerli fayllardan yüklənə bilsin.
  const file = resolve(work, `${name}.html`);
  const kind = name.startsWith('gift-') ? 'gift' : name === 'campaign' ? 'campaign' : 'default';
  writeFileSync(file, html(title, accent, SUBTITLE[kind]));
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(out, `${name}.png`) });
  console.info(`og/${name}.png`);
}
await browser.close();
