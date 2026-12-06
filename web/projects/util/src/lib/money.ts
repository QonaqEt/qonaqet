/**
 * Pul həmişə `long` qəpik kimi gəlir (server hesablayır). Burada yalnız göstərilir:
 * 1250 → "12,50 ₼". Kəsr hissəsi tam ədəd arifmetikası ilə alınır, float yuvarlaqlaşdırması yoxdur.
 */
export function formatQepik(qepik: number): string {
  if (!Number.isSafeInteger(qepik)) {
    throw new RangeError(`qəpik tam ədəd olmalıdır: ${qepik}`);
  }
  const sign = qepik < 0 ? '-' : '';
  const abs = Math.abs(qepik);
  const manat = Math.trunc(abs / 100);
  const rest = abs % 100;
  const grouped = manat.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${grouped},${rest.toString().padStart(2, '0')} ₼`;
}
