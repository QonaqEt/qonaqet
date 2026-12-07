import type { IncomingHttpHeaders } from 'node:http';

/**
 * Backend-ə ötürülən sorğunun `X-Forwarded-*` başlıqları (E20-T01). API rate limit-ləri və audit klientin IP-sindən
 * istifadə edir; bu başlıqlar olmadan bütün ziyarətçilər SSR serverinin bir IP-sini bölüşərdi. Gələn zəncirə öz
 * həmsöhbətimizin (socket) ünvanı əlavə olunur; API yalnız `ReverseProxy:KnownNetworks`-dəki hop-lara inanır,
 * ona görə klientin özünün yazdığı saxta dəyər heç nəyi dəyişmir.
 */
export function forwardedHeaders(headers: IncomingHttpHeaders, peer: string | undefined): Record<string, string> {
  const chain = [headers['x-forwarded-for'], peer?.replace(/^::ffff:/, '')]
    .flat()
    .filter((v): v is string => !!v && v.trim().length > 0)
    .map((v) => v.trim())
    .join(', ');
  const proto = headers['x-forwarded-proto'];
  return {
    ...(chain ? { 'x-forwarded-for': chain } : {}),
    'x-forwarded-proto': (Array.isArray(proto) ? proto[0] : proto) ?? 'http',
  };
}
