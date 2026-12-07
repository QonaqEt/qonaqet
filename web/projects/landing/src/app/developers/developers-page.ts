import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PARTNER_API } from '../core/app-links';
import { Seo } from '../core/seo';

/** Repo-dakı "QONAQET Partner API v1" snapshot-ı (backend testi onu canlı sənədlə müqayisə edir). */
export const OPENAPI_PATH = '/developers/partner-v1.json';

export const PARTNER_TYPES = [
  { who: 'POS / restoran sistemi', use: 'Kassada kodu yoxlayın və təhvil verin, menyunu sinxronlaşdırın.', scopes: 'codes:read · redemptions:write · catalog:write · webhooks' },
  { who: 'Şəbəkə / françayzinq', use: 'Bir client ilə bütün filiallar (business_ids[]).', scopes: 'yuxarıdakı kimi' },
  { who: 'Buraxan (bank, çatdırılma, HR)', use: 'İstifadəçilərinizə QONAQET hədiyyələri buraxın — əvvəlcədən ödənilmiş balansdan.', scopes: 'gifts:issue · gifts:read · webhooks' },
  { who: 'Brend (Plus)', use: 'Kupon kodlarını yoxlayın və istifadə olunmuş kimi qeyd edin.', scopes: 'coupons:validate' },
] as const;

export const WEBHOOK_EVENTS = [
  'gift.created',
  'gift.delivered',
  'gift.redeemed',
  'gift.expired',
  'redemption.created',
  'redemption.reversed',
  'payout.created',
  'catalog.synced',
  'partner.balance.low',
] as const;

export const RETRY_SCHEDULE = '1 dəq · 5 dəq · 30 dəq · 2 saat · 12 saat · 24 saat';

const TOKEN_SAMPLE = `curl -s ${PARTNER_API.baseUrl}/oauth/token \\
  -d grant_type=client_credentials \\
  -d client_id=$CLIENT_ID -d client_secret=$CLIENT_SECRET \\
  -d scope="codes:read redemptions:write"`;

const REDEEM_SAMPLE = `curl -s ${PARTNER_API.baseUrl}/partner/v1/redemptions \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{"code":"K7QM-2XRB","businessId":"…","amount":500,"externalReference":"check-1042"}'`;

const VERIFY_SAMPLE = `import { createHmac, timingSafeEqual } from 'node:crypto';

export function verify(secret, timestamp, body, signatureHeader) {
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false; // 5 dəqiqədən köhnə
  const expected = 'sha256=' + createHmac('sha256', secret).update(timestamp + '.' + body).digest('hex');
  return expected.length === signatureHeader.length
    && timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
}`;

/** `/developers`: Partner API icmalı, autentifikasiya, webhook-lar və OpenAPI sənədi (prerender). */
@Component({
  selector: 'qn-developers-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './developers-page.html',
  styleUrls: ['../page.css', './developers-page.css'],
})
export class DevelopersPage {
  protected readonly types = PARTNER_TYPES;
  protected readonly events = WEBHOOK_EVENTS;
  protected readonly retries = RETRY_SCHEDULE;
  protected readonly openApi = OPENAPI_PATH;
  protected readonly baseUrl = PARTNER_API.baseUrl;
  protected readonly paths = {
    code: 'GET /partner/v1/codes/{code}',
    reverse: 'POST /partner/v1/redemptions/{id}/reverse',
    catalog: 'PUT /partner/v1/catalog/{businessId}',
  };
  protected readonly samples = { token: TOKEN_SAMPLE, redeem: REDEEM_SAMPLE, verify: VERIFY_SAMPLE };

  constructor() {
    inject(Seo).set({
      title: 'Developers',
      description: 'QONAQET Partner API: kodların yoxlanması və təhvili, kataloq sinxronu, hədiyyə buraxılışı və webhook-lar.',
      path: '/developers',
    });
  }
}
