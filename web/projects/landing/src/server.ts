import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { type IncomingMessage, type ServerResponse, createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { extname, join, normalize, resolve, sep } from 'node:path';

/**
 * Landing SSR serveri (asılılıqsız: yalnız `node:http` + `@angular/ssr/node`, Express yoxdur).
 * - `dist/landing/browser`-dən statik fayllar (hash-li fayllar 1 il keşlənir);
 * - `/api/**` → `API_BASE_URL` (backend) proxy-si: brauzer eyni origin-ə müraciət edir;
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

/** Statik fayl: yalnız `browserDist` daxilində və uzantılı yollar üçün. */
function serveStatic(path: string, res: ServerResponse): boolean {
  if (!extname(path) || path.endsWith('.html')) return false;
  const file = normalize(join(browserDist, path));
  if (!file.startsWith(browserDist + sep) || !existsSync(file) || !statSync(file).isFile()) return false;
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': HASHED.test(file) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
  });
  createReadStream(file).pipe(res);
  return true;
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
  const headers = { ...req.headers, host: target.host };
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
  securityHeaders(res, path);
  if ((req.method === 'GET' || req.method === 'HEAD') && serveStatic(decodeURIComponent(path), res)) return;
  try {
    const response = await angularApp.handle(req);
    if (response) {
      await writeResponseToNodeResponse(response, res);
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
