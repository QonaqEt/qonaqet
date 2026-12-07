// Paralel təhvil (E20-T02): eyni hədiyyəni çox kassa eyni anda təhvil verməyə çalışır. Qalıq heç vaxt mənfiyə düşməməli,
// uğurlu təhvillərin cəmi hədiyyənin dəyərini keçməməlidir. load.js-in üçüncü ssenarisidir (eyni setup, eyni token-lər);
// yekun yoxlama həm teardown-da (API), həm də verify.mjs-də (baza) aparılır.
import http from 'k6/http';
import { check, fail } from 'k6';
import { Counter } from 'k6/metrics';
import exec from 'k6/execution';
import { API, fixtures, headers } from './lib.js';

/** 5000 qəpiklik hədiyyədən 2000-lik təhvil ən çox 2 dəfə keçə bilər. */
export const CONTENTION_QEPIK = 2000;

const accepted = new Counter('contention_redeemed');
const refused = new Counter('contention_refused');
const unexpected = new Counter('contention_unexpected');

export function contention(data) {
  const token = data.staff[exec.scenario.iterationInTest % data.staff.length];
  for (const gift of fixtures.contentionGifts) {
    const res = http.post(`${API}/api/v1/business/${fixtures.businessId}/redeem`, JSON.stringify({ code: gift.code, amountQepik: CONTENTION_QEPIK }), {
      headers: headers(token), tags: { name: 'contention_redeem' },
    });
    if (res.status === 200) accepted.add(1);
    else if (['gift_changed', 'gift_insufficient_balance', 'already_redeemed'].includes(res.json('code'))) refused.add(1);
    else unexpected.add(1, { status: String(res.status) });
  }
}

export function verifyContention(data) {
  for (const gift of fixtures.contentionGifts) {
    const res = http.post(`${API}/api/v1/business/${fixtures.businessId}/redeem/preview`, JSON.stringify({ code: gift.code }), {
      headers: headers(data.staff[0]), tags: { name: 'contention_verify' },
    });
    const remaining = res.status === 200 ? res.json('gift.remainingQepik') : null;
    const ok = check(remaining, {
      'qalıq mənfi deyil': (r) => r !== null && r >= 0,
      'qalıq yalnız tam təhvillər qədər azalıb': (r) => r !== null && (gift.amountQepik - r) % CONTENTION_QEPIK === 0,
      'ən çox mümkün sayda təhvil keçib': (r) => r !== null && gift.amountQepik - r <= Math.floor(gift.amountQepik / CONTENTION_QEPIK) * CONTENTION_QEPIK,
    }, { phase: 'verify' });
    if (!ok) fail(`hədiyyə ${gift.giftId}: qalıq ${remaining}`);
  }
}
