// Yük testindən sonra bazada invariantlar (E20-T02): hər hədiyyə üçün qalıq ≥ 0 və
// giftRedemptions-dakı təhvillərin cəmi = məbləğ − qalıq (heç bir təhvil itməyib, artıq təhvil yoxdur).
//
//   MONGO_EXEC="docker compose -f deploy/docker-compose.yml exec -T mongo mongosh --quiet" node deploy/load-tests/verify.mjs fixtures.json
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const fixtures = JSON.parse(readFileSync(process.argv[2] ?? new URL('./fixtures.json', import.meta.url), 'utf8'));
const exec = (process.env.MONGO_EXEC ?? 'docker compose -f deploy/docker-compose.yml exec -T mongo mongosh --quiet').split(' ');
const db = process.env.MONGO_DB ?? 'qonaqet';
const ids = [...fixtures.redeemGifts, ...fixtures.contentionGifts].map((g) => g.giftId);

const script = `
const ids = ${JSON.stringify(ids)}.map((id) => UUID(id));
const out = db.gifts.find({ _id: { $in: ids } }, { amountQepik: 1, remainingQepik: 1, status: 1 }).toArray().map((g) => {
  const redeemed = db.giftRedemptions.aggregate([{ $match: { giftId: g._id } }, { $group: { _id: null, sum: { $sum: '$valueQepik' }, n: { $sum: 1 } } }]).toArray()[0] ?? { sum: 0, n: 0 };
  return { id: g._id.toString(), amount: Number(g.amountQepik), remaining: Number(g.remainingQepik), status: g.status, redeemed: Number(redeemed.sum), count: Number(redeemed.n) };
});
print(JSON.stringify(out));`;

const rows = JSON.parse(execFileSync(exec[0], [...exec.slice(1), db, '--eval', script], { encoding: 'utf8' }).trim().split('\n').pop());
const bad = rows.filter((r) => r.remaining < 0 || r.redeemed !== r.amount - r.remaining);
const totals = rows.reduce((t, r) => ({ redemptions: t.redemptions + r.count, value: t.value + r.redeemed }), { redemptions: 0, value: 0 });
console.log(JSON.stringify({ gifts: rows.length, missing: ids.length - rows.length, ...totals, minRemaining: Math.min(...rows.map((r) => r.remaining)), violations: bad }, null, 2));
process.exit(bad.length === 0 && rows.length === ids.length ? 0 : 1);
