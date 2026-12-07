// Yük testi üçün məlumat hazırlığı (E20-T02). Asılılıqsız Node 22 skripti: hər şeyi real API ilə qurur
// (OTP kodları Mailpit-dən oxunur, ödənişlər Fake gateway-də təsdiqlənir, çatdırılma Worker-in öz job-u ilə gedir)
// və k6 ssenarilərinin oxuduğu fixtures.json-u yazır. Yeganə birbaşa baza addımı: ilk admin-in rolu (mongosh),
// çünki sistemdə admin yaradan API yoxdur (docs/runbooks/deploy.md, "İlk admin").
//
//   API=http://localhost:5080 MAILPIT=http://localhost:8025 node deploy/load-tests/seed.mjs
//
// Mühit: Development (Fake ödəniş), API `ReverseProxy:KnownNetworks`-də 127.0.0.0/8 — hər sorğu ayrı
// X-Forwarded-For ilə ayrı klient kimi gəlir, ona görə OTP-nin IP limiti hazırlığı yavaşlatmır.
import { execFileSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const API = process.env.API ?? 'http://localhost:5080';
const MAILPIT = process.env.MAILPIT ?? 'http://localhost:8025';
const OUT = process.env.OUT ?? new URL('./fixtures.json', import.meta.url);
const RUN = process.env.RUN_ID ?? Date.now().toString(36);
const STAFF = Number(process.env.STAFF ?? 30);
const SENDERS = Number(process.env.SENDERS ?? 15);
const REDEEM_GIFTS = Number(process.env.REDEEM_GIFTS ?? 30);
const CONTENTION_GIFTS = Number(process.env.CONTENTION_GIFTS ?? 10);
const MONGO_EXEC = (process.env.MONGO_EXEC ?? 'docker compose -f deploy/docker-compose.yml exec -T mongo mongosh --quiet').split(' ');
const MONGO_DB = process.env.MONGO_DB ?? 'qonaqet';

const fakeIp = () => `10.${randomInt(1, 251)}.${randomInt(0, 256)}.${randomInt(0, 256)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, { token, body, idempotent = false } = {}) {
  const headers = { 'content-type': 'application/json', 'x-forwarded-for': fakeIp() };
  if (token) headers.authorization = `Bearer ${token}`;
  if (idempotent) headers['idempotency-key'] = randomUUID();
  const res = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  const json = text && (res.headers.get('content-type') ?? '').includes('json') ? JSON.parse(text) : text;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text.slice(0, 300)}`);
  return json;
}

async function otpCode(email) {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}&limit=1`);
    const found = await res.json();
    if (found.messages?.length) {
      const message = await (await fetch(`${MAILPIT}/api/v1/message/${found.messages[0].ID}`)).json();
      const code = /\b(\d{6})\b/.exec(message.Text ?? '')?.[1];
      if (code) return code;
    }
    await sleep(250);
  }
  throw new Error(`OTP gəlmədi: ${email}`);
}

async function login(email) {
  await call('POST', '/api/v1/auth/otp/send', { body: { email } });
  return call('POST', '/api/v1/auth/otp/verify', { body: { email, code: await otpCode(email) } });
}

const refresh = async (session) => ({
  userId: session.userId,
  tokens: await call('POST', '/api/v1/auth/refresh', { body: { refreshToken: session.tokens.refreshToken } }),
});

async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

const email = (role, i = 0) => `lt-${RUN}-${role}-${i}@load.qonaqet.test`;

// ---------- admin, biznes, işçilər ----------
const adminEmail = email('admin');
const adminFirst = await login(adminEmail);
execFileSync(MONGO_EXEC[0], [...MONGO_EXEC.slice(1), MONGO_DB, '--eval',
  `db.users.updateOne({ email: ${JSON.stringify(adminEmail)} }, { $set: { roles: ['User', 'Admin'] } })`], { stdio: 'pipe' });
const admin = await refresh(adminFirst);

const ownerFirst = await login(email('owner'));
const voen = Array.from({ length: 10 }, () => randomInt(0, 10)).join('');
const business = await call('POST', '/api/v1/businesses/apply', {
  token: ownerFirst.tokens.accessToken,
  body: {
    name: `Yük testi ${RUN}`, type: 'Cafe', voen, address: 'Bakı, test', latitude: 40.4093, longitude: 49.8671,
    phone: '+994 50 000 00 00', email: 'lt@load.qonaqet.test', iban: 'AZ21NABZ00000000137010001944',
    workingHours: [{ day: 'Monday', opens: '00:00', closes: '23:59' }],
  },
});
await call('POST', `/api/v1/admin/businesses/${business.id}/activate`, { token: admin.tokens.accessToken });
const owner = await refresh(ownerFirst);
const coffee = await call('POST', `/api/v1/business/${business.id}/catalog`, {
  token: owner.tokens.accessToken, body: { title: 'Kofe', priceQepik: 350, isActive: true, isGiftable: true },
});

const staff = await inBatches([...Array(STAFF).keys()], 10, async (i) => {
  // İşçi əvvəlcə qeydiyyatdan keçir, sonra sahib onu əlavə edir; rol yenilənmiş token-ə refresh ilə düşür.
  const first = await login(email('staff', i));
  await call('POST', `/api/v1/business/${business.id}/staff`, { token: owner.tokens.accessToken, body: { email: email('staff', i) } });
  return (await refresh(first)).tokens.refreshToken;
});
console.log(`biznes ${business.id}, ${staff.length} işçi`);

// ---------- göndərənlər və hədiyyələr (real ödəniş + çatdırılma axını) ----------
const senders = await inBatches([...Array(SENDERS).keys()], 10, (i) => login(email('sender', i)));

async function deliveredGift(sender, amountQepik) {
  const started = await call('POST', '/api/v1/gifts', {
    token: sender.tokens.accessToken, idempotent: true,
    body: { kind: 'Voucher', scope: 'Business', businessId: business.id, amountQepik, recipientName: 'Qonaq', theme: 'Thanks', senderDisplay: 'Anonymous' },
  });
  await call('GET', `${new URL(started.paymentUrl).pathname}?result=paid`);
  // Ödəniş consumer-i (Worker) hədiyyəni Scheduled edir; sonra link bir dəfə verilir.
  let link;
  for (let i = 0; i < 120 && !link; i++) {
    try {
      link = await call('POST', `/api/v1/gifts/${started.giftId}/share-link`, { token: sender.tokens.accessToken, body: {} });
    } catch {
      await sleep(500);
    }
  }
  if (!link) throw new Error(`hədiyyə ödənmədi: ${started.giftId}`);
  const token = new URL(link.shareUrl).pathname.slice('/g/'.length);
  // Çatdırılma job-u (dəqiqədə bir) hədiyyəni Delivered edir; kodlar ondan sonra görünür.
  for (let i = 0; i < 180; i++) {
    try {
      const page = await call('GET', `/api/v1/public/gifts/${token}`);
      if (page.codes?.qrPayload) return { giftId: started.giftId, code: page.codes.qrPayload, amountQepik };
    } catch {
      /* hələ çatdırılmayıb */
    }
    await sleep(1000);
  }
  throw new Error(`hədiyyə çatdırılmadı: ${started.giftId}`);
}

const total = REDEEM_GIFTS + CONTENTION_GIFTS;
const gifts = await inBatches([...Array(total).keys()], SENDERS, (i) =>
  deliveredGift(senders[i % senders.length], i < REDEEM_GIFTS ? 20_000 : 5_000));
console.log(`${gifts.length} hədiyyə çatdırıldı`);

// Access token 15 dəqiqəlikdir: k6 setup() refresh token-lərlə təzə token alır.
writeFileSync(OUT, JSON.stringify({
  run: RUN,
  businessId: business.id,
  catalogItemId: coffee.id,
  staff,
  senders: senders.map((s) => s.tokens.refreshToken),
  redeemGifts: gifts.slice(0, REDEEM_GIFTS),
  contentionGifts: gifts.slice(REDEEM_GIFTS),
}, null, 2), { mode: 0o600 });
console.log(`fixtures → ${OUT}`);
