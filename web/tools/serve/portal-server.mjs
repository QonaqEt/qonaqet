#!/usr/bin/env node
// Portalların (business-portal, admin) production serveri — asılılıqsız, yalnız node:http (nginx və ya Express yoxdur).
// - `dist/<app>/browser` statik faylları: hash-li fayllar 1 il immutable, index.html `no-cache`; SPA fallback;
// - mətn faylları brotli/gzip ilə (bir dəfə sıxılıb yaddaşda saxlanılır);
// - `/api/**` → API_BASE_URL (portallar API-yə eyni origin-dən müraciət edir, `provideApiBaseUrl('')`);
// - `/healthz` — konteyner sağlamlıq yoxlaması.
// İstifadə: PORT=8080 API_BASE_URL=http://api:8080 node portal-server.mjs /app/browser
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zlib, gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
const HASHED = /[.-][A-Z0-9]{8,}\.(?:js|mjs|css|woff2)$/i;
const COMPRESSIBLE = /^(?:text\/|application\/(?:json|manifest\+json)|image\/svg\+xml)/;

/** `Accept-Encoding`-ə görə ən yaxşı kodlaşdırma (q=0 rədd sayılır). */
export function pickEncoding(acceptEncoding) {
  const accepted = new Map();
  for (const part of String(acceptEncoding ?? '').toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';');
    if (!name) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    accepted.set(name, q ? Number(q.slice(2)) : 1);
  }
  const ok = (name) => (accepted.get(name) ?? accepted.get('*') ?? 0) > 0;
  return ok('br') ? 'br' : ok('gzip') ? 'gzip' : null;
}

/**
 * index.html-in daxili (src-siz) skriptlərinin məzmunu. index.html bizim build-imizdir, istifadəçi girişi deyil; HTML-i
 * regex ilə "təmizləmirik", sadəcə build-in yazdığı `<script>…</script>` bloklarını kiçik hərfə salınmış mətndə axtarırıq.
 */
export function inlineScripts(html) {
  const lower = html.toLowerCase();
  const bodies = [];
  let at = 0;
  for (;;) {
    const start = lower.indexOf('<script', at);
    if (start === -1) break;
    const openEnd = lower.indexOf('>', start);
    const close = openEnd === -1 ? -1 : lower.indexOf('</script', openEnd);
    if (close === -1) break;
    const tag = lower.slice(start, openEnd);
    const body = html.slice(openEnd + 1, close);
    if (!/\ssrc\s*=/.test(tag) && body.trim().length > 0) bodies.push(body);
    at = close + '</script'.length;
  }
  return bodies;
}

/**
 * Content-Security-Policy (E20-T01): skriptlər yalnız öz origin-dən və index.html-in daxili skriptlərinin SHA-256
 * hash-ləri ilə (build-in stil yükləyicisi) — XSS olsa belə yad skript işləmir, localStorage-dakı sessiya oxunmur.
 * Stillər `unsafe-inline`-dır: komponentlər və echarts `style` atributu yazır (skript icrası vermir).
 */
export function contentSecurityPolicy(indexHtml) {
  const hashes = inlineScripts(indexHtml).map((body) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  return [
    "default-src 'self'",
    ['script-src', "'self'", ...hashes].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

function securityHeaders(res, csp) {
  if (csp) res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Kassa ekranı kamera ilə QR skan edir (BarcodeDetector + getUserMedia): yalnız öz origin-ə icazə.
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
}

/**
 * `X-Forwarded-*` başlıqları (E20-T01): gələn zəncirə socket ünvanı əlavə olunur; API yalnız etibarlı
 * proxy şəbəkələrindən (`ReverseProxy:KnownNetworks`) gələn hop-lara inanır. Landing-dəki `forwarded.ts` ilə eynidir.
 */
export function forwardedHeaders(headers, peer) {
  const chain = [headers['x-forwarded-for'], peer?.replace(/^::ffff:/, '')]
    .flat()
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim())
    .join(', ');
  const proto = headers['x-forwarded-proto'];
  return {
    ...(chain ? { 'x-forwarded-for': chain } : {}),
    'x-forwarded-proto': (Array.isArray(proto) ? proto[0] : proto) ?? 'http',
  };
}

/**
 * @param {{ root: string, apiOrigin: string }} options
 */
export function createPortalServer({ root, apiOrigin }) {
  const base = resolve(root);
  const api = new URL(apiOrigin).origin;
  const cache = new Map();
  let policy;
  /** CSP index.html-dən bir dəfə hesablanır (fayl işləyən serverdə dəyişmir). */
  const csp = () => {
    if (policy === undefined) {
      const index = load(join(base, 'index.html'));
      policy = index ? contentSecurityPolicy(index.toString('utf8')) : null;
    }
    return policy;
  };

  /** Faylı bir dəfə oxuyur (yoxdursa və ya qovluqdursa `null`): yoxlama ilə oxuma arasında yarış (TOCTOU) yoxdur. */
  function load(file) {
    const cached = cache.get(`identity:${file}`);
    if (cached) return cached;
    try {
      const raw = readFileSync(file);
      cache.set(`identity:${file}`, raw);
      return raw;
    } catch {
      return null;
    }
  }

  /** `dist` işləyən serverdə dəyişmir: xam və sıxılmış məzmun bir dəfə hazırlanıb yaddaşda saxlanılır. */
  function sendFile(req, res, file, raw) {
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    const isIndex = file === join(base, 'index.html');
    const headers = {
      'Content-Type': type,
      'Cache-Control': isIndex ? 'no-cache' : HASHED.test(file) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    };
    const encoding = COMPRESSIBLE.test(type) ? pickEncoding(req.headers['accept-encoding']) : null;
    let body = raw;
    if (encoding) {
      const key = `${encoding}:${file}`;
      body = cache.get(key);
      if (!body) {
        body =
          encoding === 'br'
            ? brotliCompressSync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11, [zlib.BROTLI_PARAM_SIZE_HINT]: raw.length } })
            : gzipSync(raw, { level: 9 });
        cache.set(key, body);
      }
      headers['Content-Encoding'] = encoding;
      headers['Vary'] = 'Accept-Encoding';
    }
    headers['Content-Length'] = String(body.length);
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function proxy(req, res) {
    // Hədəf həmişə sabit API origin-idir: istəkdən yalnız yol və sorğu götürülür.
    const incoming = new URL(req.url ?? '/', 'http://localhost');
    const target = new URL(api);
    target.pathname = incoming.pathname;
    target.search = incoming.search;
    const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
    // Klientin IP-si API-yə `X-Forwarded-For` ilə çatır (rate limit, audit; E20-T01).
    const headers = { ...req.headers, host: target.host, ...forwardedHeaders(req.headers, req.socket.remoteAddress) };
    const upstream = send(target, { method: req.method, headers }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    });
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/problem+json' });
      res.end(JSON.stringify({ status: 502, code: 'upstream_unavailable' }));
    });
    req.pipe(upstream);
  }

  return createServer((req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (path === '/api' || path.startsWith('/api/')) {
      proxy(req, res);
      return;
    }
    if (path === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end('ok');
      return;
    }
    securityHeaders(res, csp());
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const file = normalize(join(base, path));
    if (!file.startsWith(base + sep) && file !== base) {
      res.writeHead(403).end();
      return;
    }
    const raw = load(file);
    if (raw) {
      sendFile(req, res, file, raw);
      return;
    }
    // Uzantılı, amma olmayan fayl: 404 (index.html qaytarmaq səhv MIME ilə "uğurlu" cavab olardı).
    if (extname(path)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Tapılmadı');
      return;
    }
    // SPA marşrutu: Angular router özü həll edir.
    const index = join(base, 'index.html');
    const page = load(index);
    if (!page) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('index.html yoxdur');
      return;
    }
    sendFile(req, res, index, page);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = process.argv[2] ?? '/app/browser';
  try {
    readFileSync(join(root, 'index.html'));
  } catch {
    console.error(`${root}/index.html yoxdur`);
    process.exit(1);
  }
  const port = Number(process.env.PORT ?? 8080);
  const apiOrigin = process.env.API_BASE_URL ?? 'http://api:8080';
  createPortalServer({ root, apiOrigin }).listen(port, () => console.info(`portal → :${port} (api: ${new URL(apiOrigin).origin})`));
}
