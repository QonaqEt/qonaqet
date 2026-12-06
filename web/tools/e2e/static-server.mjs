#!/usr/bin/env node
// E2E üçün kiçik statik server (asılılıqsız): `dist/<app>/browser`-i SPA fallback ilə verir.
// İstifadə: node tools/e2e/static-server.mjs <app> <port>
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [app, port] = process.argv.slice(2);
if (!app || !port) {
  console.error('istifadə: static-server.mjs <app> <port>');
  process.exit(2);
}
const root = fileURLToPath(new URL(`../../dist/${app}/browser/`, import.meta.url));
if (!existsSync(root)) {
  console.error(`${root} yoxdur: əvvəlcə \`ng build ${app}\``);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(Number(port), '127.0.0.1', () => console.log(`${app} → http://127.0.0.1:${port}`));
