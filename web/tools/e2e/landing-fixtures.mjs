// Saxta backend cavabları (landing SSR e2e). Açar: "METHOD /path".
// Yalnız SSR-in özünün etdiyi sorğular buradadır; brauzerin sorğularını testlər `page.route` ilə verir.
const verification = { requiresFin: false, minFiles: 0, maxFiles: 0, subtypes: [], fields: [], validity: { type: 'None' } };
const limits = { perDay: 1, perMonth: 15, poolAccess: false, poolSpendPerDayQepik: 0 };
const category = (id, code, name, description, privacyLevel, sortOrder, isActive = true) => ({
  id, code, name, description, color: 'mint', sortOrder, isActive, isOpen: code === 'everyone', privacyLevel, verification, limits, isDeleted: false,
});

const BOARDS = {
  User: [['Aysel M.', 42], ['Səxavətli', 37], ['Orxan Q.', 30], ['Leyla H.', 21], ['Nərgiz', 12], ['Tural', 9]],
  Business: [['Nar Kafe', 64], ['Çay Evi', 51], ['Paxlava Dünyası', 33]],
  Corporate: [],
};

export const fixtures = {
  'GET /api/v1/public/leaderboard/top': (url) => {
    const subjectType = url.searchParams.get('subjectType') ?? 'User';
    const limit = Number(url.searchParams.get('limit') ?? 100);
    const items = (BOARDS[subjectType] ?? []).slice(0, limit).map(([displayName, points], i) => ({ rank: i + 1, displayName, points, slug: null }));
    return { json: { subjectType, periodType: url.searchParams.get('periodType') ?? 'Month', periodKey: '2026-12', items } };
  },
  'GET /api/v1/campaigns/active': () => ({
    json: [
      { id: 'c1', title: 'Ramazan süfrəsi', slug: 'ramazan', description: 'İftar süfrəsini paylaşaq.', bannerFileId: null, categoryId: 'k3',
        endsAt: '2027-03-20T20:00:00Z', goalQepik: 500000, raisedQepik: 325000, progressPercent: 65 },
    ],
  }),
  'GET /api/v1/public/campaigns/ramazan': () => ({
    json: { id: 'c1', title: 'Ramazan süfrəsi', slug: 'ramazan', description: 'İftar süfrəsini paylaşaq.', bannerFileId: null,
      categoryName: 'Hamı', sponsorName: 'Bakı Texnologiya MMC', startsAt: '2027-02-20T00:00:00Z', endsAt: '2027-03-20T20:00:00Z',
      goalQepik: 500000, raisedQepik: 325000, progressPercent: 65, isEnded: false },
  }),
  'GET /api/v1/public/campaigns/novruz-2026': () => ({
    json: { id: 'c0', title: 'Novruz bayramı 2026', slug: 'novruz-2026', description: 'Bayram süfrəsini hamı ilə bölüşdük.',
      bannerFileId: 'f-banner', categoryName: null, sponsorName: null, startsAt: '2026-03-10T00:00:00Z', endsAt: '2026-03-24T20:00:00Z',
      goalQepik: 300000, raisedQepik: 342000, progressPercent: 114, isEnded: true },
  }),
  'GET /api/v1/categories': () => ({
    json: [
      category('k2', 'student', 'Tələbələr', 'Təsdiqlənmiş tələbələr', 'Public', 2),
      category('k1', 'everyone', 'Hamı', 'Hər kəs üçün açıq təkliflər', 'Public', 1),
      category('k3', 'veteran-family', 'Qazi və şəhid ailələri', 'Vətən üçün fədakarlıq edənlərin ailələri', 'Sensitive', 3),
      category('k9', 'old', 'Köhnə kateqoriya', null, 'Public', 9, false),
    ],
  }),
  'GET /api/v1/public/stats': () => ({ json: { treatsToday: 128, peopleTreated: 15342, partnerBusinesses: 57 } }),
  // Hədiyyə önizləməsi (tema + göndərən): SSR-də OG şəkli və başlıq üçün. Hədiyyəni "açılmış" etmir.
  'GET /api/v1/public/gifts/demo-token/preview': () => ({ json: { theme: 'Birthday', senderName: 'Leyla' } }),
  'GET /api/v1/public/gifts/anon-token/preview': () => ({ json: { theme: 'Love', senderName: 'Anonim dost' } }),
};
