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

/**
 * İstifadəçinin AZN ilə yazdığı məbləği qəpiyə çevirir: "12,5" / "12.50" / "1 250" → 1250 / 1250 / 125000.
 * Ən çox 2 kəsr rəqəmi; mənfi, boş və ya yanlış yazılışda null. Float istifadə olunmur.
 */
export function parseAznToQepik(text: string): number | null {
  const normalized = text.replace(/[\s ₼]/g, '').replace(',', '.');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) {
    return null;
  }
  const qepik = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(qepik) ? qepik : null;
}

/** Qəpiyi input üçün AZN mətninə çevirir (valyuta işarəsiz): 1250 → "12,50". */
export function qepikToAznInput(qepik: number): string {
  return formatQepik(qepik).replace(/\s?₼$/, '').replace(/\s/g, '');
}
