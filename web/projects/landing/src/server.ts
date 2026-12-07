import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import { readFileSync } from 'node:fs';
import { type IncomingMessage, type ServerResponse, createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { brotliCompressSync, constants as zlib, gzipSync } from 'node:zlib';
import { forwardedHeaders } from './forwarded';
import { appLinksConfig, wellKnownDocument } from './well-known';

/**
 * Landing SSR serveri (asılılıqsız: yalnız `node:http` + `@angular/ssr/node`, Express yoxdur).
 * - `dist/landing/browser`-dən statik fayllar (hash-li fayllar 1 il keşlənir);
 * - mətn cavabları (HTML, JS, CSS, JSON, SVG) brotli və ya gzip ilə sıxılır (statiklər bir dəfə sıxılıb yaddaşda saxlanılır);
 * - `/api/**` → `API_BASE_URL` (backend) proxy-si: brauzer eyni origin-ə müraciət edir;
 * - `/.well-known/assetlinks.json` və `/.well-known/apple-app-site-association` (App Links / Universal Links) mühitdən qurulur;
 * - qalan hər şey Angular SSR-ə.
 * Hədiyyə linkləri (`/g/:token`) daşıyıcı açardır: heç vaxt loglanmır, `no-store` və `no-referrer` ilə verilir.
 */
const browserDist = resolve(import.meta.dirname, '../browser');
const apiOrigin = new URL(process.env['API_BASE_URL'] ?? 'http://localhost:5080').origin;
const allowedHosts = (process.env['NG_ALLOWED_HOSTS'] ?? 'localhost,127.0.0.1,qonaqet.az,*.qonaqet.az')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);
const angularApp = new AngularNodeAppEngine({ allowedHosts });
const appLinks = appLinksConfig(process.env);
if (appLinks.invalid.length > 0) console.warn('App Links: format səhvi olan dəyərlər nəzərə alınmadı:', appLinks.invalid.join(', '));

const TYPES: Record<string, string> = {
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
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};
const HASHED = /[.-][A-Z0-9]{8,}\.(?:js|mjs|css|woff2)$/i;
const COMPRESSIBLE = /^(?:text\/|application\/(?:json|xml|manifest\+json)|image\/svg\+xml)/;
/** Bu ölçüdən kiçik cavabları sıxmağa dəyməz. */
const MIN_COMPRESS_BYTES = 1024;

type Encoding = 'br' | 'gzip';

/** `Accept-Encoding`-ə görə ən yaxşı kodlaşdırma (q=0 rədd sayılır). */
export function pickEncoding(acceptEncoding: string | string[] | undefined): Encoding | null {
  const accepted = new Map<string, number>();
  for (const part of String(acceptEncoding ?? '').toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';');
    if (!name) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    accepted.set(name, q ? Number(q.slice(2)) : 1);
  }
  const ok = (name: Encoding) => (accepted.get(name) ?? accepted.get('*') ?? 0) > 0;
  return ok('br') ? 'br' : ok('gzip') ? 'gzip' : null;
}

export function compress(body: Buffer, encoding: Encoding, dynamic: boolean): Buffer {
  return encoding === 'br'
    ? brotliCompressSync(body, {
        params: {
          // Dinamik HTML: sürətli səviyyə; statik fayllar bir dəfə sıxılır, ən yaxşı səviyyə.
          [zlib.BROTLI_PARAM_QUALITY]: dynamic ? 5 : 11,
          [zlib.BROTLI_PARAM_SIZE_HINT]: body.length,
        },
      })
    : gzipSync(body, { level: dynamic ? 6 : 9 });
}

const staticCache = new Map<string, Buffer>();

function securityHeaders(res: ServerResponse, path: string): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  if (path.startsWith('/g/')) {
    // Link token-i URL-dədir: başqa sayta keçəndə ötürülməsin, heç yerdə keşlənməsin, axtarışa düşməsin.
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  } else {
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
}

/** Faylı bir dəfə oxuyur (yoxdursa və ya qovluqdursa `null`): yoxlama ilə oxuma arasında yarış (TOCTOU) yoxdur. */
function readStatic(file: string): Buffer | null {
  try {
    return readFileSync(file);
  } catch {
    return null;
  }
}

/**
 * Statik fayl: yalnız `browserDist` daxilində və uzantılı yollar üçün. `dist` işləyən serverdə dəyişmir, ona görə həm xam,
 * həm sıxılmış məzmun bir dəfə oxunub yaddaşda saxlanılır.
 */
function serveStatic(path: string, req: IncomingMessage, res: ServerResponse): boolean {
  if (!extname(path) || path.endsWith('.html')) return false;
  const file = normalize(join(browserDist, path));
  if (!file.startsWith(browserDist + sep)) return false;
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const encoding = COMPRESSIBLE.test(type) ? pickEncoding(req.headers['accept-encoding']) : null;
  const key = `${encoding ?? 'identity'}:${file}`;
  let body = staticCache.get(key);
  if (!body) {
    const raw = staticCache.get(`identity:${file}`) ?? readStatic(file);
    if (!raw) return false;
    staticCache.set(`identity:${file}`, raw);
    body = encoding ? compress(raw, encoding, false) : raw;
    staticCache.set(key, body);
  }
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Cache-Control': HASHED.test(file) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    'Content-Length': String(body.length),
  };
  if (encoding) {
    headers['Content-Encoding'] = encoding;
    headers['Vary'] = 'Accept-Encoding';
  }
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
  return true;
}

/** SSR cavabı: mətn cavabı sıxılaraq, qalanı olduğu kimi yazılır. */
async function writeSsrResponse(response: Response, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const type = response.headers.get('content-type') ?? '';
  const encoding = COMPRESSIBLE.test(type) && !response.headers.has('content-encoding') ? pickEncoding(req.headers['accept-encoding']) : null;
  if (!encoding || !response.body) {
    await writeResponseToNodeResponse(response, res);
    return;
  }
  const raw = Buffer.from(await response.arrayBuffer());
  const body = raw.length >= MIN_COMPRESS_BYTES ? compress(raw, encoding, true) : raw;
  response.headers.forEach((value, name) => {
    if (name !== 'content-length') res.setHeader(name, value);
  });
  res.setHeader('Vary', 'Accept-Encoding');
  if (body !== raw) res.setHeader('Content-Encoding', encoding);
  res.setHeader('Content-Length', String(body.length));
  res.statusCode = response.status;
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** `/api/**` backend-ə ötürülür (başlıqlar olduğu kimi, `host` backend-in özününkü). */
function proxyApi(req: IncomingMessage, res: ServerResponse): void {
  // Hədəf həmişə sabit backend origin-idir: istəkdən yalnız yol və sorğu götürülür
  // (`//başqa-host/api` kimi URL-lər başqa hosta yönəldə bilməz).
  const incoming = new URL(req.url ?? '/', 'http://localhost');
  const target = new URL(apiOrigin);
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

async function handle(req: IncomingMessage, res: ServerResponse, next?: (err?: unknown) => void): Promise<void> {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === '/api' || path.startsWith('/api/')) {
    proxyApi(req, res);
    return;
  }
  // Konteyner sağlamlıq yoxlaması: backend-dən asılı deyil.
  if (path === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end('ok');
    return;
  }
  securityHeaders(res, path);
  // App Links / Universal Links: redirect-siz, `application/json` (OS yoxlayıcıları redirect-i və başqa tipi qəbul etmir).
  const wellKnown = req.method === 'GET' || req.method === 'HEAD' ? wellKnownDocument(path, appLinks) : null;
  if (wellKnown !== null) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' });
    res.end(req.method === 'HEAD' ? undefined : wellKnown);
    return;
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && serveStatic(decodeURIComponent(path), req, res)) return;
  try {
    const response = await angularApp.handle(req);
    if (response) {
      await writeSsrResponse(response, req, res);
    } else if (next) {
      next();
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Tapılmadı');
    }
  } catch (error) {
    if (next) {
      next(error);
      return;
    }
    // Yalnız xətanın növü loglanır: URL (hədiyyə token-i) yox.
    console.error('SSR xətası', error instanceof Error ? error.name : 'unknown');
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Xəta baş verdi');
  }
}

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = Number(process.env['PORT'] ?? 4000);
  createServer((req, res) => void handle(req, res)).listen(port, () => {
    console.info(`QONAQET landing → http://localhost:${port}`);
  });
}

/** `ng serve` və `ng build` (route çıxarışı) üçün handler. */
export const reqHandler = createNodeRequestHandler(handle);
