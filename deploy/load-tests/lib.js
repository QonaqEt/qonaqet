// Ssenarilərin ortaq köməkçiləri (k6 runtime-ı; npm asılılığı yoxdur).
import http from 'k6/http';
import { check, fail } from 'k6';

export const API = __ENV.API ?? 'http://localhost:5080';
export const fixtures = JSON.parse(open(__ENV.FIXTURES ?? './fixtures.json'));

/** Hər VU ayrı klient IP-si ilə gəlir (API `ReverseProxy:KnownNetworks`-də yük generatorunun şəbəkəsini tanıyır). */
export function clientIp() {
  // setup/teardown-da VU və iterasiya yoxdur (0).
  const vu = typeof __VU === 'number' ? __VU : 0;
  const iter = typeof __ITER === 'number' ? __ITER : 0;
  return `10.${(vu >> 8) & 255}.${vu & 255}.${(iter % 250) + 1}`;
}

export function headers(token, extra = {}) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Forwarded-For': clientIp(),
    ...extra,
  };
}

/** Refresh token-lərdən təzə access token-lər (seed ilə test arasında 15 dəqiqə keçə bilər). */
export function freshTokens(refreshTokens) {
  return refreshTokens.map((refreshToken, i) => {
    const res = http.post(`${API}/api/v1/auth/refresh`, JSON.stringify({ refreshToken }), {
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.250.0.${(i % 250) + 1}` },
      tags: { name: 'setup_refresh' },
    });
    if (!check(res, { 'refresh 200': (r) => r.status === 200 })) fail(`refresh uğursuz: ${res.status} ${res.body}`);
    return res.json('accessToken');
  });
}

export function uuid() {
  const hex = [...Array(32)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
