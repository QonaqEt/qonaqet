#!/usr/bin/env node
// Portalların (business-portal, admin) production serveri — asılılıqsız, yalnız node:http (nginx və ya Express yoxdur).
// - `dist/<app>/browser` statik faylları: hash-li fayllar 1 il immutable, index.html `no-cache`; SPA fallback;
// - mətn faylları brotli/gzip ilə (bir dəfə sıxılıb yaddaşda saxlanılır);
// - `/api/**` → API_BASE_URL (portallar API-yə eyni origin-dən müraciət edir, `provideApiBaseUrl('')`);
// - `/healthz` — konteyner sağlamlıq yoxlaması.
// İstifadə: PORT=8080 API_BASE_URL=http://api:8080 node portal-server.mjs /app/browser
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

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Kassa ekranı kamera ilə QR skan edir (BarcodeDetector + getUserMedia): yalnız öz origin-ə icazə.
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
}

/**
 * @param {{ root: string, apiOrigin: string }} options
 */
export function createPortalServer({ root, apiOrigin }) {
  const base = resolve(root);
  const api = new URL(apiOrigin).origin;
  const cache = new Map();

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
    const upstream = send(target, { method: req.method, headers: { ...req.headers, host: target.host } }, (answer) => {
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
    securityHeaders(res);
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
