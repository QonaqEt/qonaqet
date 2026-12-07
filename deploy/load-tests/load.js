// Hədəf yük (E20-T02): kassada təhvil və ödəniş yolu eyni vaxtda, sonra paralel təhvil (eyni hədiyyəyə çox kassa).
// Hədəflər və SLA: docs/load-tests/README.md. Refresh token-lər rotasiya olunur: bir seed = bir k6 qaçışı.
//
//   k6 run -e API=http://localhost:5080 -e FIXTURES=./fixtures.json deploy/load-tests/load.js
//
// REDEEM_RATE (iterasiya/s, hər biri preview + təhvil), PAYMENT_RATE (hədiyyə/s), DURATION.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';
import { contention, verifyContention } from './contention.js';
import exec from 'k6/execution';
import { API, fixtures, freshTokens, headers, uuid } from './lib.js';

const REDEEM_RATE = Number(__ENV.REDEEM_RATE ?? 10);
const PAYMENT_RATE = Number(__ENV.PAYMENT_RATE ?? 2);
const DURATION = __ENV.DURATION ?? '3m';
const CONTENTION_VUS = Number(__ENV.CONTENTION_VUS ?? fixtures.staff.length);
const seconds = (d) => Number(/^(\d+)s$/.exec(d)?.[1] ?? Number(/^(\d+)m$/.exec(d)?.[1]) * 60);
const REDEEM_QEPIK = 100;

const paymentConfirm = new Trend('payment_confirm_ms', true);
const redeemRejected = new Counter('redeem_rejected');

export const options = {
  setupTimeout: '2m',
  scenarios: {
    redeem: {
      executor: 'constant-arrival-rate',
      exec: 'redeem',
      rate: REDEEM_RATE,
      timeUnit: '1s',
      duration: DURATION,
      // Bir VU = bir kassir və onun öz hədiyyəsi: VU sayı işçi və hədiyyə sayını keçmir (işçi başına limit 60/dəq).
      preAllocatedVUs: Math.min(fixtures.staff.length, fixtures.redeemGifts.length),
      maxVUs: Math.min(fixtures.staff.length, fixtures.redeemGifts.length),
    },
    payment: {
      executor: 'constant-arrival-rate',
      exec: 'payment',
      rate: PAYMENT_RATE,
      timeUnit: '1s',
      duration: DURATION,
      preAllocatedVUs: fixtures.senders.length,
      maxVUs: fixtures.senders.length,
    },
    // Hədəf yük bitəndən 10 s sonra: hər VU bütün contention hədiyyələrini eyni anda təhvil verməyə çalışır.
    contention: {
      executor: 'per-vu-iterations',
      exec: 'contention',
      vus: CONTENTION_VUS,
      iterations: 1,
      startTime: `${seconds(DURATION) + 10}s`,
      maxDuration: '2m',
    },
  },
  thresholds: {
    contention_unexpected: ['count==0'],
    'checks{phase:verify}': ['rate==1'],
    'http_req_failed{scenario:redeem}': ['rate<0.01'],
    'http_req_failed{scenario:payment}': ['rate<0.01'],
    'http_req_duration{name:redeem_preview}': ['p(95)<300', 'p(99)<800'],
    'http_req_duration{name:redeem}': ['p(95)<300', 'p(99)<800'],
    'http_req_duration{name:create_gift}': ['p(95)<500', 'p(99)<1000'],
    'http_req_duration{name:payment_status}': ['p(95)<200'],
    payment_confirm_ms: ['p(95)<2000'],
    redeem_rejected: ['count==0'],
  },
};

export function setup() {
  return { staff: freshTokens(fixtures.staff), senders: freshTokens(fixtures.senders) };
}

export { contention };

export function teardown(data) {
  verifyContention(data);
}

export function redeem(data) {
  // Slot = kassir + onun hədiyyəsi. İterasiyalar slotlara növbə ilə düşür (VU nömrələri ssenarilər arasında ortaqdır, ona görə
  // VU-ya görə bölmək bəzi kassirlərə iki qat yük verərdi): hər kassir REDEEM_RATE / slot sayı qədər yük alır.
  const slot = exec.scenario.iterationInTest % Math.min(data.staff.length, fixtures.redeemGifts.length);
  const token = data.staff[slot];
  const gift = fixtures.redeemGifts[slot];
  const base = `${API}/api/v1/business/${fixtures.businessId}/redeem`;

  const preview = http.post(`${base}/preview`, JSON.stringify({ code: gift.code }), { headers: headers(token), tags: { name: 'redeem_preview' } });
  check(preview, { 'preview 200': (r) => r.status === 200 });
  const done = http.post(base, JSON.stringify({ code: gift.code, amountQepik: REDEEM_QEPIK }), { headers: headers(token), tags: { name: 'redeem' } });
  if (!check(done, { 'redeem 200': (r) => r.status === 200 })) redeemRejected.add(1, { code: done.json('code') ?? String(done.status) });
}

export function payment(data) {
  const token = data.senders[exec.scenario.iterationInTest % data.senders.length];
  const created = http.post(
    `${API}/api/v1/gifts`,
    JSON.stringify({
      kind: 'Voucher', scope: 'Business', businessId: fixtures.businessId, amountQepik: 1000,
      recipientName: 'Qonaq', theme: 'Thanks', senderDisplay: 'Anonymous',
    }),
    { headers: headers(token, { 'Idempotency-Key': uuid() }), tags: { name: 'create_gift' } },
  );
  if (!check(created, { 'gift 201': (r) => r.status === 201 })) return;

  // Fake kassa = istifadəçinin ödəniş səhifəsi; sonra tətbiqin etdiyi kimi status sorğulanır.
  const started = Date.now();
  const path = created.json('paymentUrl').replace(/^https?:\/\/[^/]+/, '');
  http.get(`${API}${path}?result=paid`, { headers: { 'X-Forwarded-For': headers(token)['X-Forwarded-For'] }, tags: { name: 'fake_checkout' } });
  for (let i = 0; i < 20; i++) {
    const status = http.get(`${API}/api/v1/payments/${created.json('paymentId')}`, { headers: headers(token), tags: { name: 'payment_status' } });
    if (status.json('status') === 'Paid') {
      paymentConfirm.add(Date.now() - started);
      return;
    }
    sleep(0.5);
  }
  check(null, { 'payment confirmed in 10 s': () => false });
}
