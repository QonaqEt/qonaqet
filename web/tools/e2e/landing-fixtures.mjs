// Saxta backend cavabları (landing SSR e2e). Açar: "METHOD /path".
// Yalnız SSR-in özünün etdiyi sorğular buradadır; brauzerin sorğularını testlər `page.route` ilə verir.
export const fixtures = {
  'GET /api/v1/public/stats': () => ({ json: { treatsToday: 128, peopleTreated: 15342, partnerBusinesses: 57 } }),
  // Hədiyyə önizləməsi (tema + göndərən): SSR-də OG şəkli və başlıq üçün. Hədiyyəni "açılmış" etmir.
  'GET /api/v1/public/gifts/demo-token/preview': () => ({ json: { theme: 'Birthday', senderName: 'Leyla' } }),
  'GET /api/v1/public/gifts/anon-token/preview': () => ({ json: { theme: 'Love', senderName: 'Anonim dost' } }),
};
