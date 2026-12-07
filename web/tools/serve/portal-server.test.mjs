import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { contentSecurityPolicy, createPortalServer, forwardedHeaders, inlineScripts, pickEncoding } from './portal-server.mjs';

let base;
let servers = [];

before(async () => {
  const root = mkdtempSync(join(tmpdir(), 'qn-portal-'));
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>portal</title><script>window.a=1</script><script src="main-ABCDEFGH12.js" type="module"></script>' + 'x'.repeat(2000));
  writeFileSync(join(root, 'main-ABCDEFGH12.js'), 'console.log(1);'.repeat(200));
  mkdirSync(join(root, 'media'));
  writeFileSync(join(root, 'media', 'logo.png'), Buffer.from([137, 80, 78, 71]));
  const api = createServer((req, res) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ path: req.url, host: req.headers.host, xff: req.headers['x-forwarded-for'], proto: req.headers['x-forwarded-proto'] })));
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const portal = createPortalServer({ root, apiOrigin: `http://127.0.0.1:${api.address().port}/ignored-path` });
  await new Promise((r) => portal.listen(0, '127.0.0.1', r));
  servers = [api, portal];
  base = `http://127.0.0.1:${portal.address().port}`;
});

after(() => servers.forEach((s) => s.close()));

test('pickEncoding: br > gzip, q=0 rədd', () => {
  assert.equal(pickEncoding('gzip, deflate, br'), 'br');
  assert.equal(pickEncoding('br;q=0, gzip'), 'gzip');
  assert.equal(pickEncoding('identity'), null);
  assert.equal(pickEncoding(undefined), null);
  assert.equal(pickEncoding('*'), 'br');
});

test('SPA fallback index.html no-cache; hash-li fayl immutable və sıxılmış', async () => {
  const route = await fetch(`${base}/redeem/today`);
  assert.equal(route.status, 200);
  assert.equal(route.headers.get('cache-control'), 'no-cache');
  assert.match(await route.text(), /<title>portal<\/title>/);
  assert.equal(route.headers.get('x-frame-options'), 'DENY');
  assert.match(route.headers.get('permissions-policy'), /camera=\(self\)/);

  const js = await fetch(`${base}/main-ABCDEFGH12.js`, { headers: { 'accept-encoding': 'gzip' } });
  assert.equal(js.headers.get('content-encoding'), 'gzip');
  assert.match(js.headers.get('cache-control'), /immutable/);
  assert.match(await js.text(), /^console\.log/);

  const png = await fetch(`${base}/media/logo.png`, { headers: { 'accept-encoding': 'br' } });
  assert.equal(png.headers.get('content-type'), 'image/png');
  assert.equal(png.headers.get('content-encoding'), null);
});

test('olmayan fayl 404, kökdən çıxış 403/404, POST 405, healthz', async () => {
  assert.equal((await fetch(`${base}/missing.js`)).status, 404);
  // `..` URL normallaşdırılır: kökdən kənar fayl heç vaxt verilmir (SPA index-i qayıdır).
  const escape = await fetch(`${base}/%2e%2e/%2e%2e/etc/passwd`);
  assert.doesNotMatch(await escape.text(), /root:/);
  assert.equal((await fetch(`${base}/`, { method: 'POST' })).status, 405);
  const health = await fetch(`${base}/healthz`);
  assert.equal(await health.text(), 'ok');
});

test('/api sabit origin-ə ötürülür (yol və sorğu saxlanılır, host backend-inki)', async () => {
  const res = await fetch(`${base}/api/v1/me?x=1`);
  const body = await res.json();
  assert.equal(body.path, '/api/v1/me?x=1');
  assert.match(body.host, /^127\.0\.0\.1:\d+$/);
});

test('/api klientin IP-sini X-Forwarded-For zəncirinə əlavə edir', async () => {
  const res = await fetch(`${base}/api/v1/me`, { headers: { 'x-forwarded-for': '203.0.113.7' } });
  const body = await res.json();
  assert.equal(body.xff, '203.0.113.7, 127.0.0.1');
  assert.equal(body.proto, 'http');
});

test('forwardedHeaders: zəncir, IPv4-mapped ünvan və proto', () => {
  assert.deepEqual(forwardedHeaders({ 'x-forwarded-proto': 'https' }, '::ffff:10.0.0.2'), { 'x-forwarded-for': '10.0.0.2', 'x-forwarded-proto': 'https' });
  assert.deepEqual(forwardedHeaders({}, undefined), { 'x-forwarded-proto': 'http' });
});

test('CSP: daxili skript hash-i, xarici skript yalnız self, frame və obyekt qadağan', async () => {
  const csp = (await fetch(`${base}/redeem`)).headers.get('content-security-policy');
  // sha256("window.a=1")
  assert.match(csp, /script-src 'self' 'sha256-[A-Za-z0-9+/=]{44}'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.equal(contentSecurityPolicy('<script src="a.js"></script>').includes('sha256'), false);
});

test('inlineScripts: yalnız src-siz, boş olmayan skriptlər; böyük hərf və bağlanış variantları', () => {
  assert.deepEqual(inlineScripts('<SCRIPT>a()</SCRIPT ><script src="x.js"></script><Script type="module">b()</script\n>'), ['a()', 'b()']);
  assert.deepEqual(inlineScripts('<script SRC="y.js"></script><script> </script>'), []);
});
