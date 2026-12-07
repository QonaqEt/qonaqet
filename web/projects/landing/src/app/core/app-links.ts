/** Mobil tətbiqin mağaza linkləri (paket adları: mobile/deep-links/README.md). */
export const APP_LINKS = {
  appStore: 'https://apps.apple.com/az/app/qonaqet/id0000000000',
  googlePlay: 'https://play.google.com/store/apps/details?id=az.qonaqet.app',
} as const;

/** İstifadəçinin cihazına uyğun mağaza (masaüstündə `null`: hər iki link göstərilir). */
export function storeFor(userAgent: string): string | null {
  if (/android/i.test(userAgent)) return APP_LINKS.googlePlay;
  if (/iphone|ipad|ipod/i.test(userAgent)) return APP_LINKS.appStore;
  return null;
}

/** Partner API (inteqrasiya) host-u. */
export const PARTNER_API = {
  baseUrl: 'https://partner.qonaqet.az',
} as const;
