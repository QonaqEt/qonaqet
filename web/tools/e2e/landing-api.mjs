#!/usr/bin/env node
// Landing SSR e2e testləri üçün saxta backend (asılılıqsız): SSR serveri `API_BASE_URL` ilə bura müraciət edir.
// Cavablar tools/e2e/landing-fixtures.mjs-dəndir; brauzerdəki sorğuları testlər özü `page.route` ilə saxtalaşdırır.
// İstifadə: node tools/e2e/landing-api.mjs <port>
import { createServer } from 'node:http';
import { fixtures } from './landing-fixtures.mjs';

const port = Number(process.argv[2] ?? 4399);

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const key = `${req.method} ${url.pathname}`;
  const handler = fixtures[key];
  if (!handler) {
    res.writeHead(404, { 'content-type': 'application/problem+json' }).end(JSON.stringify({ status: 404, code: 'not_found' }));
    return;
  }
  const { status = 200, json } = handler(url);
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
}).listen(port, '127.0.0.1', () => console.log(`landing saxta API → http://127.0.0.1:${port}`));
